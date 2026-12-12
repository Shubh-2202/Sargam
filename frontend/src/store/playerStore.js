import { create } from 'zustand'
import { endpoints } from '../lib/api'
import { languageOf } from '../lib/language'
import { youtubeEngine } from '../lib/youtubeEngine'
import { ensureEqIfEnabled, setEqElement } from '../lib/equalizer'
import { audioCache } from '../lib/audioCache'
import { kvGet, kvSet, clearUserCaches } from '../lib/mediaCache'

const DEFAULT_VOLUME = 1

const audio = typeof window !== 'undefined' ? new Audio() : null
if (audio) {
  setEqElement(audio)
  audio.preload = 'metadata'
  // The store is the source of truth for volume; mirror its default onto the
  // real element so playback never starts at a different level than the UI.
  audio.volume = DEFAULT_VOLUME
}

const YT = 'youtube'

// Videos that genuinely failed (unavailable / embedding disabled). We skip each
// one at most once so music keeps playing without looping or skipping endlessly.
const failedVideoIds = new Set()
// Alternate-upload retry bookkeeping (same song, a different, playable video).
const altTries = new Map()
let altBusy = false
// Audio-fallback bookkeeping for non-embeddable YouTube videos (error 150).
const audioFallbackTried = new Set()
const audioFallbackFailed = new Set()
function normTitle(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Bumped on every teardown. Async playback callbacks capture the value at
 * call time and bail out if it has changed, so a pending play() promise or a
 * late YouTube event can never restart audio after logout.
 */
let playbackEpoch = 0

function currentEpoch() {
  return playbackEpoch
}

function pickRandomIndex(length, exclude) {
  if (length <= 1) return exclude
  let idx = exclude
  while (idx === exclude) idx = Math.floor(Math.random() * length)
  return idx
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return
  try {
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'SARGAM',
      artwork: track.artwork
        ? [{ src: track.artwork, sizes: '480x480', type: 'image/jpeg' }]
        : [],
    })
  } catch {
    /* ignore */
  }
}

function clearMediaSession() {
  if (!('mediaSession' in navigator)) return
  const actions = ['play', 'pause', 'nexttrack', 'previoustrack', 'seekbackward', 'seekforward', 'stop']
  for (const action of actions) {
    try {
      navigator.mediaSession.setActionHandler(action, null)
    } catch {
      /* action unsupported in this browser */
    }
  }
  try {
    navigator.mediaSession.metadata = null
    navigator.mediaSession.playbackState = 'none'
  } catch {
    /* ignore */
  }
}

export const usePlayerStore = create((set, get) => ({
  queue: [],
  index: -1,
  current: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: DEFAULT_VOLUME,
  muted: false,
  shuffle: false,
  repeat: 'off', // off | all | one
  loadingTrack: false,
  loadingSimilar: false,
  autoplay: true,
  engine: 'audio', // 'audio' (Audius) | 'youtube'

  setAutoplay(value) {
    set({ autoplay: Boolean(value) })
  },

  /**
   * Restore the last queue/current track from the device cache so the UI and
   * "recently played" appear instantly on reload. Restored paused — browser
   * autoplay policy forbids starting audio without a gesture; one tap resumes,
   * and cached Audius audio makes it start with no buffering.
   */
  hydrateSession() {
    if (get().queue.length > 0) return
    kvGet('queue:current')
      .then((record) => {
        const snapshot = record && record.value
        if (!snapshot || !Array.isArray(snapshot.queue) || snapshot.queue.length === 0) return
        if (Date.now() - (snapshot.savedAt || 0) > 30 * 24 * 60 * 60 * 1000) return
        if (get().queue.length > 0) return
        const index = Math.max(0, Math.min(Number(snapshot.index) || 0, snapshot.queue.length - 1))
        const current = snapshot.queue[index] || snapshot.current || null
        set({
          queue: snapshot.queue,
          index,
          current,
          volume: typeof snapshot.volume === 'number' ? snapshot.volume : DEFAULT_VOLUME,
          muted: Boolean(snapshot.muted),
          shuffle: Boolean(snapshot.shuffle),
          repeat: ['off', 'all', 'one'].includes(snapshot.repeat) ? snapshot.repeat : 'off',
          isPlaying: false,
          currentTime: 0,
          duration: current?.duration || 0,
          loadingTrack: false,
          engine: current && current.provider === YT ? 'youtube' : 'audio',
        })
        if (audio) audio.volume = get().muted ? 0 : get().volume
        audioCache.hydrate([current, snapshot.queue[index + 1]])
      })
      .catch(() => {})
  },

  _load(track) {
    if (!track) return
    // A fresh explicit load may retry the audio fallback for this track.
    audioFallbackTried.delete(track.id)
    const isYouTube = track.provider === YT
    const engineKind = isYouTube ? 'youtube' : 'audio'
    const epoch = currentEpoch()

    set({
      current: track,
      currentTime: 0,
      duration: track.duration || 0,
      loadingTrack: true,
      engine: engineKind,
    })

    // Stop whichever engine isn't in use.
    if (isYouTube) {
      audio?.pause()
      youtubeEngine.setVolume(get().volume)
      youtubeEngine.mute(get().muted)
      youtubeEngine.load(track.id)
      youtubeEngine.play()
    } else {
      youtubeEngine.pause()
      if (!audio) return
      // Rebuild the EQ chain on the first gesture when the user left it enabled.
      ensureEqIfEnabled()
      // Prefer a cached Blob (instant, no buffering); fall back to streaming.
      const cachedUrl = audioCache.getUrl(track)
      audio.src = cachedUrl || endpoints.streamUrl(track.id)
      audio.currentTime = 0
      audio.volume = get().muted ? 0 : get().volume
      const p = audio.play()
      if (p) {
        p.then(() => {
          // A logout happened while play() was resolving — stop it again.
          if (epoch !== currentEpoch()) audio.pause()
        }).catch(() => {
          if (epoch === currentEpoch()) set({ isPlaying: false })
        })
      }
    }

    // Warm the next Audius track so the coming transition is gapless.
    if (epoch === currentEpoch()) {
      audioCache.prefetchNext(get().queue, get().index, get().repeat)
    }

    endpoints.recent(track.id, track).catch(() => {})
    if (epoch === currentEpoch()) updateMediaSession(track)
  },

  playQueue(tracks, startIndex = 0, options = {}) {
    let queue = Array.isArray(tracks) ? tracks.filter(Boolean) : []
    if (queue.length === 0) return
    let idx = Math.max(0, Math.min(startIndex, queue.length - 1))

    if (options.matchLanguage && queue.length > 1) {
      const selected = queue[idx]
      const lang = languageOf(selected)
      const same = queue.filter((track) => languageOf(track) === lang)
      if (same.length >= 2 && same.length < queue.length) {
        const nextIndex = same.indexOf(selected)
        queue = same
        idx = nextIndex >= 0 ? nextIndex : 0
      }
    }

    set({ queue, index: idx, loadingTrack: true })
    get()._load(queue[idx])
    // Single tracks and language-filtered queues need related tracks to have a
    // useful Next/Prev list instead of one or two songs.
    if (queue.length === 1 || (options.matchLanguage && queue.length < 7)) {
      get().autoplaySimilar(false, true)
    }
  },

  playTrack(track, tracks = null, startIndex = 0) {
    if (tracks) {
      get().playQueue(tracks, startIndex)
      return
    }
    const currentQueue = get().queue
    const existing = currentQueue.findIndex((t) => t.id === track.id)
    if (existing >= 0) {
      set({ index: existing })
      get()._load(currentQueue[existing])
    } else {
      const queue = [...currentQueue, track]
      set({ queue, index: queue.length - 1 })
      get()._load(track)
    }
  },

  /** Play one search result and immediately build a related-track queue. */
  playTrackWithRelated(track) {
    if (!track) return
    get().playQueue([track], 0)
    get().autoplaySimilar(false)
  },

  /** Append one or more tracks to the queue without interrupting playback. */
  addToQueue(input) {
    const tracks = Array.isArray(input) ? input.filter(Boolean) : input ? [input] : []
    if (!tracks.length) return
    const { queue, current } = get()
    if (!current) {
      get().playQueue(tracks, 0)
      return
    }
    const seen = new Set(queue.map((t) => t.id))
    const additions = tracks.filter((t) => t && !seen.has(t.id))
    if (!additions.length) return
    set({ queue: [...queue, ...additions] })
  },

  /** Play a YouTube track through the backend audio stream (non-embeddable). */
  playAudioFallback(track) {
    if (!track || !audio) return
    const epoch = currentEpoch()
    youtubeEngine.pause()
    set({
      current: track,
      engine: 'audio',
      currentTime: 0,
      duration: track.duration || 0,
      loadingTrack: true,
    })
    ensureEqIfEnabled()
    audio.src = endpoints.youtubeAudio(track.id)
    audio.currentTime = 0
    audio.volume = get().muted ? 0 : get().volume
    const p = audio.play()
    if (p) {
      p.then(() => {
        if (epoch !== currentEpoch()) audio.pause()
      }).catch(() => {
        if (epoch === currentEpoch()) set({ isPlaying: false, loadingTrack: false })
      })
    }
    updateMediaSession(track)
    endpoints.recent(track.id, track).catch(() => {})
  },

  toggle() {
    const { current, engine, isPlaying } = get()
    if (!current) return
    if (engine === 'youtube') {
      if (isPlaying) youtubeEngine.pause()
      else youtubeEngine.play()
      return
    }
    if (!audio) return
    if (audio.paused) audio.play().catch(() => {})
    else audio.pause()
  },

  next(auto = false) {
    const { queue, index, repeat, shuffle } = get()
    if (queue.length === 0) return
    if (auto && repeat === 'one') {
      get().seek(0)
      if (get().engine === 'youtube') youtubeEngine.play()
      else audio?.play().catch(() => {})
      return
    }

    let nextIndex
    if (shuffle) {
      nextIndex = pickRandomIndex(queue.length, index)
    } else if (index + 1 < queue.length) {
      nextIndex = index + 1
    } else if (repeat === 'all') {
      nextIndex = 0
    } else {
      if (auto) {
        if (get().autoplay) {
          get().autoplaySimilar()
          return
        }
        set({ isPlaying: false })
        audio?.pause()
        youtubeEngine.pause()
        return
      }
      // Manual Next at the end should discover a fresh related track, never
      // restart the same song/collection.
      get().autoplaySimilar(true, true)
      return
    }
    set({ index: nextIndex })
    get()._load(queue[nextIndex])
  },

  /**
   * End-of-queue discovery: follow YouTube's related-video graph for the
   * current track (same vibe/genre), then fall back to an artist search only if
   * recommendations are unavailable.
   */
  async autoplaySimilar(advance = true, force = false) {
    const { current, autoplay, loadingSimilar } = get()
    if (!current || loadingSimilar) return
    if (!autoplay && !force) {
      if (advance) set({ isPlaying: false })
      return
    }

    const requestId = current.id
    set({ loadingSimilar: true })
    try {
      let candidates = []

      if (current.provider !== 'audius') {
        try {
          const { data } = await endpoints.related(current.id, { limit: 10 })
          candidates = data.tracks || []
        } catch {
          /* related unavailable — fall through to search */
        }
      }

      if (!candidates.length) {
        const query = current.artist || current.title
        const { data } = await endpoints.search(query, 'tracks')
        candidates = data.tracks || []
      }

      const latest = get()
      if (latest.current?.id !== requestId) {
        set({ loadingSimilar: false })
        return
      }

      const seenIds = new Set(latest.queue.map((t) => t.id))
      const norm = (s) =>
        String(s || '')
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      const seenTitles = new Set(latest.queue.map((t) => norm(t.title)))
      const currentTitle = norm(current.title)
      const currentLanguage = languageOf(current)
      const sameLanguageCandidates = candidates.filter(
        (track) => languageOf(track) === currentLanguage
      )
      const pool = sameLanguageCandidates.length ? sameLanguageCandidates : candidates
      const fresh = pool
        .filter(
          (t) =>
            t &&
            !seenIds.has(t.id) &&
            t.id !== current.id &&
            !seenTitles.has(norm(t.title)) &&
            (!currentTitle ||
              (!norm(t.title).includes(currentTitle) &&
                !currentTitle.includes(norm(t.title))))
        )
        .slice(0, 8)

      if (!fresh.length) {
        if (advance) {
          set({ isPlaying: false, loadingSimilar: false })
          audio?.pause()
          youtubeEngine.pause()
        } else {
          set({ loadingSimilar: false })
        }
        return
      }

      const nextQueue = [...latest.queue, ...fresh]
      if (advance) {
        set({
          queue: nextQueue,
          index: latest.queue.length,
          loadingSimilar: false,
        })
        get()._load(fresh[0])
      } else {
        set({ queue: nextQueue, loadingSimilar: false })
      }
    } catch {
      if (advance) set({ isPlaying: false, loadingSimilar: false })
      else set({ loadingSimilar: false })
    }
  },

  prev() {
    const { queue, index, currentTime } = get()
    if (currentTime > 3) {
      get().seek(0)
      return
    }
    if (queue.length === 0) return
    if (index <= 0) {
      // No earlier track exists; discover a related one instead of replaying the
      // same song or wrapping to the end of the collection.
      get().autoplaySimilar(true, true)
      return
    }
    const prevIndex = index - 1
    set({ index: prevIndex })
    get()._load(queue[prevIndex])
  },

  seek(seconds) {
    const target = Math.max(0, seconds)
    if (get().engine === 'youtube') {
      youtubeEngine.seek(target)
      set({ currentTime: target })
      return
    }
    if (!audio) return
    audio.currentTime = target
    set({ currentTime: audio.currentTime })
  },

  setVolume(v) {
    const volume = Math.max(0, Math.min(1, v))
    set({ volume, muted: volume === 0 })
    if (audio) audio.volume = volume
    youtubeEngine.setVolume(volume)
    if (get().engine === 'youtube') youtubeEngine.mute(volume === 0)
  },

  toggleMute() {
    const muted = !get().muted
    set({ muted })
    if (audio) audio.volume = muted ? 0 : get().volume
    if (get().engine === 'youtube') youtubeEngine.mute(muted)
  },

  toggleShuffle() {
    set({ shuffle: !get().shuffle })
  },

  cycleRepeat() {
    const order = ['off', 'all', 'one']
    const next = order[(order.indexOf(get().repeat) + 1) % order.length]
    set({ repeat: next })
  },

  /** Remove one queue position. Removing the current track advances playback. */
  removeFromQueue(position) {
    const { queue, index } = get()
    if (position < 0 || position >= queue.length) return

    if (position === index) {
      const nextQueue = queue.filter((_, i) => i !== position)
      if (nextQueue.length === 0) {
        audio?.pause()
        youtubeEngine.pause()
        set({
          queue: [],
          index: -1,
          current: null,
          isPlaying: false,
          currentTime: 0,
          duration: 0,
          loadingTrack: false,
        })
        return
      }
      const nextIndex = Math.min(position, nextQueue.length - 1)
      set({ queue: nextQueue, index: nextIndex })
      get()._load(nextQueue[nextIndex])
      return
    }

    const nextQueue = queue.filter((_, i) => i !== position)
    set({
      queue: nextQueue,
      index: position < index ? index - 1 : index,
    })
  },

  /** Clear everything after the current track (keeps what is playing). */
  clearQueue() {
    const { queue, index, current } = get()
    if (!current) {
      set({ queue: [], index: -1 })
      return
    }
    const keepIndex = index >= 0 && queue[index] ? index : 0
    set({ queue: [queue[keepIndex]], index: 0 })
  },

  /** Move a queue item (used by the mobile up/down controls). */
  moveInQueue(from, to) {
    const { queue, index } = get()
    if (
      from < 0 ||
      to < 0 ||
      from >= queue.length ||
      to >= queue.length ||
      from === to
    ) {
      return
    }

    const nextQueue = [...queue]
    const [moved] = nextQueue.splice(from, 1)
    nextQueue.splice(to, 0, moved)

    let nextIndex = index
    if (from === index) nextIndex = to
    else if (from < index && to >= index) nextIndex = index - 1
    else if (from > index && to <= index) nextIndex = index + 1

    set({ queue: nextQueue, index: nextIndex })
  },

  handleEnded() {
    get().next(true)
  },

  /**
   * Centralized teardown — stop every audio source and clear all playback
   * state. Called on logout (and available for any future teardown path).
   *
   * Order matters: we invalidate async callbacks FIRST, then stop the audio
   * while the references are still alive, and only then clear the state.
   */
  resetPlayback() {
    // 1. Invalidate any in-flight load/play callbacks so they cannot resume.
    playbackEpoch += 1

    // 2. Stop the YouTube iframe engine (its own poll timer + player instance).
    try {
      youtubeEngine.destroy()
    } catch {
      /* ignore */
    }

    // 3. Stop the shared <audio> element and release the media resource.
    if (audio) {
      try {
        audio.pause()
        audio.currentTime = 0
        audio.removeAttribute('src')
        audio.load()
      } catch {
        /* ignore */
      }
    }

    // 4. Any other media elements that may be playing (e.g. a stray <video>).
    if (typeof document !== 'undefined') {
      document.querySelectorAll('audio, video').forEach((el) => {
        try {
          if (el !== audio) {
            el.pause()
            el.currentTime = 0
          }
        } catch {
          /* ignore */
        }
      })
    }

    // 5. Drop OS-level media controls.
    clearMediaSession()

    // 6. Reset all user-specific player state.
    set({
      queue: [],
      index: -1,
      current: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      loadingTrack: false,
      loadingSimilar: false,
      shuffle: false,
      repeat: 'off',
      engine: 'audio',
    })

    // 7. Drop device-cached queue/audio so the next user starts clean.
    audioCache.revokeAll()
    clearUserCaches().catch(() => {})
  },
}))

// --- Audio element (Audius) wiring ---
if (audio) {
  audio.addEventListener('timeupdate', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ currentTime: audio.currentTime })
  })
  audio.addEventListener('durationchange', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ duration: audio.duration || 0 })
  })
  audio.addEventListener('loadedmetadata', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ duration: audio.duration || 0, loadingTrack: false })
  })
  audio.addEventListener('play', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ isPlaying: true })
  })
  audio.addEventListener('pause', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ isPlaying: false })
  })
  audio.addEventListener('ended', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.getState().handleEnded()
  })
  audio.addEventListener('error', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ isPlaying: false, loadingTrack: false })
    // A failed audio fallback (non-embeddable YouTube video) → move on once.
    const cur = usePlayerStore.getState().current
    if (cur && cur.provider === 'youtube' && !audioFallbackFailed.has(cur.id)) {
      audioFallbackFailed.add(cur.id)
      usePlayerStore.getState().next(true)
    }
  })
  audio.addEventListener('volumechange', () => {
    if (usePlayerStore.getState().engine !== 'audio') return
    usePlayerStore.setState({ muted: audio.muted || audio.volume === 0 })
  })
}

// --- YouTube iframe engine wiring ---
youtubeEngine.setHandlers({
  onReady: () => {
    // A freshly built IFrame player starts at YouTube's own volume, not ours.
    // Re-apply the current session volume so the engine never drifts from the
    // store (this does not force 100% — it restores whatever the user chose).
    const s = usePlayerStore.getState()
    youtubeEngine.setVolume(s.volume)
    youtubeEngine.mute(s.muted)
  },
  onStateChange: (state) => {
    const s = usePlayerStore.getState()
    if (s.engine !== 'youtube') return
    // After logout there is no current track or queue — ignore late events.
    if (!s.current || s.queue.length === 0) return
    const YT = window.YT?.PlayerState
    if (!YT) return
    if (state === YT.PLAYING) {
      failedVideoIds.delete(s.current?.id)
      usePlayerStore.setState({ isPlaying: true, loadingTrack: false })
    } else if (state === YT.PAUSED) {
      usePlayerStore.setState({ isPlaying: false })
    } else if (state === YT.ENDED) {
      // Ignore a stale ENDED from a video we already navigated away from, so a
      // late event can't change the song the user is currently on.
      const playingId = youtubeEngine.videoId?.()
      if (!playingId || playingId === s.current.id) {
        usePlayerStore.getState().handleEnded()
      }
    } else if (state === YT.BUFFERING) {
      usePlayerStore.setState({ loadingTrack: true })
    }
  },
  onTime: (time, duration) => {
    const s = usePlayerStore.getState()
    if (s.engine !== 'youtube' || !s.current) return
    usePlayerStore.setState({
      currentTime: time || 0,
      ...(duration ? { duration } : {}),
    })
  },
  onError: () => {
    const s = usePlayerStore.getState()
    if (s.engine !== 'youtube' || !s.current) return
    const failed = { id: s.current.id, title: s.current.title, artist: s.current.artist }
    usePlayerStore.setState({ isPlaying: false, loadingTrack: false })

    // Embedding disabled (YouTube error 150) / unplayable in the iframe: play
    // the same track's audio through the backend instead of changing the song.
    if (!audioFallbackTried.has(failed.id)) {
      audioFallbackTried.add(failed.id)
      usePlayerStore.getState().playAudioFallback(s.current)
      return
    }

    // Already failed once → advance rather than loop on it.
    if (failedVideoIds.has(failed.id)) {
      usePlayerStore.getState().next(true)
      return
    }
    failedVideoIds.add(failed.id)

    // Some uploads disable embedding (error 150) — that exact video can never
    // play in an iframe. Find the SAME song from another, embeddable upload and
    // play that instead, so the track the user picked still plays.
    const key = normTitle(failed.title).slice(0, 40)
    const tries = altTries.get(key) || 0
    if (altBusy || tries >= 2) {
      usePlayerStore.getState().next(true)
      return
    }
    altTries.set(key, tries + 1)
    altBusy = true
    const query = `${failed.title} ${failed.artist || ''}`.trim()
    endpoints
      .search(query, 'tracks', 'youtube', { limit: 10 })
      .then(({ data }) => {
        const cur = usePlayerStore.getState()
        if (!cur.current || cur.current.id !== failed.id) return
        const want = normTitle(failed.title)
        const alt = (data.tracks || []).find(
          (t) =>
            t &&
            t.id &&
            !failedVideoIds.has(t.id) &&
            normTitle(t.title).slice(0, 18) === want.slice(0, 18)
        )
        if (alt) {
          const queue = cur.queue.map((t) => (t.id === failed.id ? alt : t))
          usePlayerStore.setState({ queue })
          usePlayerStore.getState()._load(alt)
        } else {
          usePlayerStore.getState().next(true)
        }
      })
      .catch(() => usePlayerStore.getState().next(true))
      .finally(() => {
        altBusy = false
      })
  },
})

if (typeof window !== 'undefined') {
  // Warm up the IFrame API early so the first click plays quickly.
  try {
    youtubeEngine.preload()
  } catch {
    /* ignore */
  }
}

// --- Session persistence -----------------------------------------------------
// Debounced so rapid queue edits (reorder, shuffle, seek-adjacent) write once.
let queueSaveTimer = null
function scheduleQueueSave() {
  if (queueSaveTimer) clearTimeout(queueSaveTimer)
  queueSaveTimer = setTimeout(() => {
    queueSaveTimer = null
    const state = usePlayerStore.getState()
    if (!state.queue.length) return
    kvSet('queue:current', {
      queue: state.queue,
      index: state.index,
      current: state.current,
      volume: state.volume,
      muted: state.muted,
      shuffle: state.shuffle,
      repeat: state.repeat,
      savedAt: Date.now(),
    }).catch(() => {})
  }, 700)
}

usePlayerStore.subscribe((state, prev) => {
  if (
    state.queue !== prev.queue ||
    state.index !== prev.index ||
    state.volume !== prev.volume ||
    state.muted !== prev.muted ||
    state.shuffle !== prev.shuffle ||
    state.repeat !== prev.repeat
  ) {
    scheduleQueueSave()
  }
})

// Restore the last session (paused) as soon as the app boots.
usePlayerStore.getState().hydrateSession()
