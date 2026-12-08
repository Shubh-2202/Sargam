import { Router } from 'express'
import {
  search,
  trending,
  getTrack,
  getArtist,
  getPlaylist,
  stream,
  cacheTrack,
} from '../controllers/musicController.js'

const router = Router()

router.get('/search', search)
router.get('/trending', trending)
router.get('/track/:id', getTrack)
router.post('/track/:id/cache', cacheTrack)
router.get('/artist/:id', getArtist)
router.get('/playlist/:id', getPlaylist)
router.get('/stream/:id', stream)

export default router
