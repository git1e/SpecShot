import type { ValidationCheck } from '../lib/validate'
import { summarize } from '../lib/validate'
import { IconCheck, IconFail, IconSkip, IconWarn } from './icons'

const STATUS_STYLE: Record<ValidationCheck['status'], { icon: typeof IconCheck; className: string }> = {
  pass: { icon: IconCheck, className: 'text-emerald-600' },
  warn: { icon: IconWarn, className: 'text-amber-500' },
  fail: { icon: IconFail, className: 'text-rose-500' },
  skip: { icon: IconSkip, className: 'text-slate-400' },
}

export function ValidationList({ checks, busy }: { checks: ValidationCheck[]; busy: boolean }) {
  const summary = summarize(checks)

  return (
    <section className="card p-4">
      <header className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="section-title">校验结果</h2>
        <div className="flex items-center gap-1.5 text-[11px]">
          {busy ? (
            <span className="chip bg-slate-100 text-slate-500">校验中…</span>
          ) : (
            <>
              {summary.pass > 0 && <span className="chip bg-emerald-50 text-emerald-700">{summary.pass} 通过</span>}
              {summary.warn > 0 && <span className="chip bg-amber-50 text-amber-700">{summary.warn} 待确认</span>}
              {summary.fail > 0 && <span className="chip bg-rose-50 text-rose-700">{summary.fail} 不通过</span>}
              {checks.length === 0 && <span className="chip bg-slate-100 text-slate-500">等待生成</span>}
            </>
          )}
        </div>
      </header>

      <ul className="divide-y divide-slate-100">
        {checks.map((check) => {
          const style = STATUS_STYLE[check.status]
          const Icon = style.icon
          return (
            <li key={check.id} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.className}`} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-700">{check.label}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{check.detail}</p>
              </div>
            </li>
          )
        })}
        {checks.length === 0 && (
          <li className="py-2 text-[11px] text-slate-400">
            上传照片并选择规格后，这里会显示像素、体积、背景色与人脸占比的校验结果。
          </li>
        )}
      </ul>
    </section>
  )
}
