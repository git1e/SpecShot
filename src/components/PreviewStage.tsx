import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'
import type { AdjustState, PhotoSpec } from '../lib/types'

interface PreviewStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>
  spec: PhotoSpec
  adjust: AdjustState
  guides: boolean
  checker?: boolean
  onAdjust: (next: AdjustState) => void
  children?: ReactNode
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function PreviewStage({
  canvasRef,
  spec,
  adjust,
  guides,
  checker,
  onAdjust,
  children,
}: PreviewStageProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef({ adjust, onAdjust })

  useEffect(() => {
    stateRef.current = { adjust, onAdjust }
  }, [adjust, onAdjust])

  const dragRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null)

  useEffect(() => {
    const element = wrapRef.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { adjust: current, onAdjust: apply } = stateRef.current
      const factor = Math.exp(-event.deltaY * 0.0015)
      apply({ ...current, zoom: clamp(current.zoom * factor, 0.85, 3) })
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [])

  const applyDrag = (dx: number, dy: number, box: DOMRect) => {
    const start = dragRef.current
    if (!start || !box.width || !box.height) return
    const { adjust: current, onAdjust: apply } = stateRef.current
    apply({
      ...current,
      offsetX: clamp(start.offsetX - (dx / box.width) * 100, -120, 120),
      offsetY: clamp(start.offsetY - (dy / box.height) * 100, -120, 120),
    })
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 1) {
      dragRef.current = {
        x: event.clientX,
        y: event.clientY,
        offsetX: stateRef.current.adjust.offsetX,
        offsetY: stateRef.current.adjust.offsetY,
      }
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinchRef.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: stateRef.current.adjust.zoom,
      }
      dragRef.current = null
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const box = event.currentTarget.getBoundingClientRect()

    if (pointers.current.size >= 2 && pinchRef.current) {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinchRef.current.distance > 0) {
        const ratio = distance / pinchRef.current.distance
        const { adjust: current, onAdjust: apply } = stateRef.current
        apply({ ...current, zoom: clamp(pinchRef.current.zoom * ratio, 0.85, 3) })
      }
      return
    }

    const start = dragRef.current
    if (!start) return
    applyDrag(event.clientX - start.x, event.clientY - start.y, box)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinchRef.current = null
    if (pointers.current.size === 0) dragRef.current = null
  }

  const eyeMin = spec.face.eyeLine.min * 100
  const eyeMax = spec.face.eyeLine.max * 100
  const eyeTarget = spec.face.eyeLine.target * 100

  return (
    <div className="flex justify-center">
      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative inline-block touch-none select-none overflow-hidden rounded-lg shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/10"
        style={
          checker
            ? {
                backgroundImage:
                  'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                backgroundColor: '#f8fafc',
              }
            : undefined
        }
      >
        <canvas
          ref={canvasRef}
          className="block h-auto max-h-[46vh] w-auto max-w-full cursor-grab active:cursor-grabbing sm:max-h-[58vh]"
        />

        {guides && (
          <div className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-x-0 border-y border-dashed border-indigo-500/50 bg-indigo-500/10"
              style={{ top: `${eyeMin}%`, height: `${eyeMax - eyeMin}%` }}
            />
            <div
              className="absolute inset-x-0 border-t border-indigo-600/70"
              style={{ top: `${eyeTarget}%` }}
            />
            <div className="absolute inset-y-0 left-1/2 w-px bg-slate-900/25" />
            <div className="absolute inset-[6%] rounded-sm border border-dashed border-slate-900/20" />
          </div>
        )}

        {children}
      </div>
    </div>
  )
}
