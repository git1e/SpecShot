import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { IconShield, IconUpload } from './icons'

interface UploaderProps {
  onFile: (file: File) => void
  busy?: boolean
  error?: string | null
  specCount: number
}

const ACCEPT = '.jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif'
const MAX_BYTES = 30 * 1024 * 1024

export function Uploader({ onFile, busy, error, specCount }: UploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const pick = (file?: File | null) => {
    if (!file) return
    if (file.size > MAX_BYTES) {
      setLocalError('图片超过 30MB，请先压缩后再上传')
      return
    }
    setLocalError(null)
    onFile(file)
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    pick(event.target.files?.[0])
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    pick(event.dataTransfer.files?.[0])
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          一张照片，做出合规证件照
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-500">
          自动人脸检测、抠图换底、按规格裁剪，并压缩到目标 KB。
          全部在浏览器本地完成，照片不会离开你的设备。
        </p>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click()
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`card group cursor-pointer border-2 border-dashed px-6 py-10 text-center transition sm:py-14 ${
          dragging
            ? 'border-indigo-400 bg-indigo-50/60'
            : 'border-slate-300 hover:border-indigo-300 hover:bg-indigo-50/30'
        }`}
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-100">
          <IconUpload className="h-6 w-6" />
        </div>
        <p className="mt-4 text-base font-medium text-slate-900">
          {busy ? '正在读取照片…' : '点击选择，或把照片拖到这里'}
        </p>
        <p className="mt-1.5 text-xs text-slate-500">支持 JPG / PNG / HEIC（自动转 JPG），单张不超过 30MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={handleChange}
          disabled={busy}
        />
      </div>

      {(localError || error) && (
        <p className="mt-3 rounded-xl bg-rose-50 px-4 py-2.5 text-center text-sm text-rose-600">
          {localError || error}
        </p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { title: '本地处理', desc: 'Canvas + WASM 在浏览器内完成，无需上传' },
          { title: `${specCount} 种规格`, desc: '一寸 / 二寸 / 护照 / 签证 / 考试报名' },
          { title: '指定 KB 区间', desc: '自动二分压缩，满足报名系统限制' },
        ].map((item) => (
          <div key={item.title} className="card px-4 py-3.5">
            <p className="text-sm font-medium text-slate-900">{item.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.desc}</p>
          </div>
        ))}
      </div>

      <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
        <IconShield className="h-4 w-4" />
        图片仅存在于当前页面内存中，刷新即清除
      </p>
    </div>
  )
}
