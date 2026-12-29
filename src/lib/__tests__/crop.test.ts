import { describe, expect, it } from 'vitest'
import { computeCrop, DEFAULT_ADJUST } from '../crop'
import type { FaceMetrics, PhotoSpec } from '../types'

const spec: PhotoSpec = {
  id: 'test-1inch',
  name: '一寸',
  group: 'common',
  widthPx: 295,
  heightPx: 413,
  dpi: 300,
  mm: { width: 25, height: 35 },
  background: { allowed: ['white'], default: 'white' },
  face: {
    headRatio: { min: 0.6, max: 0.7, target: 0.66 },
    eyeLine: { min: 0.38, max: 0.48, target: 0.43 },
    centerTolerance: 0.035,
  },
  file: { format: 'jpg', minKB: 15, maxKB: 100 },
}

const makeFace = (overrides: Partial<FaceMetrics> = {}): FaceMetrics => {
  const headHeight = 900
  return {
    box: { x: 900, y: 420, width: 500, height: 682 },
    leftEye: { x: 1040, y: 700 },
    rightEye: { x: 1260, y: 700 },
    eyeX: 1150,
    eyeY: 700,
    headTop: 205,
    chin: 1105,
    headHeight,
    confidence: 0.95,
    ...overrides,
  }
}

describe('computeCrop', () => {
  it('按规格目标比例定位头部与眼睛', () => {
    const plan = computeCrop({
      imgWidth: 2000,
      imgHeight: 2600,
      spec,
      face: makeFace(),
      adjust: DEFAULT_ADJUST,
    })
    expect(plan.headRatio).toBeCloseTo(spec.face.headRatio.target, 3)
    expect(plan.eyeLine).toBeCloseTo(spec.face.eyeLine.target, 3)
    expect(plan.centerOffset).toBeCloseTo(0, 3)
    expect(plan.rect.sw / plan.rect.sh).toBeCloseTo(spec.widthPx / spec.heightPx, 3)
  })

  it('裁剪框始终落在画面内部', () => {
    const plan = computeCrop({
      imgWidth: 800,
      imgHeight: 900,
      spec,
      face: makeFace({ headHeight: 1400, eyeX: 100, eyeY: 200 }),
      adjust: { zoom: 0.85, offsetX: -120, offsetY: 120 },
    })
    expect(plan.rect.sx).toBeGreaterThanOrEqual(0)
    expect(plan.rect.sy).toBeGreaterThanOrEqual(0)
    expect(plan.rect.sx + plan.rect.sw).toBeLessThanOrEqual(800.001)
    expect(plan.rect.sy + plan.rect.sh).toBeLessThanOrEqual(900.001)
  })

  it('放大后头部占比随之增大', () => {
    const base = computeCrop({
      imgWidth: 2000,
      imgHeight: 2600,
      spec,
      face: makeFace(),
      adjust: DEFAULT_ADJUST,
    })
    const zoomed = computeCrop({
      imgWidth: 2000,
      imgHeight: 2600,
      spec,
      face: makeFace(),
      adjust: { zoom: 1.5, offsetX: 0, offsetY: 0 },
    })
    expect(zoomed.headRatio!).toBeGreaterThan(base.headRatio!)
  })

  it('未检测到人脸时仍然居中裁剪', () => {
    const plan = computeCrop({
      imgWidth: 1200,
      imgHeight: 1600,
      spec,
      face: null,
      adjust: DEFAULT_ADJUST,
    })
    expect(plan.headRatio).toBeNull()
    expect(plan.rect.sh).toBeCloseTo(1600, 3)
    expect(plan.rect.sw).toBeCloseTo(1600 * (spec.widthPx / spec.heightPx), 3)
    expect(plan.rect.sx).toBeCloseTo((1200 - plan.rect.sw) / 2, 3)
  })
})
