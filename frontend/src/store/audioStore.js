import { create } from 'zustand'
import {
  DEFAULT_EQ_GAINS,
  EQ_FREQUENCIES,
  EQ_STORAGE_KEY,
  applyEq,
  ensureEqGraph,
  readEqSettings,
} from '../lib/equalizer'

export const EQ_PRESETS = {
  flat: { label: 'Flat', gains: [0, 0, 0, 0, 0, 0] },
  bass: { label: 'Bass Boost', gains: [8, 6, 2, 0, 0, 0] },
  vocal: { label: 'Vocal', gains: [-2, 0, 4, 6, 3, 0] },
  treble: { label: 'Treble', gains: [0, 0, 0, 3, 6, 8] },
  electronic: { label: 'Electronic', gains: [6, 4, 0, 2, 5, 7] },
}

function clampGain(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(-12, Math.min(12, Math.round(n)))
}

function persist(state) {
  try {
    localStorage.setItem(
      EQ_STORAGE_KEY,
      JSON.stringify({
        enabled: Boolean(state.enabled),
        gains: EQ_FREQUENCIES.map((_, i) => clampGain(state.gains?.[i])),
      })
    )
  } catch {
    /* private mode — settings stay in memory for this session */
  }
}

const stored = readEqSettings()

export const useAudioStore = create((set, get) => ({
  enabled: stored.enabled,
  gains: stored.gains?.length ? stored.gains : [...DEFAULT_EQ_GAINS],
  preset: 'manual',

  setEnabled(enabled) {
    set({ enabled })
    if (enabled) ensureEqGraph()
    applyEq(get())
    persist(get())
  },

  setGain(index, value) {
    if (index < 0 || index >= EQ_FREQUENCIES.length) return
    const gains = [...get().gains]
    gains[index] = clampGain(value)
    set({ gains, preset: 'manual', enabled: true })
    ensureEqGraph()
    applyEq(get())
    persist(get())
  },

  applyPreset(key) {
    const preset = EQ_PRESETS[key]
    if (!preset) return
    set({ preset: key, gains: [...preset.gains], enabled: true })
    ensureEqGraph()
    applyEq(get())
    persist(get())
  },

  reset() {
    set({ preset: 'flat', gains: [...DEFAULT_EQ_GAINS] })
    applyEq(get())
    persist(get())
  },
}))
