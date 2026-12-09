import { EQ_FREQUENCIES } from '../../lib/equalizer'
import { EQ_PRESETS, useAudioStore } from '../../store/audioStore'

const BAND_LABELS = ['60Hz', '150Hz', '400Hz', '1KHz', '2.4K', '15KHz']

/**
 * Six-band equalizer with presets. Works on both mobile and desktop — the
 * styles are self-contained (`.sgm-eq`) and use the SARGAM palette, so the
 * control looks identical wherever it is mounted.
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
        <button
          type="button"
          className="sgm-pill sgm-eq__preset"
          aria-pressed={preset === 'manual'}
          onClick={() => applyPreset('flat')}
        >
          Manual
        </button>
        <button type="button" className="sgm-eq__reset" onClick={reset}>
          Reset
        </button>
      </div>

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
        Applies to streamed audio. YouTube playback is controlled by the embedded
        player, which does not expose an audio graph.
      </p>
    </div>
  )
}
