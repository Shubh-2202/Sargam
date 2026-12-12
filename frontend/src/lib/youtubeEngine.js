/**
 * YouTube IFrame engine.
 *
 * Plays YouTube videos through the official IFrame Player API (legal, full
 * songs) inside a hidden container. Exposes a tiny imperative surface that the
 * player store drives, mirroring the <audio> element's capabilities.
 */

let player = null
let apiReady = false
let apiLoading = false
let pendingVideoId = null
let pollTimer = null

// Callbacks wired by the store.
let handlers = {
  onReady: null,
  onStateChange: null,
  onTime: null,
  onError: null,
}

function ensureApi() {
  if (apiReady || apiLoading) return

  // The API script may already be in the document (we never remove it), in
  // which case `onYouTubeIframeAPIReady` will never fire again. Treat an
  // already-loaded global as ready and build the player directly.
  if (window.YT && typeof window.YT.Player === 'function') {
    apiReady = true
    createPlayer()
    return
  }

  apiLoading = true

  if (!document.getElementById('yt-iframe-api')) {
    const tag = document.createElement('script')
    tag.id = 'yt-iframe-api'
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
  }
  // The API calls this global when loaded.
  window.onYouTubeIframeAPIReady = () => {
    apiReady = true
    apiLoading = false
    createPlayer()
  }
}

function createPlayer() {
  // Reusing a container whose player was destroyed leaves a dead target node,
  // so start from a clean DOM subtree every time.
  const existing = document.getElementById('sargam-yt-player')
  if (existing) existing.remove()

  const container = document.createElement('div')
  container.id = 'sargam-yt-player'
  // Hidden but not display:none (some browsers won't play in display:none).
  // A real-size, offscreen player is treated as visible media by Chromium and
  // buffers far faster than a 1×1 one.
  container.style.position = 'fixed'
  container.style.width = '200px'
  container.style.height = '200px'
  container.style.left = '-9999px'
  container.style.top = '-9999px'
  container.style.opacity = '0'
  container.style.pointerEvents = 'none'
  document.body.appendChild(container)

  const inner = document.createElement('div')
  inner.id = 'sargam-yt-target'
  container.appendChild(inner)

  player = new window.YT.Player('sargam-yt-target', {
    height: '200',
    width: '200',
    playerVars: {
      autoplay: 1,
      controls: 0,
      disablekb: 1,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      iv_load_policy: 3,
      fs: 0,
      cc_load_policy: 0,
      origin: window.location.origin,
    },
    events: {
      onReady: () => {
        handlers.onReady?.()
        if (pendingVideoId) {
          loadVideo(pendingVideoId)
          pendingVideoId = null
        }
      },
      onStateChange: (event) => {
        handlers.onStateChange?.(event.data)
        if (event.data === window.YT.PlayerState.PLAYING) startPolling()
        else stopPolling()
      },
      onError: (event) => {
        handlers.onError?.(event.data)
      },
    },
  })
}

function startPolling() {
  stopPolling()
  void tick()
  pollTimer = setInterval(tick, 400)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function tick() {
  if (player && typeof player.getCurrentTime === 'function') {
    handlers.onTime?.(player.getCurrentTime(), player.getDuration?.() || 0)
  }
}

function loadVideo(videoId) {
  if (!player || typeof player.loadVideoById !== 'function') {
    pendingVideoId = videoId
    // Rebuild a player that a previous teardown tore down.
    if (!player) ensureApi()
    return
  }
  player.loadVideoById(videoId)
}

export const youtubeEngine = {
  setHandlers(next) {
    handlers = { ...handlers, ...next }
  },

  preload() {
    ensureApi()
  },

  load(videoId) {
    // The API script loads once per page, but the player instance may have been
    // destroyed by a logout teardown. Rebuild it whenever it is missing.
    if (!player) {
      if (window.YT && typeof window.YT.Player === 'function') {
        apiReady = true
        createPlayer()
      } else {
        ensureApi()
      }
    }

    if (!player) {
      // API still loading — remember the request for onReady.
      pendingVideoId = videoId
      return
    }
    loadVideo(videoId)
  },

  play() {
    if (player && typeof player.playVideo === 'function') player.playVideo()
  },

  pause() {
    if (player && typeof player.pauseVideo === 'function') player.pauseVideo()
  },

  seek(seconds) {
    if (player && typeof player.seekTo === 'function') {
      player.seekTo(seconds, true)
      handlers.onTime?.(seconds, player.getDuration?.() || 0)
    }
  },

  setVolume(volume) {
    if (player && typeof player.setVolume === 'function') player.setVolume(Math.round(volume * 100))
  },

  mute(muted) {
    if (!player) return
    if (muted) player.mute?.()
    else player.unMute?.()
  },

  /** Current loaded video id (or null) — used to ignore stale player events. */
  videoId() {
    try {
      return player?.getVideoData?.()?.video_id || null
    } catch {
      return null
    }
  },

  isReady() {
    return Boolean(player && apiReady)
  },

  destroy() {
    stopPolling()
    // Drop any queued video so it cannot auto-start on the next build.
    pendingVideoId = null
    try {
      if (player && typeof player.stopVideo === 'function') player.stopVideo()
      if (player && typeof player.destroy === 'function') player.destroy()
    } catch {
      /* player may already be torn down */
    }
    player = null
    // Keep `apiReady` true when the API script is already loaded, otherwise the
    // engine could never rebuild the player (the ready callback only fires
    // once per page load).
    apiReady = Boolean(window.YT && typeof window.YT.Player === 'function')
    apiLoading = false
    const container = typeof document !== 'undefined'
      ? document.getElementById('sargam-yt-player')
      : null
    if (container) container.remove()
  },
}
