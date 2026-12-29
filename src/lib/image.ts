import type { PreparedImage } from './types'

/** 工作副本最长边，足够覆盖 600×600 级别的证件照再裁剪 */
export const MAX_WORK_EDGE = 2000

interface LoadedSource {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

function isHeicFile(file: File): boolean {
  if (/\.(hei[cf])$/i.test(file.name)) return true
  if (/image\/hei[cf]/i.test(file.type)) return true
  return false
}

async function looksLikeHeic(file: File): Promise<boolean> {
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const tag = String.fromCharCode(...head.slice(4, 12))
    return tag.startsWith('ftyphei') || tag.startsWith('ftypmif') || tag.startsWith('ftyphev')
  } catch {
    return false
  }
}

async function convertHeic(file: File): Promise<Blob> {
  const mod = (await import('heic2any')) as unknown as {
    default: (options: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]>
  }
  const result = await mod.default({ blob: file, toType: 'image/jpeg', quality: 0.94 })
  const blob = Array.isArray(result) ? result[0] : result
  if (!blob) throw new Error('HEIC 转换失败')
  return blob
}

async function readExifOrientation(file: File): Promise<number> {
  try {
    const exifr = (await import('exifr')).default
    const value = (await exifr.orientation(file)) as number | undefined
    return typeof value === 'number' && value >= 1 && value <= 8 ? value : 1
  } catch {
    return 1
  }
}

async function loadSource(blob: Blob): Promise<LoadedSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      }
    } catch {
      /* 退回 <img> 解码 */
    }
  }
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: false })
  if (!ctx) throw new Error('当前浏览器不支持 Canvas 2D')
  return ctx
}

/**
 * 解码上传文件：HEIC/HEIF 先转 JPG，按 EXIF 方向摆正（浏览器解码时已应用方向信息），
 * 限制工作副本尺寸，并把透明像素压平到白底，便于后续裁剪与抠图。
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  let blob: Blob = file
  let convertedFromHeic = false
  if (isHeicFile(file) || (await looksLikeHeic(file))) {
    blob = await convertHeic(file)
    convertedFromHeic = true
  }

  const exifOrientation = await readExifOrientation(file)
  const loaded = await loadSource(blob)
  try {
    if (!loaded.width || !loaded.height) throw new Error('无法解析图片尺寸')
    const longEdge = Math.max(loaded.width, loaded.height)
    const scale = Math.min(1, MAX_WORK_EDGE / longEdge)
    const width = Math.max(1, Math.round(loaded.width * scale))
    const height = Math.max(1, Math.round(loaded.height * scale))
    const canvas = createCanvas(width, height)
    const ctx = context2d(canvas)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(loaded.source, 0, 0, width, height)
    return {
      canvas,
      width,
      height,
      fileName: file.name,
      originalType: file.type || 'unknown',
      originalBytes: file.size,
      exifOrientation,
      convertedFromHeic,
    }
  } finally {
    loaded.close()
  }
}

/** 以 90° 为单位旋转画布（返回新画布，不修改原画布） */
export function rotateCanvas(source: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const normalized = ((Math.round(degrees / 90) * 90) % 360 + 360) % 360
  if (normalized === 0) return source
  const swap = normalized === 90 || normalized === 270
  const canvas = createCanvas(swap ? source.height : source.width, swap ? source.width : source.height)
  const ctx = context2d(canvas)
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((normalized * Math.PI) / 180)
  ctx.drawImage(source, -source.width / 2, -source.height / 2)
  return canvas
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/jpeg',
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片编码失败'))),
      type,
      quality,
    )
  })
}

export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const loaded = await loadSource(blob)
  try {
    const canvas = createCanvas(loaded.width, loaded.height)
    context2d(canvas).drawImage(loaded.source, 0, 0)
    return canvas
  } finally {
    loaded.close()
  }
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}
