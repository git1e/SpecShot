import { colorDistance, probeBackground } from './compose'
import { readJpegDpi } from './compress'
import { formatBytes } from './image'
import type { PhotoSpec } from './types'

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip'

export interface ValidationCheck {
  id: string
  label: string
  status: CheckStatus
  detail: string
}

export interface ValidationInput {
  spec: PhotoSpec
  canvas: HTMLCanvasElement
  blob: Blob
  background: string | null
  headRatio: number | null
  eyeLine: number | null
  centerOffset: number | null
  padded: boolean
  quality: number
  minKB: number
  maxKB: number
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

export async function validateExport(input: ValidationInput): Promise<ValidationCheck[]> {
  const { spec, canvas, blob, background, headRatio, eyeLine, centerOffset, minKB, maxKB } = input
  const checks: ValidationCheck[] = []

  const sizeOk = canvas.width === spec.widthPx && canvas.height === spec.heightPx
  checks.push({
    id: 'pixels',
    label: '像素尺寸',
    status: sizeOk ? 'pass' : 'fail',
    detail: `${canvas.width}×${canvas.height}（要求 ${spec.widthPx}×${spec.heightPx}）`,
  })

  const minBytes = minKB * 1024
  const maxBytes = maxKB * 1024
  const sizeInRange = blob.size >= minBytes && blob.size <= maxBytes
  checks.push({
    id: 'filesize',
    label: '文件大小',
    status: sizeInRange ? 'pass' : 'fail',
    detail: `${formatBytes(blob.size)}（要求 ${minKB}–${maxKB} KB，质量 ${Math.round(input.quality * 100)}%${input.padded ? '，已补足体积' : ''}）`,
  })

  if (!background) {
    checks.push({
      id: 'background',
      label: '背景色',
      status: 'skip',
      detail: '透明背景，仅适合 PNG',
    })
  } else {
    const probe = await probeBackground(blob)
    if (!probe) {
      checks.push({ id: 'background', label: '背景色', status: 'skip', detail: '无法采样' })
    } else {
      const delta = colorDistance(probe.sampled, background)
      const clean = probe.maxDelta <= 26
      const status: CheckStatus = delta <= 12 && clean ? 'pass' : delta <= 32 ? 'warn' : 'fail'
      checks.push({
        id: 'background',
        label: '背景色',
        status,
        detail: `采样 ${probe.sampled.toUpperCase()}，与目标相差 ${delta}${clean ? '' : '（背景不够均匀，可能有残留边缘）'}`,
      })
    }
  }

  if (headRatio === null) {
    checks.push({
      id: 'face',
      label: '人脸占比',
      status: 'warn',
      detail: '未检测到人脸，已按画面居中裁剪，可手动微调',
    })
  } else {
    const { min, max } = spec.face.headRatio
    const ok = headRatio >= min && headRatio <= max
    checks.push({
      id: 'face',
      label: '头部高度占比',
      status: ok ? 'pass' : 'warn',
      detail: `${percent(headRatio)}（要求 ${percent(min)}–${percent(max)}）`,
    })
  }

  if (eyeLine !== null) {
    const { min, max } = spec.face.eyeLine
    const ok = eyeLine >= min && eyeLine <= max
    checks.push({
      id: 'eyeline',
      label: '眼睛高度位置',
      status: ok ? 'pass' : 'warn',
      detail: `${percent(eyeLine)}（要求 ${percent(min)}–${percent(max)}）`,
    })
  }

  if (centerOffset !== null) {
    const tolerance = spec.face.centerTolerance
    const ok = Math.abs(centerOffset) <= tolerance
    checks.push({
      id: 'center',
      label: '水平居中',
      status: ok ? 'pass' : 'warn',
      detail: `偏移 ${percent(Math.abs(centerOffset))}（允许 ≤ ${percent(tolerance)}）`,
    })
  }

  const dpi = await readJpegDpi(blob)
  if (dpi === null) {
    checks.push({
      id: 'dpi',
      label: '打印分辨率',
      status: 'skip',
      detail: '当前格式未写入 DPI 标记',
    })
  } else {
    checks.push({
      id: 'dpi',
      label: '打印分辨率',
      status: dpi === spec.dpi ? 'pass' : 'warn',
      detail: `${dpi} dpi（规格 ${spec.dpi} dpi）`,
    })
  }

  checks.push({
    id: 'exif',
    label: 'EXIF / 元数据',
    status: 'pass',
    detail: '已按方向信息校正，导出时重新编码并清除 EXIF',
  })

  return checks
}

export function summarize(checks: ValidationCheck[]): { pass: number; warn: number; fail: number } {
  return checks.reduce(
    (acc, check) => {
      if (check.status === 'pass') acc.pass += 1
      else if (check.status === 'warn') acc.warn += 1
      else if (check.status === 'fail') acc.fail += 1
      return acc
    },
    { pass: 0, warn: 0, fail: 0 },
  )
}
