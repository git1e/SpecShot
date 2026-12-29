import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdjustSection, BackgroundSection, FaceSection, SizeSection } from './components/Controls'
import { PreviewStage } from './components/PreviewStage'
import { PrintDialog } from './components/PrintDialog'
import { Section } from './components/Section'
import { SpecSelector } from './components/SpecSelector'
import { Uploader } from './components/Uploader'
import { ValidationList } from './components/ValidationList'
import { IconDownload, IconPrinter, IconUpload } from './components/icons'
import { backgroundLabel, presetHex } from './lib/background'
import { encodeJpegWithinRange } from './lib/compress'
import { renderComposed } from './lib/compose'
import { DEFAULT_ADJUST, computeCrop } from './lib/crop'
import { detectFace, resetFaceCache } from './lib/face'
import { canvasToBlob, downloadBlob, formatBytes, prepareImage, rotateCanvas } from './lib/image'
import { clearMattingCache, removeBackground } from './lib/matting'
import type { MattingModel } from './lib/matting'
import { buildCustomSpec, findSpec, loadSpecLibrary } from './lib/specs'
import type {
  AdjustState,
  BackgroundKey,
  FaceMetrics,
  PreparedImage,
  PhotoSpec,
  SpecLibrary,
} from './lib/types'
import type { ValidationCheck } from './lib/validate'
import { validateExport } from './lib/validate'

interface FaceState {
  status: 'idle' | 'working' | 'ok' | 'none' | 'error'
  face: FaceMetrics | null
  message?: string
}

interface MattingState {
  status: 'idle' | 'working' | 'done' | 'error'
  canvas?: HTMLCanvasElement
  percent: number
  stage: string
  message?: string
}

interface EncodedState {
  blob: Blob
  bytes: number
  quality: number
  padded: boolean
  canvas: HTMLCanvasElement
}

const STEP_STYLE: Record<string, string> = {
  idle: 'bg-slate-200',
  active: 'bg-indigo-500 animate-pulse',
  done: 'bg-emerald-500',
  warn: 'bg-amber-400',
}

export default function App() {
  const [library, setLibrary] = useState<SpecLibrary | null>(null)
  const [libraryError, setLibraryError] = useState<string | null>(null)
  const [specId, setSpecId] = useState('cn-1inch')
  const [useCustom, setUseCustom] = useState(false)
  const [customSize, setCustomSize] = useState({ width: 413, height: 531 })

  const [image, setImage] = useState<PreparedImage | null>(null)
  const [loadingImage, setLoadingImage] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [rotation, setRotation] = useState(0)

  const [faceState, setFaceState] = useState<FaceState>({ status: 'idle', face: null })
  const [faceTick, setFaceTick] = useState(0)
  // 智能处理默认关闭：避免首次上传就串行下载约 15MB 抠图模型，用户需要换底时再手动开启
  const [mattingEnabled, setMattingEnabled] = useState(false)
  const [mattingModel, setMattingModel] = useState<MattingModel>('fast')
  const [matting, setMatting] = useState<MattingState>({ status: 'idle', percent: 0, stage: '' })
  const [mattingTick, setMattingTick] = useState(0)

  const [backgroundKey, setBackgroundKey] = useState<BackgroundKey>('white')
  const [customBg, setCustomBg] = useState('#438edb')
  const [transparent, setTransparent] = useState(false)
  const [adjust, setAdjust] = useState<AdjustState>(DEFAULT_ADJUST)
  const [guides, setGuides] = useState(true)

  const [minKB, setMinKB] = useState(15)
  const [maxKB, setMaxKB] = useState(100)

  const [encoded, setEncoded] = useState<EncodedState | null>(null)
  const [encoding, setEncoding] = useState(false)
  const [checks, setChecks] = useState<ValidationCheck[]>([])
  const [printOpen, setPrintOpen] = useState(false)

  const previewRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let cancelled = false
    loadSpecLibrary()
      .then((lib) => {
        if (cancelled) return
        setLibrary(lib)
        setSpecId(lib.defaultSpecId || lib.specs[0].id)
      })
      .catch((error: unknown) => {
        if (!cancelled) setLibraryError(error instanceof Error ? error.message : '规格库加载失败')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const spec: PhotoSpec | null = useMemo(() => {
    if (!library) return null
    if (useCustom) {
      const base = findSpec(library, specId) ?? library.specs[0]
      return buildCustomSpec(customSize.width, customSize.height, base ?? undefined)
    }
    return findSpec(library, specId) ?? library.specs[0] ?? null
  }, [library, specId, useCustom, customSize])

  useEffect(() => {
    if (!spec) return
    setMinKB(spec.file.minKB)
    setMaxKB(spec.file.maxKB)
    setAdjust(DEFAULT_ADJUST)
  }, [spec])

  useEffect(() => {
    if (!spec) return
    if (backgroundKey !== 'custom' && !spec.background.allowed.includes(backgroundKey)) {
      setBackgroundKey(spec.background.default)
      setTransparent(false)
    }
  }, [spec, backgroundKey])

  const work = useMemo(() => {
    if (!image) return null
    return rotation === 0 ? image.canvas : rotateCanvas(image.canvas, rotation)
  }, [image, rotation])

  const face = faceState.status === 'ok' ? faceState.face : null
  const matte = matting.status === 'done' ? (matting.canvas ?? null) : null
  const source = matte ?? work
  const bgHex = transparent ? null : presetHex(backgroundKey, customBg)

  const plan = useMemo(() => {
    if (!work || !spec) return null
    return computeCrop({ imgWidth: work.width, imgHeight: work.height, spec, face, adjust })
  }, [work, spec, face, adjust])

  useEffect(() => {
    if (!work) {
      setFaceState({ status: 'idle', face: null })
      return
    }
    let cancelled = false
    setFaceState((prev) => ({ status: 'working', face: prev.face }))
    detectFace(work)
      .then((result) => {
        if (cancelled) return
        setFaceState(
          result
            ? { status: 'ok', face: result }
            : { status: 'none', face: null, message: '未检测到人脸，可手动拖动构图' },
        )
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setFaceState({
          status: 'error',
          face: null,
          message: error instanceof Error ? error.message : '人脸检测不可用',
        })
      })
    return () => {
      cancelled = true
    }
  }, [work, faceTick])

  useEffect(() => {
    if (!work || !mattingEnabled) {
      setMatting({ status: 'idle', percent: 0, stage: '' })
      return
    }
    let cancelled = false
    setMatting({ status: 'working', percent: 0, stage: '加载抠图模型' })
    removeBackground(work, mattingModel, (percent, stage) => {
      if (cancelled) return
      setMatting((prev) =>
        prev.status === 'working' ? { ...prev, percent, stage } : prev,
      )
    })
      .then((canvas) => {
        if (cancelled) return
        setMatting({ status: 'done', canvas, percent: 100, stage: '抠图完成' })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setMatting({
          status: 'error',
          percent: 0,
          stage: '',
          message:
            error instanceof Error
              ? `抠图失败：${error.message}（可切换「快速模型」或关闭背景移除）`
              : '抠图失败',
        })
      })
    return () => {
      cancelled = true
    }
  }, [work, mattingEnabled, mattingModel, mattingTick])

  useEffect(() => {
    const canvas = previewRef.current
    if (!canvas || !spec) return
    if (!source || !plan) {
      canvas.width = spec.widthPx
      canvas.height = spec.heightPx
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
      return
    }
    const output = renderComposed({ source, rect: plan.rect, spec, background: bgHex })
    canvas.width = output.width
    canvas.height = output.height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(output, 0, 0)
    }
  }, [source, plan, spec, bgHex])

  const mattingBusy = mattingEnabled && (matting.status === 'working' || matting.status === 'idle')

  useEffect(() => {
    if (!source || !plan || !spec) {
      setEncoded(null)
      setChecks([])
      return
    }
    if (mattingBusy) {
      // 抠图进行中：不要用未抠图的中间结果生成校验结论
      setEncoding(true)
      return
    }
    let cancelled = false
    setEncoding(true)
    const timer = window.setTimeout(async () => {
      try {
        const composed = renderComposed({
          source,
          rect: plan.rect,
          spec,
          background: bgHex ?? '#ffffff',
        })
        const result = await encodeJpegWithinRange(composed, minKB, maxKB, spec.dpi)
        if (cancelled) return
        setEncoded({ ...result, canvas: composed })
        const report = await validateExport({
          spec,
          canvas: composed,
          blob: result.blob,
          background: bgHex,
          headRatio: plan.headRatio,
          eyeLine: plan.eyeLine,
          centerOffset: plan.centerOffset,
          padded: result.padded,
          quality: result.quality,
          minKB,
          maxKB,
        })
        if (!cancelled) setChecks(report)
      } catch (error: unknown) {
        if (cancelled) return
        setEncoded(null)
        setChecks([
          {
            id: 'encode',
            label: '导出编码',
            status: 'fail',
            detail: error instanceof Error ? error.message : '编码失败',
          },
        ])
      } finally {
        if (!cancelled) setEncoding(false)
      }
    }, 280)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [source, plan, spec, bgHex, minKB, maxKB, mattingBusy])

  const handleFile = useCallback(async (file: File) => {
    setLoadingImage(true)
    setLoadError(null)
    try {
      const prepared = await prepareImage(file)
      setImage(prepared)
      setRotation(0)
      setAdjust(DEFAULT_ADJUST)
      setMatting({ status: 'idle', percent: 0, stage: '' })
      setEncoded(null)
      setChecks([])
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : '图片读取失败，请换一张试试')
    } finally {
      setLoadingImage(false)
    }
  }, [])

  const resetAll = () => {
    setImage(null)
    setLoadError(null)
    setMatting({ status: 'idle', percent: 0, stage: '' })
    setEncoded(null)
    setChecks([])
    setAdjust(DEFAULT_ADJUST)
    setRotation(0)
    setFaceState({ status: 'idle', face: null })
  }

  const fileBaseName = () => {
    if (!spec) return 'specshot'
    const bg = transparent
      ? 'transparent'
      : backgroundKey === 'custom'
        ? customBg.replace('#', '').toLowerCase()
        : backgroundKey
    return `${spec.name.replace(/[\\/:*?"<>|\s]+/g, '')}_${spec.widthPx}x${spec.heightPx}_${bg}`
  }

  const handleDownloadJpg = () => {
    if (!encoded) return
    downloadBlob(encoded.blob, `${fileBaseName()}.jpg`)
  }

  const handleDownloadPng = async () => {
    if (!source || !plan || !spec) return
    const composed = renderComposed({ source, rect: plan.rect, spec, background: transparent ? null : bgHex })
    const blob = await canvasToBlob(composed, 'image/png')
    downloadBlob(blob, `${fileBaseName()}.png`)
  }

  const retryMatting = () => {
    if (work) clearMattingCache(work, mattingModel)
    setMattingTick((value) => value + 1)
  }

  const retryFace = () => {
    if (work) resetFaceCache(work)
    setFaceTick((value) => value + 1)
  }

  const steps = [
    { label: '读取', state: image ? 'done' : 'idle' },
    {
      label: '人脸',
      state:
        faceState.status === 'ok'
          ? 'done'
          : faceState.status === 'working'
            ? 'active'
            : faceState.status === 'none' || faceState.status === 'error'
              ? 'warn'
              : 'idle',
    },
    {
      label: '抠图',
      state: !mattingEnabled
        ? 'idle'
        : matting.status === 'done'
          ? 'done'
          : matting.status === 'working'
            ? 'active'
            : matting.status === 'error'
              ? 'warn'
              : 'idle',
    },
    { label: '压缩', state: encoded ? 'done' : encoding ? 'active' : 'idle' },
  ]

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm">
              <IconUpload className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-slate-900">SpecShot</p>
              <p className="text-[10px] text-slate-500">纯前端证件照工具</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span className="chip hidden bg-emerald-50 text-emerald-700 sm:inline-flex">
              本地处理 · 不上传
            </span>
            {image && (
              <button type="button" onClick={resetAll} className="btn-secondary btn-sm">
                <IconUpload className="h-3.5 w-3.5" />
                重新上传
              </button>
            )}
          </div>
        </div>
      </header>

      {libraryError && (
        <div className="mx-auto mt-4 w-full max-w-3xl rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-600">
          {libraryError}
        </div>
      )}

      {!image ? (
        <main className="px-3 pb-14 pt-8 sm:px-5 sm:pt-12">
          <Uploader
            onFile={handleFile}
            busy={loadingImage}
            error={loadError}
            specCount={library?.specs.length ?? 0}
          />
          {!library && !libraryError && (
            <p className="mt-6 text-center text-xs text-slate-400">正在加载规格库…</p>
          )}
        </main>
      ) : (
        <main className="mx-auto w-full max-w-7xl px-3 pb-10 pt-4 sm:px-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
            <div className="space-y-4 lg:sticky lg:top-[64px] lg:max-h-[calc(100dvh-80px)] lg:overflow-y-auto lg:pr-0.5">
              <section className="card p-3 sm:p-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {steps.map((step) => (
                      <span
                        key={step.label}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500"
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${STEP_STYLE[step.state]}`} />
                        {step.label}
                      </span>
                    ))}
                  </div>
                  {spec && (
                    <span className="font-mono text-[10px] text-slate-400">
                      {spec.widthPx}×{spec.heightPx}px · {spec.dpi}dpi
                    </span>
                  )}
                </div>

                {spec ? (
                  <PreviewStage
                    canvasRef={previewRef}
                    spec={spec}
                    adjust={adjust}
                    guides={guides}
                    checker={transparent}
                    onAdjust={setAdjust}
                  >
                    {(faceState.status === 'working' || (mattingEnabled && matting.status === 'working')) && (
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-slate-900/55 px-2 py-1.5 text-[11px] text-white backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                        {faceState.status === 'working' ? '正在检测人脸…' : `${matting.stage} ${matting.percent}%`}
                      </div>
                    )}
                  </PreviewStage>
                ) : (
                  <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                    正在加载规格库…
                  </div>
                )}

                <p className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>拖动画面调整位置，滚轮 / 双指缩放</span>
                  <span className="tabular-nums">
                    {plan?.headRatio != null ? `头高 ${(plan.headRatio * 100).toFixed(1)}%` : '头高 —'}
                  </span>
                </p>
              </section>

              <ValidationList checks={checks} busy={encoding} />
            </div>

            <aside className="space-y-4">
              {library && spec && (
                <Section
                  title="证件照规格"
                  hint={`共 ${library.specs.length} 种预设 · 规格库 v${library.version}`}
                >
                  <SpecSelector
                    library={library}
                    specId={specId}
                    useCustom={useCustom}
                    customSize={customSize}
                    onSelect={setSpecId}
                    onUseCustom={setUseCustom}
                    onCustomSize={setCustomSize}
                  />
                </Section>
              )}

              <FaceSection
                faceStatus={faceState.status}
                faceMessage={faceState.message}
                confidence={face?.confidence ?? null}
                mattingEnabled={mattingEnabled}
                mattingStatus={matting.status}
                mattingPercent={matting.percent}
                mattingStage={matting.stage}
                mattingMessage={matting.message}
                mattingModel={mattingModel}
                onToggleMatting={setMattingEnabled}
                onModelChange={setMattingModel}
                onRetryMatting={retryMatting}
                onRetryFace={retryFace}
              />

              {spec && (
                <BackgroundSection
                  allowed={spec.background.allowed}
                  value={backgroundKey}
                  custom={customBg}
                  transparent={transparent}
                  mattingReady={matting.status === 'done'}
                  onChange={setBackgroundKey}
                  onCustom={setCustomBg}
                  onTransparent={setTransparent}
                />
              )}

              <AdjustSection
                adjust={adjust}
                headRatio={plan?.headRatio ?? null}
                eyeLine={plan?.eyeLine ?? null}
                rotation={rotation}
                guides={guides}
                onChange={setAdjust}
                onReset={() => setAdjust(DEFAULT_ADJUST)}
                onRotate={(delta) => setRotation((value) => (value + delta + 360) % 360)}
                onGuides={setGuides}
              />

              <SizeSection
                minKB={minKB}
                maxKB={maxKB}
                specMin={spec?.file.minKB ?? 0}
                specMax={spec?.file.maxKB ?? 0}
                bytes={encoded?.bytes ?? null}
                quality={encoded?.quality ?? null}
                padded={encoded?.padded ?? false}
                busy={encoding}
                onChange={(min, max) => {
                  setMinKB(min)
                  setMaxKB(max)
                }}
                onReset={() => {
                  if (!spec) return
                  setMinKB(spec.file.minKB)
                  setMaxKB(spec.file.maxKB)
                }}
              />

              <section className="card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="section-title">导出</h2>
                  <span className="text-[11px] text-slate-500">
                    {encoded ? formatBytes(encoded.bytes) : '计算中…'}
                    {transparent ? ' · 透明背景' : ` · ${backgroundLabel(backgroundKey, customBg)}`}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJpg}
                    disabled={!encoded || encoding}
                    className="btn-primary"
                  >
                    <IconDownload className="h-4 w-4" />
                    下载 JPG
                  </button>
                  <button type="button" onClick={handleDownloadPng} className="btn-secondary">
                    <IconDownload className="h-4 w-4" />
                    下载 PNG
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintOpen(true)}
                  disabled={!encoded}
                  className="btn-secondary mt-2 w-full"
                >
                  <IconPrinter className="h-4 w-4" />
                  排版打印（5寸 / 6寸 / A4）
                </button>
                <p className="mt-2.5 text-[10px] leading-relaxed text-slate-400">
                  JPG 已写入 {spec?.dpi ?? 300}dpi 打印分辨率并清除 EXIF；PNG 保留透明通道、不压缩体积。
                </p>
              </section>
            </aside>
          </div>
        </main>
      )}

      {spec && (
        <PrintDialog
          open={printOpen}
          spec={spec}
          photo={encoded?.canvas ?? null}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  )
}
