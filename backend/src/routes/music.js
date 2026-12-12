import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import {
  search,
  suggest,
  related,
  forYou,
  trending,
  onRepeat,
  curatedCollection,
  getTrack,
  getArtist,
  getPlaylist,
  stream,
  youtubeAudioStream,
  cacheTrack,
  lyrics,
} from '../controllers/musicController.js'

const router = Router()

router.get('/search', search)
router.get('/suggest', suggest)
router.get('/related/:id', related)
router.get('/for-you', requireAuth, forYou)
router.get('/trending', trending)
router.get('/on-repeat', onRepeat)
router.get('/curated/:id', curatedCollection)
router.get('/track/:id', getTrack)
router.post('/track/:id/cache', cacheTrack)
router.get('/artist/:id', getArtist)
router.get('/playlist/:id', getPlaylist)
router.get('/stream/:id', stream)
router.get('/audio/:id', youtubeAudioStream)
router.get('/lyrics', lyrics)

export default router
