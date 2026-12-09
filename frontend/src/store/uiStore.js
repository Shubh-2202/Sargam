import { create } from 'zustand'

const HISTORY_KEY = 'sargam_search_history'
const DOODLES_KEY = 'sargam_doodles_enabled'

function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
  } catch {
    return []
  }
}

function readDoodles() {
  try {
    return localStorage.getItem(DOODLES_KEY) !== 'false'
  } catch {
    return true
  }
}

export const useUiStore = create((set, get) => ({
  sidebarCollapsed: false,
  rightPanelCollapsed: false,
  nowPlayingOpen: false,
  queueOpen: false,
  doodlesEnabled: readDoodles(),
  searchHistory: readHistory(),

  toggleSidebar() {
    set({ sidebarCollapsed: !get().sidebarCollapsed })
  },

  toggleRightPanel() {
    set({ rightPanelCollapsed: !get().rightPanelCollapsed })
  },

  openNowPlaying() {
    set({ nowPlayingOpen: true })
  },
  closeNowPlaying() {
    set({ nowPlayingOpen: false })
  },
  toggleNowPlaying() {
    set({ nowPlayingOpen: !get().nowPlayingOpen })
  },

  toggleQueue() {
    set({ queueOpen: !get().queueOpen })
  },
  closeQueue() {
    set({ queueOpen: false })
  },

  toggleDoodles() {
    const doodlesEnabled = !get().doodlesEnabled
    try {
      localStorage.setItem(DOODLES_KEY, String(doodlesEnabled))
    } catch {
      /* ignore */
    }
    set({ doodlesEnabled })
  },

  pushSearch(term) {
    const trimmed = term.trim()
    if (!trimmed) return
    const history = [trimmed, ...get().searchHistory.filter((t) => t !== trimmed)].slice(0, 8)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    set({ searchHistory: history })
  },

  clearSearchHistory() {
    localStorage.removeItem(HISTORY_KEY)
    set({ searchHistory: [] })
  },
}))
