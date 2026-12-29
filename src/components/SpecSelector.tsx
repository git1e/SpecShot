import { useEffect, useMemo, useState } from 'react'
import type { SpecLibrary } from '../lib/types'

interface SpecSelectorProps {
  library: SpecLibrary
  specId: string
  useCustom: boolean
  customSize: { width: number; height: number }
  onSelect: (id: string) => void
  onUseCustom: (value: boolean) => void
  onCustomSize: (size: { width: number; height: number }) => void
}

export function SpecSelector({
  library,
  specId,
  useCustom,
  customSize,
  onSelect,
  onUseCustom,
  onCustomSize,
}: SpecSelectorProps) {
  const currentSpec = useMemo(
    () => library.specs.find((spec) => spec.id === specId) ?? library.specs[0],
    [library.specs, specId],
  )
  const [group, setGroup] = useState<string>(currentSpec?.group ?? library.groups[0]?.id ?? '')

  useEffect(() => {
    const spec = library.specs.find((item) => item.id === specId)
    if (spec && !useCustom) setGroup(spec.group)
  }, [specId, library.specs, useCustom])

  const groups = useMemo(() => {
    const ids = new Set(library.groups.map((item) => item.id))
    const extra = library.specs
      .filter((spec) => !ids.has(spec.group))
      .map((spec) => ({ id: spec.group, name: spec.group }))
    return [...library.groups, ...extra]
  }, [library])

  const specs = library.specs.filter((spec) => spec.group === group)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {groups.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setGroup(item.id)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              group === item.id && !useCustom
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {specs.map((spec) => {
          const active = spec.id === specId && !useCustom
          return (
            <button
              key={spec.id}
              type="button"
              onClick={() => {
                onUseCustom(false)
                onSelect(spec.id)
              }}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span className={`block text-sm font-medium ${active ? 'text-indigo-700' : 'text-slate-800'}`}>
                {spec.name}
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                {spec.widthPx}×{spec.heightPx}px · {spec.mm.width}×{spec.mm.height}mm
              </span>
              <span className="mt-1 block text-[11px] text-slate-400">
                {spec.file.minKB}–{spec.file.maxKB}KB · {spec.dpi}dpi
              </span>
            </button>
          )
        })}
      </div>

      <div
        className={`rounded-xl border px-3 py-2.5 transition ${
          useCustom ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 bg-white'
        }`}
      >
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-800">自定义像素</span>
          <input
            type="checkbox"
            checked={useCustom}
            onChange={(event) => onUseCustom(event.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
        </label>
        {useCustom && (
          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="number"
              min={60}
              max={3000}
              value={customSize.width}
              onChange={(event) => onCustomSize({ ...customSize, width: Number(event.target.value) })}
              className="input px-2 py-1.5 text-center text-xs"
              aria-label="自定义宽度"
            />
            <span className="text-xs text-slate-400">×</span>
            <input
              type="number"
              min={60}
              max={3000}
              value={customSize.height}
              onChange={(event) => onCustomSize({ ...customSize, height: Number(event.target.value) })}
              className="input px-2 py-1.5 text-center text-xs"
              aria-label="自定义高度"
            />
            <span className="whitespace-nowrap text-[11px] text-slate-500">px</span>
          </div>
        )}
      </div>

      {currentSpec?.notes && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          {currentSpec.notes}
        </p>
      )}
    </div>
  )
}
