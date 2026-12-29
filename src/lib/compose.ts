import { context2d, createCanvas } from './image'
import type { CropRect, PhotoSpec } from './types'

export interface ComposeOptions {
  source: CanvasImageSource
  rect: CropRect
  spec: PhotoSpec
  /** null 表示透明背景（仅 PNG 导出可用） */
  background: string | null
}

export function renderComposed({ source, rect, spec, background }: ComposeOptions): HTMLCanvasElement {
  const canvas = createCanvas(spec.widthPx, spec.heightPx)
  const ctx = context2d(canvas)
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    source,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  return canvas
}

export interface BackgroundProbe {
  /** 采样到的平均背景色，形如 #rrggbb */
  sampled: string
  /** 四角采样的最大通道差，用于判断背景是否纯净 */
  maxDelta: number
}

export async function probeBackground(blob: Blob): Promise<BackgroundProbe | null> {
  try {
    const bitmap = await createImageBitmap(blob)
    const canvas = createCanvas(bitmap.width, bitmap.height)
    const ctx = context2d(canvas)
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const size = Math.max(2, Math.round(Math.min(canvas.width, canvas.height) * 0.06))
    const topY = Math.max(1, Math.round(canvas.height * 0.01))
    // 只采样上方左右两个角：证件照下方通常会被肩部占据，不能代表背景
    const corners: Array<[number, number]> = [
      [1, topY],
      [canvas.width - size - 1, topY],
    ]
    let r = 0
    let g = 0
    let b = 0
    let count = 0
    for (const [x, y] of corners) {
      const data = ctx.getImageData(x, y, size, size).data
      for (let i = 0; i < data.length; i += 4) {
        r += data[i]
        g += data[i + 1]
        b += data[i + 2]
        count += 1
      }
    }
    if (!count) return null
    r = Math.round(r / count)
    g = Math.round(g / count)
    b = Math.round(b / count)
    let maxDelta = 0
    for (const [x, y] of corners) {
      const data = ctx.getImageData(x, y, size, size).data
      for (let i = 0; i < data.length; i += 4) {
        maxDelta = Math.max(maxDelta, Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b))
      }
    }
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
    return { sampled: hex, maxDelta }
  } catch {
    return null
  }
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const num = Number.parseInt(full, 16)
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 }
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
}

export function colorDistance(a: string, b: string): number {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return Math.max(Math.abs(ca.r - cb.r), Math.abs(ca.g - cb.g), Math.abs(ca.b - cb.b))
}
