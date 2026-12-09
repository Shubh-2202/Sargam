import { create } from 'zustand'
import { endpoints } from '../lib/api'
import {
  DEFAULT_EQ_GAINS,
  EQ_FREQUENCIES,
  EQ_STORAGE_KEY,
  applyEq,
  ensureEqGraph,
  readEqSettings,
} from '../lib/equalizer'
import { useAuthStore } from './authStore'

export const EQ_PRESETS = {
  rnb: { label: 'RnB', gains: [5, 3, -1, 0, 2, 4] },
  flat: { label: 'Flat', gains: [0, 0, 0, 0, 0, 0] },
  bass: { label: 'Bass Boost', gains: [8, 6, 2, 0, 0, 0] },
  treble: { label: 'Treble Boost', gains: [0, 0, 0, 3, 6, 8] },
  vocal: { label: 'Vocal', gains: [-2, 0, 4, 6, 3, 0] },
  classical: { label: 'Classical', gains: [3, 2, 0, -1, 2, 4] },
  rock: { label: 'Rock', gains: [6, 4, -1, 2, 5, 7] },
}

function clampGain(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.max(-12, Math.min(12, Math.round(n)))
}

function normalizeGains(gains) {
  return EQ_FREQUENCIES.map((_, i) => clampGain(gains?.[i]))
}

function snapshot(state) {
  return {
    enabled: Boolean(state.enabled),
    preset: state.preset || 'manual',
    gains: normalizeGains(state.gains),
  }
}

function persistLocal(state) {
  try {
    localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(snapshot(state)))
  } catch {
    /* private mode — settings stay in memory for this session */
  }
}

let saveTimer = null

/**
 * Persist to the existing user-settings API as well as localStorage. The local
 * copy keeps the UI instant; the server copy follows the account across
 * devices. Debounced because slider drags fire continuously.
 */
function persistRemote(state) {
  if (typeof window === 'undefined') return
  const user = useAuthStore.getState().user
  if (!user) return

  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(async () => {
    const current = snapshot(state)
    try {
      const { data } = await endpoints.updateSettings({ equalizer: current })
      if (data?.user) useAuthStore.getState().setUser(data.user)
    } catch {
      /* the local copy remains authoritative for this session */
    }
  }, 500)
}

const stored = readEqSettings()

export const useAudioStore = create((set, get) => ({
  enabled: stored.enabled,
  gains: stored.gains?.length ? stored.gains : [...DEFAULT_EQ_GAINS],
  preset: stored.preset || 'manual',
  hydratedFor: null,

  /** Adopt the account's saved equalizer once per signed-in user. */
  hydrateFromUser(settings, userId) {
    if (!settings || !userId || get().hydratedFor === userId) return
    const gains = normalizeGains(settings.gains)
    set({
      enabled: Boolean(settings.enabled),
      preset: settings.preset || 'manual',
      gains,
      hydratedFor: userId,
    })
    applyEq(get())
    persistLocal(get())
  },

  setEnabled(enabled) {
    set({ enabled })
    if (enabled) ensureEqGraph()
    applyEq(get())
    persistLocal(get())
    persistRemote(get())
  },

  setGain(index, value) {
    if (index < 0 || index >= EQ_FREQUENCIES.length) return
    const gains = [...get().gains]
    gains[index] = clampGain(value)
    set({ gains, preset: 'manual', enabled: true })
    ensureEqGraph()
    applyEq(get())
    persistLocal(get())
    persistRemote(get())
  },

  applyPreset(key) {
    const preset = EQ_PRESETS[key]
    if (!preset) return
    set({ preset: key, gains: [...preset.gains], enabled: true })
    ensureEqGraph()
    applyEq(get())
    persistLocal(get())
    persistRemote(get())
  },

  reset() {
    set({ preset: 'flat', gains: [...DEFAULT_EQ_GAINS] })
    ensureEqGraph()
    applyEq(get())
    persistLocal(get())
    persistRemote(get())
  },
}))
