import type { AdjustState, CropRect, FaceMetrics, PhotoSpec } from './types'

export const DEFAULT_ADJUST: AdjustState = { zoom: 1, offsetX: 0, offsetY: 0 }

export interface CropPlan {
  rect: CropRect
  /** 输出照片中「发顶到下巴」占照片高度的比例，未检测到人脸时为 null */
  headRatio: number | null
  /** 输出照片中眼睛水平线距顶部占照片高度的比例 */
  eyeLine: number | null
  /** 人脸水平中心相对照片中心的偏移（占照片宽度比例，正数偏右） */
  centerOffset: number | null
  /** 实际生效的缩放（原图像素 / 输出像素） */
  pixelsPerOutput: number
}

interface ComputeArgs {
  imgWidth: number
  imgHeight: number
  spec: PhotoSpec
  face: FaceMetrics | null
  adjust: AdjustState
}

/**
 * 按规格计算裁剪区域：优先让头部比例与眼睛高度落在规格要求上，
 * 再叠加用户的缩放/平移微调，最后把裁剪框约束在画面内部。
 */
export function computeCrop({ imgWidth, imgHeight, spec, face, adjust }: ComputeArgs): CropPlan {
  const outW = spec.widthPx
  const outH = spec.heightPx
  const maxScale = Math.min(imgWidth / outW, imgHeight / outH)

  let scale: number
  if (face) {
    scale = face.headHeight / (spec.face.headRatio.target * outH)
  } else {
    // 未检测到人脸时退化为铺满画面的居中构图
    scale = Math.max(imgWidth / outW, imgHeight / outH) * 1.02
  }
  const zoom = Math.max(0.8, Math.min(3, adjust.zoom || 1))
  scale = scale / zoom
  // 裁剪框必须落在画面内部：crop = 输出尺寸 × scale，因此 scale 越小裁剪越小
  scale = Math.min(scale, maxScale)
  scale = Math.max(scale, 0.02)

  const cropW = Math.min(imgWidth, outW * scale)
  const cropH = Math.min(imgHeight, outH * scale)

  let left: number
  let top: number
  if (face) {
    left = face.eyeX - cropW / 2
    top = face.eyeY - spec.face.eyeLine.target * cropH
  } else {
    left = (imgWidth - cropW) / 2
    top = (imgHeight - cropH) * 0.12
  }
  left += ((adjust.offsetX || 0) / 100) * cropW
  top += ((adjust.offsetY || 0) / 100) * cropH

  left = Math.max(0, Math.min(imgWidth - cropW, left))
  top = Math.max(0, Math.min(imgHeight - cropH, top))

  const rect: CropRect = { sx: left, sy: top, sw: cropW, sh: cropH }

  return {
    rect,
    headRatio: face ? face.headHeight / cropH : null,
    eyeLine: face ? (face.eyeY - top) / cropH : null,
    centerOffset: face ? (face.eyeX - left) / cropW - 0.5 : null,
    pixelsPerOutput: cropW / outW,
  }
}
