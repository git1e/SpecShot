import { canvasToBlob } from './image'

export interface EncodedJpeg {
  blob: Blob
  bytes: number
  /** 实际使用的 JPEG 质量（0-1） */
  quality: number
  /** 是否追加了 COM 段以补足最小体积 */
  padded: boolean
  /** 目标区间是否达成（体积未超过上限，且补足后不低于下限） */
  inRange: boolean
}

const MIN_QUALITY = 0.24
const MAX_QUALITY = 0.96

async function readBytes(blob: Blob): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    return new Uint8Array(await blob.arrayBuffer())
  } catch {
    return null
  }
}

function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8
}

/** 在 SOI 之后插入 COM 注释段，把 JPEG 体积补到指定字节数（规格允许，不影响解码） */
export function padJpegBytes(
  bytes: Uint8Array<ArrayBuffer>,
  targetBytes: number,
): Uint8Array<ArrayBuffer> {
  const needed = targetBytes - bytes.length
  if (needed < 4 || !isJpeg(bytes)) return bytes
  const chunks: Uint8Array[] = []
  let remaining = needed
  while (remaining >= 4 && chunks.length < 24) {
    const payload = Math.min(65533, remaining - 4)
    const segment = new Uint8Array(4 + payload)
    segment[0] = 0xff
    segment[1] = 0xfe
    const length = payload + 2
    segment[2] = (length >> 8) & 0xff
    segment[3] = length & 0xff
    chunks.push(segment)
    remaining -= segment.length
  }
  if (!chunks.length) return bytes
  const total = bytes.length + chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  out.set(bytes.subarray(0, 2), 0)
  let offset = 2
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  out.set(bytes.subarray(2), offset)
  return out
}

export async function padJpegToBytes(blob: Blob, targetBytes: number): Promise<Blob> {
  const bytes = await readBytes(blob)
  if (!bytes) return blob
  const padded = padJpegBytes(bytes, targetBytes)
  if (padded === bytes) return blob
  return new Blob([padded], { type: 'image/jpeg' })
}

/** 写入 JFIF 密度（dpi），让打印店按 300dpi 等正确尺寸输出 */
export async function setJpegDpi(blob: Blob, dpi: number): Promise<Blob> {
  const bytes = await readBytes(blob)
  if (!bytes || !isJpeg(bytes)) return blob
  const density = Math.max(1, Math.min(65535, Math.round(dpi)))
  let offset = 2
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) break
    const marker = bytes[offset + 1]
    if (marker === 0xda || marker === 0xd9) break
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    if (length < 2) break
    const isJfif =
      marker === 0xe0 &&
      bytes[offset + 4] === 0x4a &&
      bytes[offset + 5] === 0x46 &&
      bytes[offset + 6] === 0x49 &&
      bytes[offset + 7] === 0x46 &&
      bytes[offset + 8] === 0x00
    if (isJfif) {
      const unit = offset + 11
      bytes[unit] = 1
      bytes[unit + 1] = (density >> 8) & 0xff
      bytes[unit + 2] = density & 0xff
      bytes[unit + 3] = (density >> 8) & 0xff
      bytes[unit + 4] = density & 0xff
      return new Blob([bytes], { type: 'image/jpeg' })
    }
    offset += 2 + length
  }
  const app0 = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
    (density >> 8) & 0xff, density & 0xff, (density >> 8) & 0xff, density & 0xff, 0x00, 0x00,
  ])
  const out = new Uint8Array(bytes.length + app0.length)
  out.set(bytes.subarray(0, 2), 0)
  out.set(app0, 2)
  out.set(bytes.subarray(2), 2 + app0.length)
  return new Blob([out], { type: 'image/jpeg' })
}

export async function readJpegDpi(blob: Blob): Promise<number | null> {
  const bytes = await readBytes(blob)
  if (!bytes || !isJpeg(bytes)) return null
  let offset = 2
  while (offset + 16 < bytes.length) {
    if (bytes[offset] !== 0xff) break
    const marker = bytes[offset + 1]
    if (marker === 0xda || marker === 0xd9) break
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    if (length < 2) break
    const isJfif =
      marker === 0xe0 &&
      bytes[offset + 4] === 0x4a &&
      bytes[offset + 5] === 0x46 &&
      bytes[offset + 6] === 0x49 &&
      bytes[offset + 7] === 0x46 &&
      bytes[offset + 8] === 0x00
    if (isJfif) {
      const unit = bytes[offset + 11]
      if (unit !== 1) return null
      return (bytes[offset + 12] << 8) | bytes[offset + 13]
    }
    offset += 2 + length
  }
  return null
}

/**
 * 在 [minKB, maxKB] 区间内编码 JPEG：
 * 二分查找满足体积上限的最高质量；若仍低于下限，用 COM 段补足。
 */
export async function encodeJpegWithinRange(
  canvas: HTMLCanvasElement,
  minKB: number,
  maxKB: number,
  dpi = 300,
): Promise<EncodedJpeg> {
  const minBytes = Math.max(0, Math.round(minKB * 1024))
  const maxBytes = Math.max(minBytes + 1024, Math.round(maxKB * 1024))

  const highest = await canvasToBlob(canvas, 'image/jpeg', MAX_QUALITY)
  let chosen = { blob: highest, quality: MAX_QUALITY }

  if (highest.size > maxBytes) {
    let low = MIN_QUALITY
    let high = MAX_QUALITY
    let best: { blob: Blob; quality: number } | null = null
    for (let i = 0; i < 7; i += 1) {
      const mid = (low + high) / 2
      const blob = await canvasToBlob(canvas, 'image/jpeg', mid)
      if (blob.size <= maxBytes) {
        best = { blob, quality: mid }
        low = mid
      } else {
        high = mid
      }
    }
    if (!best) {
      const fallback = await canvasToBlob(canvas, 'image/jpeg', MIN_QUALITY)
      best = { blob: fallback, quality: MIN_QUALITY }
    }
    chosen = best
  }

  let blob = await setJpegDpi(chosen.blob, dpi)
  let padded = false
  if (blob.size < minBytes) {
    const headroom = Math.max(minBytes, Math.round(minBytes + (maxBytes - minBytes) * 0.15))
    const target = Math.min(maxBytes, headroom)
    const paddedBlob = await padJpegToBytes(blob, target)
    padded = paddedBlob.size > blob.size
    blob = paddedBlob
  }

  return {
    blob,
    bytes: blob.size,
    quality: Math.round(chosen.quality * 100) / 100,
    padded,
    inRange: blob.size >= minBytes && blob.size <= maxBytes,
  }
}
