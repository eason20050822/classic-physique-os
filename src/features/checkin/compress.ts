import { PhotoSchema } from '@/types'

export const acceptedPhotos = 'image/jpeg,image/png,image/webp'

async function verifyImage(file: File) {
  if (!file.size) throw new Error('文件为空，请重新选择照片。')
  if (file.size > 20 * 1024 * 1024) throw new Error('照片超过 20 MB，请选择较小的图片。')
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = head[0] === 255 && head[1] === 216 && head[2] === 255
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => head[i] === n)
  const webp =
    String.fromCharCode(...head.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...head.slice(8, 12)) === 'WEBP'
  if (!jpeg && !png && !webp) throw new Error('请选择 JPG、PNG 或 WebP 照片。')
}

function encode(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.size && blob.type === 'image/jpeg') resolve(blob)
        else reject(new Error('本机无法压缩这张照片，请换一张较小的图片。'))
      },
      'image/jpeg',
      quality,
    )
  })
}

function readPhoto(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const parsed = PhotoSchema.safeParse(reader.result)
      if (parsed.success) resolve(parsed.data)
      else reject(new Error('压缩后的图片仍过大，请换一张较小的照片。'))
    }
    reader.onerror = () => reject(new Error('照片读取失败，请重新选择。'))
    reader.readAsDataURL(blob)
  })
}

// Only the re-encoded pixels enter the draft. The source, filename and EXIF stay out of the log.
export async function compressPhoto(file: File) {
  await verifyImage(file)
  const url = URL.createObjectURL(file)
  const canvas = document.createElement('canvas')
  try {
    const image = new Image()
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('无法打开这张照片，请检查文件是否完整。'))
      image.src = url
    })
    const { naturalWidth: w, naturalHeight: h } = image
    if (Math.min(w, h) < 32) throw new Error('照片的短边需至少 32 像素，请选择更清晰的图片。')
    if (Math.max(w, h) > 12000 || w * h > 50000000) {
      throw new Error('分辨率过高，请将长边缩至 12,000 像素以内，总像素不超过 5,000 万。')
    }
    const scale = Math.min(1, 1600 / Math.max(w, h))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('浏览器无法处理照片，请换用支持画布的浏览器。')
    context.imageSmoothingQuality = 'high'
    context.fillStyle = '#101114'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    // Leave room for the prefix and Base64 expansion within PhotoSchema's 1,600,000 characters.
    for (const quality of [0.86, 0.74, 0.6, 0.45]) {
      const jpeg = await encode(canvas, quality)
      if (jpeg.size > 1199900) continue
      const src = await readPhoto(jpeg)
      const size = Math.ceil(jpeg.size / 1024)
      return { src, description: canvas.width + ' × ' + canvas.height + ' · ' + size + ' KB' }
    }
    throw new Error('压缩后的图片仍过大，请换一张较小的照片。')
  } finally {
    URL.revokeObjectURL(url)
    canvas.width = canvas.height = 0
  }
}
