import type { FaceDetector } from '@mediapipe/tasks-vision'
import type { FaceMetrics, Point } from './types'

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'
const MODEL_CACHE = 'specshot-model-cache-v1'
const WASM_BASE = `${import.meta.env.BASE_URL}mediapipe/wasm`

/** 人脸框高度换算成「发顶到下巴」高度的经验系数 */
const HEAD_FROM_BOX = 1.32
/** 眼睛在头高上的位置（从发顶往下） */
const EYE_IN_HEAD = 0.55
/** 人脸框内眼睛相对框顶的位置 */
const EYE_IN_BOX = 0.42

let detectorPromise: Promise<FaceDetector> | null = null
let modelBlobUrl: string | null = null

async function cachedModelUrl(): Promise<string> {
  if (modelBlobUrl) return modelBlobUrl
  if (typeof caches === 'undefined') return MODEL_URL
  try {
    const cache = await caches.open(MODEL_CACHE)
    let response = await cache.match(MODEL_URL)
    if (!response) {
      const fetched = await fetch(MODEL_URL)
      if (!fetched.ok) throw new Error(`模型下载失败（HTTP ${fetched.status}）`)
      await cache.put(MODEL_URL, fetched.clone())
      response = fetched
    }
    modelBlobUrl = URL.createObjectURL(await response.blob())
    return modelBlobUrl
  } catch {
    return MODEL_URL
  }
}

async function createDetector(): Promise<FaceDetector> {
  const vision = await import('@mediapipe/tasks-vision')
  const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE)
  const modelAssetPath = await cachedModelUrl()
  const build = (delegate: 'GPU' | 'CPU') =>
    vision.FaceDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath, delegate },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.4,
    })
  try {
    return await build('GPU')
  } catch {
    return await build('CPU')
  }
}

export function getFaceDetector(): Promise<FaceDetector> {
  if (!detectorPromise) {
    detectorPromise = createDetector().catch((err) => {
      detectorPromise = null
      throw err
    })
  }
  return detectorPromise
}

interface RawKeypoint {
  x: number
  y: number
  label?: string
}

function keypointToPixels(kp: RawKeypoint, width: number, height: number): Point {
  const normalized = Math.abs(kp.x) <= 1.5 && Math.abs(kp.y) <= 1.5
  return normalized ? { x: kp.x * width, y: kp.y * height } : { x: kp.x, y: kp.y }
}

export function toFaceMetrics(
  detection: {
    boundingBox?: { originX: number; originY: number; width: number; height: number }
    keypoints?: RawKeypoint[]
    categories?: { score: number }[]
  },
  width: number,
  height: number,
): FaceMetrics | null {
  const box = detection.boundingBox
  if (!box || box.width <= 0 || box.height <= 0) return null
  const keypoints = detection.keypoints ?? []
  const pick = (label: string, index: number): Point | null => {
    const byLabel = keypoints.find((kp) => kp.label === label)
    const raw = byLabel ?? keypoints[index]
    return raw ? keypointToPixels(raw, width, height) : null
  }
  const rightEye = pick('right_eye', 0)
  const leftEye = pick('left_eye', 1)
  const eyeX = rightEye && leftEye ? (rightEye.x + leftEye.x) / 2 : box.originX + box.width / 2
  const eyeY = rightEye && leftEye ? (rightEye.y + leftEye.y) / 2 : box.originY + box.height * EYE_IN_BOX

  const headHeight = box.height * HEAD_FROM_BOX
  return {
    box: { x: box.originX, y: box.originY, width: box.width, height: box.height },
    rightEye: rightEye ?? { x: eyeX, y: eyeY },
    leftEye: leftEye ?? { x: eyeX, y: eyeY },
    eyeX,
    eyeY,
    headTop: eyeY - headHeight * EYE_IN_HEAD,
    chin: eyeY + headHeight * (1 - EYE_IN_HEAD),
    headHeight,
    confidence: detection.categories?.[0]?.score ?? 0,
  }
}

const faceCache = new WeakMap<HTMLCanvasElement, Promise<FaceMetrics | null>>()

export function detectFace(canvas: HTMLCanvasElement): Promise<FaceMetrics | null> {
  let pending = faceCache.get(canvas)
  if (!pending) {
    pending = (async () => {
      const detector = await getFaceDetector()
      const result = detector.detect(canvas)
      const best = result.detections?.[0]
      return best ? toFaceMetrics(best, canvas.width, canvas.height) : null
    })()
    faceCache.set(canvas, pending)
  }
  return pending
}

export function resetFaceCache(canvas: HTMLCanvasElement): void {
  faceCache.delete(canvas)
}
