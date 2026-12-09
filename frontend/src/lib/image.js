/**
 * Read an image file and downscale it to a square-ish JPEG data URL.
 * Keeps uploads inside the API's JSON limit without needing cloud storage.
 */
export function readImageFile(file, { max = 512, quality = 0.84 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image selected'))
      return
    }
    if (!String(file.type || '').startsWith('image/')) {
      reject(new Error('Please choose an image file'))
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Image is too large (max 12 MB)'))
      return
    }

    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1))
        const width = Math.max(1, Math.round((img.width || max) * scale))
        const height = Math.max(1, Math.round((img.height || max) * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      } catch (err) {
        reject(err)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image'))
    }
    img.src = url
  })
}
