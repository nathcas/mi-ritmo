import { lazy, Suspense } from 'react'
import { House, Dumbbell, Utensils, ChartLine, Settings as SettingsIcon } from 'lucide-react'
import { useTab, navigate, type Tab } from './lib/nav'
import { cx } from './components/ui'
import { useAutoSync } from './services/gcalAuth'
import Today from './screens/Today'
import Train from './screens/Train'
import Meals from './screens/Meals'
import Settings from './screens/Settings'

const Progress = lazy(() => import('./screens/Progress'))

const NAV: { tab: Tab; label: string; icon: typeof House }[] = [
  { tab: 'hoy', label: 'Hoy', icon: House },
  { tab: 'entrenar', label: 'Entrenar', icon: Dumbbell },
  { tab: 'comidas', label: 'Comidas', icon: Utensils },
  { tab: 'progreso', label: 'Progreso', icon: ChartLine },
]

export default function App() {
  const tab = useTab()
  useAutoSync()
  const Screen = { hoy: Today, entrenar: Train, comidas: Meals, progreso: Progress, ajustes: Settings }[tab]
  return (
    <div className="min-h-screen md:flex">
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sage-100 bg-white p-4 dark:border-sage-800 dark:bg-sage-900 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-9 w-9" />
          <div><div className="font-bold leading-tight">Mi Ritmo</div><div className="text-[11px] text-slate-500">hábitos · fuerza · comida</div></div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {[...NAV, { tab: 'ajustes' as Tab, label: 'Ajustes', icon: SettingsIcon }].map(({ tab: t, label, icon: Icon }) => (
            <button key={t} onClick={() => navigate(t)} aria-current={tab === t ? 'page' : undefined}
              className={cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', tab === t ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-50 dark:text-slate-300 dark:hover:bg-sage-800')}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Cabecera móvil */}
        <div className="pt-safe sticky top-0 z-30 flex items-center justify-between border-b border-sage-100 bg-sage-50/90 px-4 py-2 backdrop-blur dark:border-sage-800 dark:bg-sage-950/90 md:hidden">
          <div className="flex items-center gap-2"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" /><span className="font-bold">Mi Ritmo</span></div>
          <button aria-label="Ajustes" onClick={() => navigate('ajustes')} className={cx('rounded-xl p-2', tab === 'ajustes' ? 'bg-sage-600 text-white' : 'text-slate-600 hover:bg-sage-100 dark:text-slate-300 dark:hover:bg-sage-800')}><SettingsIcon size={20} /></button>
        </div>
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-4 md:px-8 md:pb-10 md:pt-8"><Suspense fallback={<p className="py-10 text-center text-sm text-slate-500">Cargando…</p>}><Screen /></Suspense></main>
      </div>

      {/* Navegación inferior (móvil) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-sage-100 bg-white/95 backdrop-blur dark:border-sage-800 dark:bg-sage-900/95 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map(({ tab: t, label, icon: Icon }) => (
            <button key={t} onClick={() => navigate(t)} aria-current={tab === t ? 'page' : undefined}
              className={cx('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition', tab === t ? 'text-sage-700 dark:text-sage-200' : 'text-slate-400')}>
              <span className={cx('rounded-full px-4 py-1 transition', tab === t && 'bg-sage-100 dark:bg-sage-800')}><Icon size={20} /></span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
