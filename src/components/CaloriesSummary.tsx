import { Flame } from 'lucide-react'
import { useApp, currentWeight } from '../lib/store'
import { kcalGoal, macroGoals, sumFoods, kcalStatus } from '../lib/health'
import { Card, ProgressBar, Ring } from './ui'

const STATUS = {
  ok: { ring: '#10b981', text: 'text-emerald-600 dark:text-emerald-400', msg: 'Vas dentro de tu meta' },
  cerca: { ring: '#f59e0b', text: 'text-amber-600 dark:text-amber-400', msg: 'Cerca de tu meta del día' },
  sobre: { ring: '#f08a8a', text: 'text-rose-500 dark:text-rose-300', msg: 'Pasaste un poco la meta; mañana es otro día' },
}

export function useDayCalories(date: string) {
  const s = useApp()
  const foods = s.foods.filter((f) => f.date === date)
  const goal = kcalGoal(s.profile, s.settings, currentWeight(s))
  return { foods, totals: sumFoods(foods), goal, macros: macroGoals(goal) }
}

export function CaloriesSummary({ date, compact }: { date: string; compact?: boolean }) {
  const { totals, goal, macros } = useDayCalories(date)
  const st = STATUS[kcalStatus(totals.kcal, goal)]
  const remaining = goal - totals.kcal
  return (
    <Card title="Calorías del día" icon={<Flame size={16} className="text-sage-600" />}>
      <div className="flex items-center gap-4">
        <Ring value={totals.kcal} max={goal} color={st.ring} size={compact ? 112 : 132}>
          <span className="text-2xl font-bold tabular-nums">{Math.round(totals.kcal)}</span>
          <span className="text-[11px] text-slate-500">de {goal} kcal</span>
        </Ring>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="grid grid-cols-3 gap-1 text-center">
            <Stat label="Meta" value={goal} />
            <Stat label="Consumidas" value={Math.round(totals.kcal)} />
            <Stat label={remaining >= 0 ? 'Restantes' : 'Exceso'} value={Math.abs(Math.round(remaining))} className={st.text} />
          </div>
          <p className={`text-xs font-medium ${st.text}`}>{st.msg}</p>
          <Macro label="Proteína" value={totals.protein} max={macros.protein} color="bg-sky-400" />
          <Macro label="Carbohidratos" value={totals.carbs} max={macros.carbs} color="bg-amber-400" />
          <Macro label="Grasas" value={totals.fat} max={macros.fat} color="bg-violet-400" />
        </div>
      </div>
    </Card>
  )
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="rounded-lg bg-sage-50 px-1 py-1.5 dark:bg-sage-800/60">
      <div className={`text-sm font-bold tabular-nums ${className ?? ''}`}>{value}</div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  )
}

function Macro({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>{label}</span><span className="tabular-nums">{Math.round(value)} / {max} g</span>
      </div>
      <ProgressBar value={value} max={max} color={color} className="h-1.5" />
    </div>
  )
}
