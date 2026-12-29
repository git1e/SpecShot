import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const target = resolve(root, 'public/mediapipe/wasm')

if (!existsSync(source)) {
  console.warn('[sync-wasm] 未找到 @mediapipe/tasks-vision/wasm，跳过')
  process.exit(0)
}

// 只用 Vision 任务（非 module 版）的 wasm，避免把 60MB+ 的其他运行时打进静态资源
const keep = /^vision_wasm_internal\.(js|wasm)$/

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })

const files = readdirSync(source).filter((name) => keep.test(name))
for (const name of files) {
  copyFileSync(resolve(source, name), resolve(target, name))
}

console.log(`[sync-wasm] 已同步 ${files.length} 个 MediaPipe wasm 文件到 public/mediapipe/wasm`)
