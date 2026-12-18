import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { useEffect } from 'react'
import { X } from 'lucide-react'

export function cx(...c: (string | false | null | undefined)[]) { return c.filter(Boolean).join(' ') }

export function Card({ children, className, title, icon, action }: { children: ReactNode; className?: string; title?: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <section className={cx('min-w-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sage-100 dark:bg-sage-900 dark:ring-sage-800', className)}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{icon}{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'soft' | 'ghost' | 'danger'
export function Button({ variant = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const v: Record<Variant, string> = {
    primary: 'bg-sage-600 text-white hover:bg-sage-700 active:bg-sage-800 disabled:bg-sage-300',
    soft: 'bg-sage-100 text-sage-800 hover:bg-sage-200 dark:bg-sage-800 dark:text-sage-100 dark:hover:bg-sage-700',
    ghost: 'text-sage-700 hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-sage-800',
    danger: 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300',
  }
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed', v[variant], className)} />
}

export function ProgressBar({ value, max, color = 'bg-sage-500', className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-sage-100 dark:bg-sage-800', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <div className={cx('h-full rounded-full transition-all duration-500', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Ring({ value, max, size = 132, stroke = 12, color, children }: { value: number; max: number; size?: number; stroke?: number; color: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-sage-100 dark:stroke-sage-800" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          stroke={color} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={cx('pb-safe max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl dark:bg-sage-900 sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-sage-100 dark:hover:bg-sage-800" aria-label="Cerrar"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Check({ checked, onChange, label, sub, icon }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string; icon?: ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition',
        checked ? 'bg-sage-100 dark:bg-sage-800' : 'hover:bg-sage-50 dark:hover:bg-sage-800/50')}>
      <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition',
        checked ? 'border-sage-600 bg-sage-600 text-white' : 'border-sage-300 dark:border-sage-600')}>
        {checked && <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 13l4 4L19 7" /></svg>}
      </span>
      {icon && <span className="text-sage-600 dark:text-sage-300">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className={cx('block text-sm font-medium', checked && 'text-sage-800 dark:text-sage-100')}>{label}</span>
        {sub && <span className="block text-xs text-slate-500 dark:text-slate-400">{sub}</span>}
      </span>
    </button>
  )
}

export function Segmented<T extends string | number>({ options, value, onChange, className }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('flex rounded-xl bg-sage-100 p-1 dark:bg-sage-800', className)}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}
          className={cx('flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition',
            o.value === value ? 'bg-white text-sage-800 shadow-sm dark:bg-sage-600 dark:text-white' : 'text-slate-500 dark:text-slate-300')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
