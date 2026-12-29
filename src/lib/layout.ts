import { context2d, createCanvas } from './image'
import type { PhotoSpec } from './types'

export interface PaperPreset {
  id: string
  name: string
  widthPx: number
  heightPx: number
  dpi: number
}

export const PAPERS: PaperPreset[] = [
  { id: 'photo5', name: '5 寸相纸 3.5×5"', widthPx: 1050, heightPx: 1500, dpi: 300 },
  { id: 'photo6', name: '6 寸相纸 4×6"', widthPx: 1200, heightPx: 1800, dpi: 300 },
  { id: 'a4', name: 'A4 210×297mm', widthPx: 2480, heightPx: 3508, dpi: 300 },
]

export interface PrintSheet {
  canvas: HTMLCanvasElement
  cols: number
  rows: number
  count: number
}

interface PrintOptions {
  marginPx?: number
  gapPx?: number
  cutMarks?: boolean
  caption?: string
}

/** 把证件照拼版到相纸上，带裁切标记，方便直接送印 */
export function renderPrintSheet(
  photo: HTMLCanvasElement,
  spec: PhotoSpec,
  paper: PaperPreset,
  options: PrintOptions = {},
): PrintSheet {
  const margin = options.marginPx ?? Math.round(paper.widthPx * 0.035)
  const gap = options.gapPx ?? Math.round(paper.widthPx * 0.012)
  const photoW = photo.width
  const photoH = photo.height

  const usableW = paper.widthPx - margin * 2
  const usableH = paper.heightPx - margin * 2
  const cols = Math.max(1, Math.floor((usableW + gap) / (photoW + gap)))
  const rows = Math.max(1, Math.floor((usableH + gap) / (photoH + gap)))
  const count = cols * rows

  const canvas = createCanvas(paper.widthPx, paper.heightPx)
  const ctx = context2d(canvas)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'

  const gridW = cols * photoW + (cols - 1) * gap
  const gridH = rows * photoH + (rows - 1) * gap
  const originX = Math.round((canvas.width - gridW) / 2)
  const originY = Math.round((canvas.height - gridH) / 2)

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = originX + col * (photoW + gap)
      const y = originY + row * (photoH + gap)
      ctx.drawImage(photo, x, y, photoW, photoH)
      if (options.cutMarks !== false) {
        const tick = Math.round(paper.widthPx * 0.012)
        ctx.strokeStyle = '#b6bcc6'
        ctx.lineWidth = Math.max(1, Math.round(paper.widthPx * 0.0007))
        ctx.beginPath()
        const corners: Array<[number, number, number, number]> = [
          [x, y, 1, 1],
          [x + photoW, y, -1, 1],
          [x, y + photoH, 1, -1],
          [x + photoW, y + photoH, -1, -1],
        ]
        for (const [cx, cy, dx, dy] of corners) {
          ctx.moveTo(cx + dx * tick, cy)
          ctx.lineTo(cx, cy)
          ctx.lineTo(cx, cy + dy * tick)
        }
        ctx.stroke()
      }
    }
  }

  const fontPx = Math.round(paper.widthPx * 0.026)
  ctx.fillStyle = '#9aa1ac'
  ctx.font = `${fontPx}px -apple-system, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText(
    options.caption ?? `${spec.name} ${photoW}×${photoH} · 共 ${count} 张 · ${paper.dpi}dpi`,
    canvas.width / 2,
    canvas.height - Math.round(paper.heightPx * 0.012),
  )

  return { canvas, cols, rows, count }
}
