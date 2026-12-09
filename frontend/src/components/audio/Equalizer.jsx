import { useId, useRef } from 'react'
import { EQ_FREQUENCIES } from '../../lib/equalizer'
import { EQ_PRESETS, useAudioStore } from '../../store/audioStore'

const BAND_LABELS = ['60Hz', '150Hz', '400Hz', '1KHz', '2.4KHz', '15KHz']
const GRAPH_W = 600
const GRAPH_H = 220
const PAD_X = 22
const PAD_Y = 18
const MID_Y = GRAPH_H / 2
const AMP_Y = MID_Y - PAD_Y

/** Smooth Catmull-Rom curve through each band's gain point. */
function responsePath(gains) {
  const points = EQ_FREQUENCIES.map((_, i) => {
    const x = PAD_X + (i * (GRAPH_W - PAD_X * 2)) / (EQ_FREQUENCIES.length - 1)
    const gain = Number(gains[i]) || 0
    const y = MID_Y - (gain / 12) * AMP_Y
    return { x, y }
  })

  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || points[i + 1]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`
  }

  return { d, points }
}

function ResponseGraph({ gains, enabled, onGain }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const svgRef = useRef(null)
  const dragging = useRef(false)
  const { d, points } = responsePath(gains)
  const area = `${d} L ${points[points.length - 1].x} ${GRAPH_H} L ${points[0].x} ${GRAPH_H} Z`

  const applyPointer = (e) => {
    if (!enabled || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = ((e.clientX - rect.left) / rect.width) * GRAPH_W
    const y = ((e.clientY - rect.top) / rect.height) * GRAPH_H
    const step = (GRAPH_W - PAD_X * 2) / (EQ_FREQUENCIES.length - 1)
    const index = Math.max(
      0,
      Math.min(EQ_FREQUENCIES.length - 1, Math.round((x - PAD_X) / step))
    )
    const gain = Math.max(
      -12,
      Math.min(12, Math.round(((MID_Y - y) / AMP_Y) * 12))
    )
    onGain(index, gain)
  }

  return (
    <div className={`sgm-eq__graphwrap ${enabled ? '' : 'is-disabled'}`}>
      <div className="sgm-eq__axis" aria-hidden="true">
        <span>+12dB</span>
        <span>0</span>
        <span>-12dB</span>
      </div>
      <div className="sgm-eq__graphcol">
        <svg
          ref={svgRef}
          className="sgm-eq__graph"
          viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
          preserveAspectRatio="none"
          role="application"
          aria-label="Equalizer response. Drag points vertically to adjust."
          onPointerDown={(e) => {
            if (!enabled) return
            e.currentTarget.setPointerCapture?.(e.pointerId)
            dragging.current = true
            applyPointer(e)
          }}
          onPointerMove={(e) => {
            if (dragging.current) applyPointer(e)
          }}
          onPointerUp={(e) => {
            dragging.current = false
            applyPointer(e)
          }}
          onPointerCancel={() => {
            dragging.current = false
          }}
        >
          <defs>
            <linearGradient id={`eqfill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E50914" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#E50914" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {[0, MID_Y, GRAPH_H].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2={GRAPH_W}
              y2={y}
              stroke="#2b2b2b"
              strokeWidth="1"
            />
          ))}
          {points.map((point, i) => (
            <line
              key={EQ_FREQUENCIES[i]}
              x1={point.x}
              y1={0}
              x2={point.x}
              y2={GRAPH_H}
              stroke="#2b2b2b"
              strokeWidth="1"
            />
          ))}

          <path d={area} fill={`url(#eqfill-${uid})`} />
          <path
            d={d}
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((point, i) => (
            <circle
              key={EQ_FREQUENCIES[i]}
              cx={point.x}
              cy={point.y}
              r="5"
              fill="#ffffff"
              stroke="rgba(229,9,20,0.9)"
              strokeWidth="2"
            />
          ))}
        </svg>
        <div className="sgm-eq__graphfreqs" aria-hidden="true">
          {BAND_LABELS.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Six-band equalizer with presets and a draggable response curve. Used on both
 * desktop Settings and mobile Settings with the same red SARGAM theme.
 */
export default function EqualizerControls({ compact = false }) {
  const enabled = useAudioStore((s) => s.enabled)
  const gains = useAudioStore((s) => s.gains)
  const preset = useAudioStore((s) => s.preset)
  const setEnabled = useAudioStore((s) => s.setEnabled)
  const setGain = useAudioStore((s) => s.setGain)
  const applyPreset = useAudioStore((s) => s.applyPreset)
  const reset = useAudioStore((s) => s.reset)

  const presetValue = EQ_PRESETS[preset] ? preset : 'manual'

  return (
    <div className={`sgm-eq ${compact ? 'sgm-eq--compact' : ''}`}>
      <div className="sgm-eq__head">
        <span className="sgm-eq__title">Equalizer</span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Enable equalizer"
          className="sgm-switch"
          onClick={() => setEnabled(!enabled)}
        />
      </div>

      <div className="sgm-eq__presetrow">
        <span className="sgm-eq__presetlabel">Presets</span>
        <select
          className="sgm-eq__select"
          value={presetValue}
          onChange={(e) => {
            if (e.target.value !== 'manual') applyPreset(e.target.value)
          }}
          aria-label="Equalizer preset"
        >
          {presetValue === 'manual' && <option value="manual">Custom</option>}
          {Object.entries(EQ_PRESETS).map(([key, value]) => (
            <option key={key} value={key}>
              {value.label}
            </option>
          ))}
        </select>
      </div>

      <ResponseGraph gains={gains} enabled={enabled} onGain={setGain} />

      <div className="sgm-eq__footer">
        <span className="sgm-eq__status">
          {enabled ? 'Drag the points to fine-tune' : 'Equalizer off'}
        </span>
        <button type="button" className="sgm-eq__reset" onClick={reset}>
          Reset
        </button>
      </div>
    </div>
  )
}
