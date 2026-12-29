export type BackgroundKey = 'white' | 'blue' | 'red' | 'grey' | 'custom'

export interface RangeSpec {
  min: number
  max: number
  target: number
}

export interface FaceSpec {
  /** 头顶到下巴的高度占照片高度的比例 */
  headRatio: RangeSpec
  /** 眼睛水平线距照片顶部的高度占照片高度的比例 */
  eyeLine: RangeSpec
  /** 人脸水平中心允许的偏移（占照片宽度比例） */
  centerTolerance: number
}

export interface FileSpec {
  format: 'jpg'
  minKB: number
  maxKB: number
}

export interface PhotoSpec {
  id: string
  name: string
  group: string
  widthPx: number
  heightPx: number
  dpi: number
  mm: { width: number; height: number }
  background: { allowed: BackgroundKey[]; default: BackgroundKey }
  face: FaceSpec
  file: FileSpec
  notes?: string
  /** 由前端根据自定义像素生成，不来自 JSON 规格库 */
  custom?: boolean
}

export interface SpecGroup {
  id: string
  name: string
}

export interface SpecLibrary {
  version: string
  updatedAt: string
  defaultSpecId: string
  groups: SpecGroup[]
  specs: PhotoSpec[]
  note?: string
}

export interface Point {
  x: number
  y: number
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface FaceMetrics {
  box: Box
  leftEye: Point
  rightEye: Point
  eyeX: number
  eyeY: number
  /** 估计的头顶位置（含头发） */
  headTop: number
  /** 估计的下巴位置 */
  chin: number
  /** 估计的头顶到下巴高度 */
  headHeight: number
  confidence: number
}

export interface CropRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

export interface AdjustState {
  /** 1 = 自动构图，>1 放大 */
  zoom: number
  /** 相对自动构图的水平偏移，单位为照片宽度的百分比 */
  offsetX: number
  /** 相对自动构图的垂直偏移，单位为照片高度的百分比 */
  offsetY: number
}

export interface PreparedImage {
  canvas: HTMLCanvasElement
  width: number
  height: number
  fileName: string
  originalType: string
  originalBytes: number
  /** 原图 EXIF 方向值，1 表示无旋转 */
  exifOrientation: number
  convertedFromHeic: boolean
}
