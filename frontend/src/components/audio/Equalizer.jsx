import { useId } from 'react'
import { EQ_FREQUENCIES } from '../../lib/equalizer'
import { EQ_PRESETS, useAudioStore } from '../../store/audioStore'

const BAND_LABELS = ['60Hz', '150Hz', '400Hz', '1KHz', '2.4K', '15KHz']

const GRAPH_W = 300
const GRAPH_H = 104
const PAD_X = 10
const PAD_Y = 8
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

function ResponseGraph({ gains, enabled }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { d, points } = responsePath(gains)
  const area = `${d} L ${points[points.length - 1].x} ${GRAPH_H} L ${points[0].x} ${GRAPH_H} Z`

  return (
    <div className={`sgm-eq__graphwrap ${enabled ? '' : 'is-disabled'}`}>
      <div className="sgm-eq__axis" aria-hidden="true">
        <span>+12</span>
        <span>0</span>
        <span>-12</span>
      </div>
      <div className="sgm-eq__graphcol">
        <svg
          className="sgm-eq__graph"
          viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label="Equalizer frequency response"
        >
          <defs>
            <linearGradient id={`eqfill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E50914" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#E50914" stopOpacity="0" />
            </linearGradient>
          </defs>

          {points.map((point, i) => (
            <line
              key={EQ_FREQUENCIES[i]}
              x1={point.x}
              y1={PAD_Y}
              x2={point.x}
              y2={GRAPH_H - 2}
              stroke="#313030"
              strokeWidth="1"
            />
          ))}
          <line x1="0" y1={MID_Y} x2={GRAPH_W} y2={MID_Y} stroke="#3a3a3a" strokeWidth="1" />

          <path d={area} fill={`url(#eqfill-${uid})`} />
          <path
            d={d}
            fill="none"
            stroke="#E50914"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.map((point, i) => (
            <circle
              key={EQ_FREQUENCIES[i]}
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#FFFFFF"
              stroke="#E50914"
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
 * Six-band equalizer with presets and a live response graph. Works on both
 * mobile and desktop — the styles are self-contained (`.sgm-eq`) and use the
 * SARGAM palette, so the control looks identical wherever it is mounted.
 */
export default function EqualizerControls({ compact = false }) {
  const enabled = useAudioStore((s) => s.enabled)
  const gains = useAudioStore((s) => s.gains)
  const preset = useAudioStore((s) => s.preset)
  const setEnabled = useAudioStore((s) => s.setEnabled)
  const setGain = useAudioStore((s) => s.setGain)
  const applyPreset = useAudioStore((s) => s.applyPreset)
  const reset = useAudioStore((s) => s.reset)

  return (
    <div className={`sgm-eq ${compact ? 'sgm-eq--compact' : ''}`}>
      <div className="sgm-eq__head">
        <div className="sgm-eq__head-text">
          <span className="sgm-eq__title">Equalizer</span>
          <span className="sgm-eq__hint">
            {enabled ? 'Active · 6-band' : 'Off · tap to enable'}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Enable equalizer"
          className="sgm-switch"
          onClick={() => setEnabled(!enabled)}
        />
      </div>

      <div className="sgm-eq__presets" role="group" aria-label="Equalizer presets">
        {Object.entries(EQ_PRESETS).map(([key, value]) => (
          <button
            key={key}
            type="button"
            className="sgm-pill sgm-eq__preset"
            aria-pressed={preset === key}
            onClick={() => applyPreset(key)}
          >
            {value.label}
          </button>
        ))}
        {preset === 'manual' && (
          <span
            className="sgm-pill sgm-eq__preset sgm-eq__preset--status"
            aria-current="true"
          >
            Custom
          </span>
        )}
        <button type="button" className="sgm-eq__reset" onClick={reset}>
          Reset
        </button>
      </div>

      <ResponseGraph gains={gains} enabled={enabled} />

      <div className={`sgm-eq__bands ${enabled ? '' : 'is-disabled'}`}>
        {EQ_FREQUENCIES.map((frequency, i) => {
          const gain = gains[i] ?? 0
          const fill = ((gain + 12) / 24) * 100
          return (
            <div className="sgm-eq__band" key={frequency}>
              <span className="sgm-eq__value">{gain > 0 ? `+${gain}` : gain}</span>
              <span className="sgm-eq__slot">
                <input
                  type="range"
                  className="sgm-eq__slider"
                  min="-12"
                  max="12"
                  step="1"
                  value={gain}
                  disabled={!enabled}
                  aria-label={`${BAND_LABELS[i]} band gain`}
                  style={{ '--eq-fill': `${fill}%` }}
                  onChange={(e) => setGain(i, e.target.value)}
                />
              </span>
              <span className="sgm-eq__freq">{BAND_LABELS[i]}</span>
            </div>
          )
        })}
      </div>

      <p className="sgm-eq__note">
        Applies to streamed audio (Audius). YouTube playback runs in a
        cross-origin embedded player, which does not expose an audio signal to
        Web Audio, so it is not processed.
      </p>
    </div>
  )
}
