import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import {
  getLibrary,
  likeTrack,
  unlikeTrack,
  saveAlbum,
  unsaveAlbum,
  followArtist,
  unfollowArtist,
  addRecent,
} from '../controllers/libraryController.js'

const router = Router()

router.use(requireAuth)

router.get('/', getLibrary)
router.post('/like/:trackId', likeTrack)
router.delete('/like/:trackId', unlikeTrack)
router.post('/save-album/:id', saveAlbum)
router.delete('/save-album/:id', unsaveAlbum)
router.post('/follow/:artistId', followArtist)
router.delete('/follow/:artistId', unfollowArtist)
router.post('/recent/:trackId', addRecent)

export default router
