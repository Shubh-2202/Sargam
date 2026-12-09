/**
 * Web Audio equalizer for the shared <audio> element (the Audius engine).
 *
 * YouTube playback runs inside an IFrame, so its audio cannot legally be
 * routed through Web Audio; the equalizer applies to element-based streams.
 * The graph is only built on a user gesture (play / toggle) so browsers never
 * start an audio context in a blocked state.
 */

export const EQ_STORAGE_KEY = 'sargam_audio_eq_v1'
export const EQ_FREQUENCIES = [60, 150, 400, 1000, 2400, 15000]

export const DEFAULT_EQ_GAINS = [0, 0, 0, 0, 0, 0]

let context = null
let sourceNode = null
let filters = []
let audioElement = null

export function setEqElement(el) {
  audioElement = el
}

export function readEqSettings() {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY)
    if (!raw) return { enabled: false, preset: 'flat', gains: [...DEFAULT_EQ_GAINS] }
    const parsed = JSON.parse(raw)
    const gains = Array.isArray(parsed?.gains) ? parsed.gains : DEFAULT_EQ_GAINS
    return {
      enabled: Boolean(parsed?.enabled),
      preset: typeof parsed?.preset === 'string' ? parsed.preset : 'manual',
      gains: EQ_FREQUENCIES.map((_, i) => {
        const value = Number(gains[i])
        return Number.isFinite(value) ? Math.max(-12, Math.min(12, value)) : 0
      }),
    }
  } catch {
    return { enabled: false, preset: 'flat', gains: [...DEFAULT_EQ_GAINS] }
  }
}

function applyToGraph(settings) {
  if (!filters.length) return
  filters.forEach((filter, i) => {
    const gain = settings.enabled ? Number(settings.gains?.[i]) || 0 : 0
    filter.gain.value = gain
  })
}

export function applyEq(settings) {
  applyToGraph(settings || readEqSettings())
}

/** Build the filter chain once. Safe to call repeatedly. */
export function ensureEqGraph() {
  if (typeof window === 'undefined' || !audioElement) return false
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {})
    return true
  }

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext
  if (!AudioContextCtor) return false

  try {
    context = new AudioContextCtor()
    sourceNode = context.createMediaElementSource(audioElement)
    filters = EQ_FREQUENCIES.map((frequency) => {
      const filter = context.createBiquadFilter()
      filter.type = 'peaking'
      filter.frequency.value = frequency
      filter.Q.value = 1.1
      filter.gain.value = 0
      return filter
    })

    let node = sourceNode
    for (const filter of filters) {
      node.connect(filter)
      node = filter
    }
    node.connect(context.destination)

    applyToGraph(readEqSettings())
    context.resume().catch(() => {})
    return true
  } catch {
    // A second source for the same element throws; keep the audio audible by
    // falling back to the element's default output.
    context = null
    sourceNode = null
    filters = []
    return false
  }
}

/** Build the graph on the first play when the user left the EQ enabled. */
export function ensureEqIfEnabled() {
  const settings = readEqSettings()
  if (!settings.enabled) return false
  return ensureEqGraph()
}
