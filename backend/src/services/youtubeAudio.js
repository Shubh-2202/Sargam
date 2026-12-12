import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)

/**
 * Path to the yt-dlp binary shipped with the `yt-dlp-exec` dependency.
 * Used to proxy audio for YouTube videos the official IFrame player cannot
 * embed (error 150). The backend streams the bytes itself, because a direct
 * googlevideo URL is signed to the resolving client and won't play elsewhere.
 */
const mainPath = require.resolve('yt-dlp-exec')
const pkgRoot = path.resolve(path.dirname(mainPath), '..')
const BIN = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'

export const youtubeDlPath = path.join(pkgRoot, 'bin', BIN)

export function isYoutubeId(id) {
  return /^[A-Za-z0-9_-]{11}$/.test(String(id || '').trim())
}
