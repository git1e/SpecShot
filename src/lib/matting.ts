import { blobToCanvas, canvasToBlob } from './image'

export type MattingModel = 'fast' | 'quality'

export const MODEL_LABEL: Record<MattingModel, string> = {
  fast: '快速模型（约 5MB）',
  quality: '精细模型（约 43MB）',
}

const LIB_MODEL: Record<MattingModel, 'isnet_quint8' | 'isnet_fp16'> = {
  fast: 'isnet_quint8',
  quality: 'isnet_fp16',
}

/** 模型与推理资源由库自行下载并写入 Cache Storage，这里只做结果缓存 */
const resultCache = new WeakMap<HTMLCanvasElement, Map<MattingModel, Promise<HTMLCanvasElement>>>()

export type MattingProgress = (percent: number, stage: string) => void

async function runRemoveBackground(
  source: HTMLCanvasElement,
  model: MattingModel,
  onProgress?: MattingProgress,
): Promise<HTMLCanvasElement> {
  const mod = await import('@imgly/background-removal')
  const input = await canvasToBlob(source, 'image/jpeg', 0.95)
  let lastPercent = -1
  const blob = await mod.removeBackground(input, {
    model: LIB_MODEL[model],
    output: { format: 'image/png', quality: 1 },
    progress: (key, current, total) => {
      if (!onProgress || !total) return
      const percent = Math.min(99, Math.round((current / total) * 100))
      if (percent === lastPercent) return
      lastPercent = percent
      const stage = key.includes('fetch') ? '下载抠图模型' : '正在分离人像'
      onProgress(percent, stage)
    },
  })
  const canvas = await blobToCanvas(blob)
  onProgress?.(100, '抠图完成')
  return canvas
}

export function removeBackground(
  source: HTMLCanvasElement,
  model: MattingModel,
  onProgress?: MattingProgress,
): Promise<HTMLCanvasElement> {
  let byModel = resultCache.get(source)
  if (!byModel) {
    byModel = new Map()
    resultCache.set(source, byModel)
  }
  const cached = byModel.get(model)
  if (cached) return cached
  const pending = runRemoveBackground(source, model, onProgress).catch((err) => {
    byModel?.delete(model)
    throw err
  })
  byModel.set(model, pending)
  return pending
}

export function clearMattingCache(source: HTMLCanvasElement, model?: MattingModel): void {
  const byModel = resultCache.get(source)
  if (!byModel) return
  if (model) byModel.delete(model)
  else resultCache.delete(source)
}
