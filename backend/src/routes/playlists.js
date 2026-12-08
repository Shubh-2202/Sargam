import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import {
  listPlaylists,
  getPlaylist,
  createPlaylist,
  updatePlaylist,
  deletePlaylist,
  addTracks,
  removeTrack,
  reorderTracks,
  createPlaylistSchema,
  updatePlaylistSchema,
} from '../controllers/playlistController.js'

const router = Router()

router.use(requireAuth)

router.get('/', listPlaylists)
router.post('/', validateBody(createPlaylistSchema), createPlaylist)
router.get('/:id', getPlaylist)
router.put('/:id', validateBody(updatePlaylistSchema), updatePlaylist)
router.delete('/:id', deletePlaylist)

router.post('/:id/tracks', addTracks)
router.delete('/:id/tracks/:trackId', removeTrack)
router.put('/:id/reorder', reorderTracks)

export default router
