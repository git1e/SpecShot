import type { PhotoSpec, SpecLibrary } from './types'

const CUSTOM_FACE = {
  headRatio: { min: 0.56, max: 0.74, target: 0.64 },
  eyeLine: { min: 0.35, max: 0.5, target: 0.42 },
  centerTolerance: 0.04,
}

export async function loadSpecLibrary(): Promise<SpecLibrary> {
  const res = await fetch(`${import.meta.env.BASE_URL}specs.json`, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`规格库加载失败（HTTP ${res.status}）`)
  const data = (await res.json()) as SpecLibrary
  if (!data || !Array.isArray(data.specs) || data.specs.length === 0) {
    throw new Error('规格库格式不正确')
  }
  return data
}

export function buildCustomSpec(widthPx: number, heightPx: number, base?: PhotoSpec): PhotoSpec {
  const w = Math.min(3000, Math.max(60, Math.round(widthPx)))
  const h = Math.min(3000, Math.max(60, Math.round(heightPx)))
  return {
    id: 'custom',
    name: `自定义 ${w}×${h}`,
    group: 'custom',
    widthPx: w,
    heightPx: h,
    dpi: base?.dpi ?? 300,
    mm: {
      width: Math.round(((w / (base?.dpi ?? 300)) * 25.4) * 10) / 10,
      height: Math.round(((h / (base?.dpi ?? 300)) * 25.4) * 10) / 10,
    },
    background: base?.background ?? { allowed: ['white', 'blue', 'red', 'grey'], default: 'white' },
    face: base?.face ?? CUSTOM_FACE,
    file: base?.file ?? { format: 'jpg', minKB: 10, maxKB: 200 },
    custom: true,
    notes: '自定义像素尺寸，压缩区间与构图比例沿用通用建议值，可在面板中调整。',
  }
}

export function findSpec(library: SpecLibrary | null, id: string): PhotoSpec | null {
  if (!library) return null
  return library.specs.find((s) => s.id === id) ?? null
}
