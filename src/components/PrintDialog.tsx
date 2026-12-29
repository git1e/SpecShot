import { useEffect, useMemo, useRef, useState } from 'react'
import { PAPERS, renderPrintSheet } from '../lib/layout'
import { canvasToBlob, downloadBlob } from '../lib/image'
import type { PhotoSpec } from '../lib/types'
import { IconClose, IconDownload, IconPrinter } from './icons'

interface PrintDialogProps {
  open: boolean
  spec: PhotoSpec
  photo: HTMLCanvasElement | null
  onClose: () => void
}

export function PrintDialog({ open, spec, photo, onClose }: PrintDialogProps) {
  const [paperId, setPaperId] = useState(PAPERS[0].id)
  const [downloading, setDownloading] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paper = PAPERS.find((item) => item.id === paperId) ?? PAPERS[0]

  const sheet = useMemo(() => {
    if (!open || !photo) return null
    return renderPrintSheet(photo, spec, paper, { caption: undefined })
  }, [open, photo, spec, paper])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !sheet) return
    canvas.width = sheet.canvas.width
    canvas.height = sheet.canvas.height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(sheet.canvas, 0, 0)
    }
  }, [sheet])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const download = async () => {
    if (!sheet) return
    setDownloading(true)
    try {
      const blob = await canvasToBlob(sheet.canvas, 'image/jpeg', 0.94)
      downloadBlob(blob, `排版_${paper.name.split(' ')[0]}_${spec.name}_x${sheet.count}.jpg`)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-sm sm:p-6">
      <div
        className="absolute inset-0"
        onClick={onClose}
        role="presentation"
      />
      <div className="card relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <IconPrinter className="h-4 w-4 text-indigo-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">排版打印</h2>
              <p className="text-[11px] text-slate-500">按实际尺寸打印，打印时选择「100% / 不缩放」</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm" aria-label="关闭">
            <IconClose className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-wrap gap-1.5 px-4 pt-3">
          {PAPERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPaperId(item.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                item.id === paperId ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {sheet ? (
            <canvas
              ref={canvasRef}
              className="h-auto max-h-[52vh] w-auto max-w-full rounded shadow-sm ring-1 ring-slate-900/10"
            />
          ) : (
            <p className="text-xs text-slate-500">暂无可用照片</p>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <p className="text-[11px] text-slate-500">
            {sheet ? `${paper.widthPx}×${paper.heightPx}px · 每张 ${sheet.count} 张证件照 · ${paper.dpi}dpi` : '—'}
          </p>
          <button type="button" onClick={download} disabled={!sheet || downloading} className="btn-primary btn-sm">
            <IconDownload className="h-3.5 w-3.5" />
            {downloading ? '生成中…' : '下载排版图'}
          </button>
        </footer>
      </div>
    </div>
  )
}
