import { create } from 'zustand'
import { endpoints } from '../lib/api'
import { useAuthStore } from './authStore'

export const useLibraryStore = create((set, get) => ({
  likedSongs: [],
  savedAlbums: [],
  followedArtists: [],
  recentlyPlayed: [],
  loaded: false,
  loading: false,

  isLiked(trackId) {
    return get().likedSongs.some((t) => t.id === trackId)
  },

  isFollowing(artistId) {
    return get().followedArtists.some((a) => a.providerId === artistId)
  },

  isAlbumSaved(albumId) {
    return get().savedAlbums.some((a) => a.providerId === albumId)
  },

  async load(force = false) {
    if (!useAuthStore.getState().user) return
    if (get().loaded && !force) return
    set({ loading: true })
    try {
      const { data } = await endpoints.library()
      set({
        likedSongs: data.likedSongs || [],
        savedAlbums: data.savedAlbums || [],
        followedArtists: data.followedArtists || [],
        recentlyPlayed: data.recentlyPlayed || [],
        loaded: true,
        loading: false,
      })
    } catch {
      set({ loading: false })
    }
  },

  reset() {
    set({
      likedSongs: [],
      savedAlbums: [],
      followedArtists: [],
      recentlyPlayed: [],
      loaded: false,
    })
  },

  async toggleLike(track) {
    if (!useAuthStore.getState().user) throw new Error('Sign in to like songs')
    const liked = get().isLiked(track.id)
    // optimistic
    set({
      likedSongs: liked
        ? get().likedSongs.filter((t) => t.id !== track.id)
        : [track, ...get().likedSongs],
    })
    try {
      if (liked) await endpoints.unlike(track.id)
      else await endpoints.like(track.id, track)
    } catch (err) {
      // revert
      set({
        likedSongs: liked
          ? [track, ...get().likedSongs]
          : get().likedSongs.filter((t) => t.id !== track.id),
      })
      throw err
    }
  },

  async toggleFollow(artist) {
    if (!useAuthStore.getState().user) throw new Error('Sign in to follow artists')
    const following = get().isFollowing(artist.id)
    const entry = {
      providerId: artist.id,
      name: artist.name,
      artwork: artist.artwork,
      followers: artist.followers,
    }
    set({
      followedArtists: following
        ? get().followedArtists.filter((a) => a.providerId !== artist.id)
        : [entry, ...get().followedArtists],
    })
    try {
      if (following) await endpoints.unfollow(artist.id)
      else await endpoints.follow(artist.id, entry)
    } catch (err) {
      set({
        followedArtists: following
          ? [entry, ...get().followedArtists]
          : get().followedArtists.filter((a) => a.providerId !== artist.id),
      })
      throw err
    }
  },

  async addRecent(track) {
    if (!useAuthStore.getState().user) return
    const filtered = get().recentlyPlayed.filter((r) => r.track.id !== track.id)
    set({
      recentlyPlayed: [{ track, playedAt: new Date().toISOString() }, ...filtered].slice(0, 50),
    })
    try {
      await endpoints.recent(track.id, track)
    } catch {
      /* non-critical */
    }
  },
}))
