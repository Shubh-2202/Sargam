import { Router } from 'express'
import {
  search,
  trending,
  onRepeat,
  getTrack,
  getArtist,
  getPlaylist,
  stream,
  cacheTrack,
  lyrics,
} from '../controllers/musicController.js'

const router = Router()

router.get('/search', search)
router.get('/trending', trending)
router.get('/on-repeat', onRepeat)
router.get('/track/:id', getTrack)
router.post('/track/:id/cache', cacheTrack)
router.get('/artist/:id', getArtist)
router.get('/playlist/:id', getPlaylist)
router.get('/stream/:id', stream)
router.get('/lyrics', lyrics)

export default router
