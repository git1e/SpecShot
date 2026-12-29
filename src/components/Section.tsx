import type { ReactNode } from 'react'

interface SectionProps {
  title: string
  hint?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Section({ title, hint, action, children, className }: SectionProps) {
  return (
    <section className={`card p-4 ${className ?? ''}`}>
      <header className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="section-title">{title}</h2>
          {hint && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{hint}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </section>
  )
}
