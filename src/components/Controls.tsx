import type { AdjustState, BackgroundKey } from '../lib/types'
import { BACKGROUND_PRESETS } from '../lib/background'
import { MODEL_LABEL } from '../lib/matting'
import type { MattingModel } from '../lib/matting'
import { Section } from './Section'
import { IconReset, IconRotateLeft, IconRotateRight } from './icons'

const percent = (value: number | null | undefined) => (value == null ? '—' : `${(value * 100).toFixed(1)}%`)

export function BackgroundSection({
  allowed,
  value,
  custom,
  transparent,
  mattingReady,
  onChange,
  onCustom,
  onTransparent,
}: {
  allowed: BackgroundKey[]
  value: BackgroundKey
  custom: string
  transparent: boolean
  mattingReady: boolean
  onChange: (key: BackgroundKey) => void
  onCustom: (hex: string) => void
  onTransparent: (value: boolean) => void
}) {
  const presets = BACKGROUND_PRESETS.filter((preset) => allowed.includes(preset.key))
  return (
    <Section title="背景" hint="规格允许的背景色会自动过滤，也可自定义 RGB">
      <div className="grid grid-cols-4 gap-2">
        {presets.map((preset) => {
          const active = value === preset.key && !transparent
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => {
                onTransparent(false)
                onChange(preset.key)
              }}
              className={`group flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 transition ${
                active ? 'border-indigo-500 ring-1 ring-indigo-500/20' : 'border-slate-200 hover:border-slate-300'
              }`}
              title={preset.note}
            >
              <span
                className="h-7 w-7 rounded-full ring-1 ring-slate-900/10"
                style={{ backgroundColor: preset.hex }}
              />
              <span className="text-[11px] font-medium text-slate-600">{preset.label}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <label
          className={`flex flex-1 items-center gap-2 rounded-xl border px-2.5 py-1.5 transition ${
            value === 'custom' ? 'border-indigo-500' : 'border-slate-200'
          }`}
        >
          <input
            type="color"
            value={custom}
            onChange={(event) => {
              onCustom(event.target.value)
              onTransparent(false)
              onChange('custom')
            }}
            className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            aria-label="自定义背景色"
          />
          <span className="text-[11px] text-slate-500">自定义</span>
          <span className="ml-auto font-mono text-[11px] uppercase text-slate-600">{custom}</span>
        </label>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={transparent}
            disabled={!mattingReady}
            onChange={(event) => onTransparent(event.target.checked)}
            className="h-3.5 w-3.5 accent-indigo-600 disabled:opacity-40"
          />
          透明
        </label>
      </div>
    </Section>
  )
}

export function SizeSection({
  minKB,
  maxKB,
  specMin,
  specMax,
  bytes,
  quality,
  padded,
  busy,
  onChange,
  onReset,
}: {
  minKB: number
  maxKB: number
  specMin: number
  specMax: number
  bytes: number | null
  quality: number | null
  padded: boolean
  busy: boolean
  onChange: (min: number, max: number) => void
  onReset: () => void
}) {
  const sizeKB = bytes ? bytes / 1024 : null
  const span = Math.max(maxKB * 2.2, (sizeKB ?? 0) * 1.25, 50)
  const left = Math.min(100, (minKB / span) * 100)
  const width = Math.max(0.8, Math.min(100 - left, ((maxKB - minKB) / span) * 100))
  const marker = sizeKB == null ? null : Math.min(100, (sizeKB / span) * 100)
  const inRange = sizeKB != null && sizeKB >= minKB && sizeKB <= maxKB

  return (
    <Section
      title="压缩到指定 KB"
      hint="自动二分查找质量，必要时补足体积，确保落在报名系统要求区间"
      action={
        <button type="button" onClick={onReset} className="btn-ghost btn-sm">
          <IconReset className="h-3.5 w-3.5" />
          规格默认
        </button>
      }
    >
      <div className="flex items-center gap-2">
        <label className="flex-1">
          <span className="field-label">最小 KB</span>
          <input
            type="number"
            min={0}
            max={maxKB}
            value={minKB}
            onChange={(event) => onChange(Math.max(0, Math.min(maxKB, Number(event.target.value))), maxKB)}
            className="input mt-1 px-2 py-1.5 text-center text-sm"
          />
        </label>
        <span className="mt-4 text-slate-300">—</span>
        <label className="flex-1">
          <span className="field-label">最大 KB</span>
          <input
            type="number"
            min={1}
            value={maxKB}
            onChange={(event) => onChange(minKB, Math.max(minKB + 1, Number(event.target.value)))}
            className="input mt-1 px-2 py-1.5 text-center text-sm"
          />
        </label>
      </div>

      <div className="mt-3">
        <div className="relative h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="absolute inset-y-0 rounded-full bg-emerald-400/60"
            style={{ left: `${left}%`, width: `${width}%` }}
          />
          {marker != null && (
            <div
              className={`absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full ${
                inRange ? 'bg-emerald-600' : 'bg-rose-500'
              }`}
              style={{ left: `calc(${marker}% - 2px)` }}
            />
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            {sizeKB == null ? '计算中…' : `当前 ${sizeKB.toFixed(1)} KB`}
            {quality != null && ` · 质量 ${Math.round(quality * 100)}%`}
            {padded && ' · 已补足'}
          </span>
          <span className={inRange || sizeKB == null ? 'text-slate-400' : 'text-rose-500'}>
            {busy ? '重新计算…' : `目标 ${minKB}–${maxKB} KB`}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <span className="chip bg-slate-100 text-slate-500">
          规格默认 {specMin}–{specMax}KB
        </span>
        {[
          [0, 30],
          [10, 50],
          [20, 100],
          [30, 200],
        ].map(([min, max]) => (
          <button
            key={`${min}-${max}`}
            type="button"
            onClick={() => onChange(min, max)}
            className="chip border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
          >
            ≤{max}KB
          </button>
        ))}
      </div>
    </Section>
  )
}

interface FaceSectionProps {
  faceStatus: 'idle' | 'working' | 'ok' | 'none' | 'error'
  faceMessage?: string
  confidence: number | null
  mattingEnabled: boolean
  mattingStatus: 'idle' | 'working' | 'done' | 'error'
  mattingPercent: number
  mattingStage: string
  mattingMessage?: string
  mattingModel: MattingModel
  onToggleMatting: (value: boolean) => void
  onModelChange: (model: MattingModel) => void
  onRetryMatting: () => void
  onRetryFace: () => void
}

export function FaceSection({
  faceStatus,
  faceMessage,
  confidence,
  mattingEnabled,
  mattingStatus,
  mattingPercent,
  mattingStage,
  mattingMessage,
  mattingModel,
  onToggleMatting,
  onModelChange,
  onRetryMatting,
  onRetryFace,
}: FaceSectionProps) {
  const faceText =
    faceStatus === 'working'
      ? '检测中…'
      : faceStatus === 'ok'
        ? `已定位人脸 · 置信度 ${Math.round((confidence ?? 0) * 100)}%`
        : faceStatus === 'none'
          ? '未检测到人脸，将按画面居中裁剪'
          : faceStatus === 'error'
            ? faceMessage || '人脸检测不可用'
            : '等待上传'

  return (
    <Section title="智能处理" hint="本地运行 MediaPipe 人脸检测与抠图模型，首次使用需下载模型">
      <div className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-700">人脸检测与居中</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{faceText}</p>
        </div>
        <button type="button" onClick={onRetryFace} className="btn-secondary btn-sm shrink-0">
          重新检测
        </button>
      </div>

      <div className="mt-3">
        <label className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-700">背景移除（自动抠图）</span>
          <button
            type="button"
            role="switch"
            aria-checked={mattingEnabled}
            onClick={() => onToggleMatting(!mattingEnabled)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              mattingEnabled ? 'bg-indigo-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${
                mattingEnabled ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
        </label>

        {mattingEnabled && (
          <>
            <div className="mt-2 flex gap-1.5">
              {(['fast', 'quality'] as MattingModel[]).map((model) => (
                <button
                  key={model}
                  type="button"
                  onClick={() => onModelChange(model)}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] transition ${
                    mattingModel === model
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {MODEL_LABEL[model]}
                </button>
              ))}
            </div>

            {mattingStatus === 'working' && (
              <div className="mt-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{mattingStage}</span>
                  <span>{mattingPercent}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all"
                    style={{ width: `${Math.max(4, mattingPercent)}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  模型首次下载会缓存在本地，之后可离线复用
                </p>
              </div>
            )}

            {mattingStatus === 'error' && (
              <div className="mt-2.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] leading-relaxed text-rose-600">
                {mattingMessage || '抠图失败'}
                <button type="button" onClick={onRetryMatting} className="ml-1 underline">
                  重试
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Section>
  )
}

export function AdjustSection({
  adjust,
  headRatio,
  eyeLine,
  rotation,
  guides,
  onChange,
  onReset,
  onRotate,
  onGuides,
}: {
  adjust: AdjustState
  headRatio: number | null
  eyeLine: number | null
  rotation: number
  guides: boolean
  onChange: (next: AdjustState) => void
  onReset: () => void
  onRotate: (delta: number) => void
  onGuides: (value: boolean) => void
}) {
  return (
    <Section
      title="构图微调"
      hint="直接拖动预览也可调整位置；滚轮或双指缩放"
      action={
        <button type="button" onClick={onReset} className="btn-ghost btn-sm">
          <IconReset className="h-3.5 w-3.5" />
          复位
        </button>
      }
    >
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-slate-500">缩放</span>
        <input
          type="range"
          min={0.85}
          max={3}
          step={0.01}
          value={adjust.zoom}
          onChange={(event) => onChange({ ...adjust, zoom: Number(event.target.value) })}
          className="flex-1"
        />
        <span className="w-10 text-right text-[11px] tabular-nums text-slate-500">
          {Math.round(adjust.zoom * 100)}%
        </span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-slate-400">头高占比</p>
          <p className="mt-0.5 font-medium text-slate-700">{percent(headRatio)}</p>
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-slate-400">眼睛位置</p>
          <p className="mt-0.5 font-medium text-slate-700">{percent(eyeLine)}</p>
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-slate-400">旋转</p>
          <p className="mt-0.5 font-medium text-slate-700">{rotation}°</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button type="button" onClick={() => onRotate(-90)} className="btn-secondary btn-sm" title="向左旋转 90°">
            <IconRotateLeft className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => onRotate(90)} className="btn-secondary btn-sm" title="向右旋转 90°">
            <IconRotateRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <label className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <input
            type="checkbox"
            checked={guides}
            onChange={(event) => onGuides(event.target.checked)}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
          显示参考线
        </label>
      </div>
    </Section>
  )
}
