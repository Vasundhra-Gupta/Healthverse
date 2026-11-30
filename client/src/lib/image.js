/**
 * Compress an image File to a max dimension (~1600px) JPEG.
 * Returns a File ready to append to FormData. Falls back to original
 * if canvas isn't available (shouldn't happen in modern browsers).
 */
export async function compressImage(file, maxDim = 1600, quality = 0.86) {
  if (!file || !file.type.startsWith('image/')) return file
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const scale = Math.min(1, maxDim / Math.max(width, height))
    if (scale === 1 && file.size < 2 * 1024 * 1024) return file // small enough
    const w = Math.round(width * scale)
    const h = Math.round(height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, w, h)
    const blob = await new Promise((res) =>
      canvas.toBlob(res, 'image/jpeg', quality),
    )
    if (!blob) return file
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', {
      type: 'image/jpeg',
    })
  } catch {
    return file
  }
}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
