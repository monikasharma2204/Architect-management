/** Shrinks a chosen photo in the browser (longest side 1600px, JPEG) before upload. */
export async function prepareCoverImage(file, maxSide = 1600) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG or WebP).')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This image could not be read. Try a JPG or PNG.')
  })
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob) throw new Error('This image could not be prepared for upload.')
  if (blob.size > 3 * 1024 * 1024) throw new Error('The image is too large even after resizing. Try a smaller photo.')
  return blob
}
