import { useEffect, useState } from 'react'
import { Dumbbell, Flame, Play, CheckCircle2, Info, Trash2, History, Timer } from 'lucide-react'
import { useApp, setState, updateDay } from '../lib/store'
import { todayISO, weekDates, formatShort, uid } from '../lib/dates'
import { ROUTINES, ROUTINE_ORDER, WARMUP, nextRoutine, type Exercise } from '../lib/routines'
import type { RoutineId, WorkoutSession, SetLog } from '../lib/types'
import { Card, Button, cx } from '../components/ui'
import { RestTimer } from '../components/RestTimer'

export function useWeekWorkouts(date: string) {
  const s = useApp()
  const week = weekDates(date)
  const sessions = s.workouts.filter((w) => w.completed && week.includes(w.date))
  const done = sessions.map((w) => w.routine)
  const last = [...s.workouts].filter((w) => w.completed).sort((a, b) => a.date.localeCompare(b.date)).pop()?.routine
  return { sessions, done, next: nextRoutine(done, last) }
}

function newSession(routine: RoutineId, date: string): WorkoutSession {
  const sets: Record<string, SetLog[]> = {}
  ROUTINES[routine].exercises.forEach((e) => { sets[e.id] = Array.from({ length: e.sets }, () => ({ reps: '', weight: '', done: false })) })
  return { id: uid(), date, routine, warmup: false, sets, notes: '', completed: false }
}

function saveSession(w: WorkoutSession) {
  setState((s) => ({ ...s, workouts: s.workouts.some((x) => x.id === w.id) ? s.workouts.map((x) => (x.id === w.id ? w : x)) : [...s.workouts, w] }))
}

/** Valores de la última sesión completada de ese ejercicio (para progresar). */
function lastFor(workouts: WorkoutSession[], exId: string, excludeId: string): SetLog[] | undefined {
  const prev = workouts.filter((w) => w.id !== excludeId && w.completed && w.sets[exId]?.some((s) => s.reps || s.weight)).sort((a, b) => a.date.localeCompare(b.date)).pop()
  return prev?.sets[exId]
}

export default function Train() {
  const s = useApp()
  const today = todayISO()
  const { done, next, sessions } = useWeekWorkouts(today)
  const active = s.workouts.find((w) => !w.completed)
  const [pick, setPick] = useState<RoutineId>(next)
  useEffect(() => setPick(next), [next]) // al completar una rutina, se sugiere la siguiente
  const [timerKey, setTimerKey] = useState(0)
  const [showTimer, setShowTimer] = useState(false)
  const startRest = () => { setTimerKey((k) => k + 1); setShowTimer(true) }

  const start = (r: RoutineId) => saveSession(newSession(r, today))
  const quickDone = (r: RoutineId) => {
    saveSession({ ...newSession(r, today), warmup: true, completed: true })
    updateDay(today, (d) => ({ ...d, checklist: { ...d.checklist, workout: true } }))
  }
  const finish = (w: WorkoutSession) => {
    saveSession({ ...w, completed: true })
    updateDay(w.date, (d) => ({ ...d, checklist: { ...d.checklist, workout: true } }))
    setShowTimer(false)
  }
  const remove = (id: string) => { if (confirm('¿Eliminar esta sesión?')) setState((st) => ({ ...st, workouts: st.workouts.filter((w) => w.id !== id) })) }

  const history = [...s.workouts].filter((w) => w.completed).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-sage-600 dark:text-sage-300">Entrenamiento en casa</p>
        <h1 className="text-2xl font-bold">Fuerza: 3 sesiones por semana</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Sin días fijos: hazlas en tus días virtuales o libre, en el orden que puedas.</p>
      </header>

      <Card>
        <div className="flex items-center gap-3">
          {ROUTINE_ORDER.map((r, i) => {
            const isDone = done.includes(r)
            return (
              <div key={r} className="flex flex-1 flex-col items-center gap-1">
                <div className={cx('flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-bold', isDone ? 'bg-sage-600 text-white' : 'bg-sage-100 text-sage-700 dark:bg-sage-800 dark:text-sage-200')}>
                  {isDone ? <CheckCircle2 size={24} /> : r}
                </div>
                <span className="text-[11px] text-slate-500">{i + 1}.ª sesión</span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-center text-sm">{done.length >= 3 ? '¡Semana de fuerza completa! 🎉' : `${done.length} de 3 esta semana · sugerida: Rutina ${next}`}</p>
        {sessions.length > 3 && <p className="text-center text-xs text-slate-500">+{sessions.length - 3} sesiones extra</p>}
      </Card>

      {active ? (
        <ActiveSession w={active} all={s.workouts} onRest={startRest} onFinish={() => finish(active)} onCancel={() => remove(active.id)} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {ROUTINE_ORDER.map((r) => (
              <button key={r} onClick={() => setPick(r)}
                className={cx('rounded-2xl p-3 text-left ring-1 transition', pick === r ? 'bg-sage-600 text-white ring-sage-600' : 'bg-white ring-sage-100 dark:bg-sage-900 dark:ring-sage-800')}>
                <div className="text-lg font-bold">{r}{r === next && <span className="ml-1 align-middle text-[10px] font-semibold opacity-80">· toca</span>}</div>
                <div className={cx('text-xs', pick === r ? 'text-white/85' : 'text-slate-500')}>{ROUTINES[r].focus}</div>
                {done.includes(r) && <div className="mt-1 text-[10px] font-semibold">✓ Hecha</div>}
              </button>
            ))}
          </div>
          <Card title={`${ROUTINES[pick].name} · ${ROUTINES[pick].focus}`} icon={<Dumbbell size={16} className="text-sage-600" />}>
            <Warmup />
            <ul className="mt-3 divide-y divide-sage-100 dark:divide-sage-800">
              {ROUTINES[pick].exercises.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div><div className="text-sm font-medium">{e.name}</div><div className="text-xs text-slate-500 dark:text-slate-400">{e.tip}</div></div>
                  <span className="shrink-0 rounded-lg bg-sage-100 px-2 py-1 text-xs font-semibold text-sage-800 dark:bg-sage-800 dark:text-sage-100">{e.sets}×{e.target}{e.unit === 'seg' ? ' s' : ''}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Timer size={14} /> Descanso 45–60 s entre series · ~35–40 min en total</p>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => start(pick)}><Play size={16} /> Empezar y registrar</Button>
              <Button variant="soft" onClick={() => quickDone(pick)}>Marcar hecha</Button>
            </div>
          </Card>
        </>
      )}

      <Card title="Historial reciente" icon={<History size={16} className="text-sage-600" />}>
        {history.length === 0 ? <p className="text-sm text-slate-500">Aún no hay sesiones. ¡La primera es la más importante!</p> : (
          <ul className="divide-y divide-sage-100 dark:divide-sage-800">
            {history.map((w) => {
              const sets = Object.values(w.sets).flat().filter((x) => x.done).length
              return (
                <li key={w.id} className="flex items-center justify-between py-2 text-sm">
                  <span><b>{formatShort(w.date)}</b> · {ROUTINES[w.routine].name} <span className="text-xs text-slate-500">({sets} series registradas)</span></span>
                  <button aria-label="Eliminar sesión" onClick={() => remove(w.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"><Trash2 size={16} /></button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {showTimer && <RestTimer startKey={timerKey} onClose={() => setShowTimer(false)} />}
      <div className={showTimer ? 'h-28' : ''} />
    </div>
  )
}

function Warmup({ value, onChange }: { value?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/20">
      <div className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-200"><Flame size={16} /> Calentamiento (5 min)</span>
        {onChange && <label className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-200"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-sage-600" /> Hecho</label>}
      </div>
      <ul className="list-inside list-disc text-xs text-amber-900/80 dark:text-amber-100/80">{WARMUP.map((w) => <li key={w}>{w}</li>)}</ul>
    </div>
  )
}

function ActiveSession({ w, all, onRest, onFinish, onCancel }: { w: WorkoutSession; all: WorkoutSession[]; onRest: () => void; onFinish: () => void; onCancel: () => void }) {
  const r = ROUTINES[w.routine]
  const update = (exId: string, i: number, patch: Partial<SetLog>) => {
    const sets = w.sets[exId].map((x, j) => (j === i ? { ...x, ...patch } : x))
    saveSession({ ...w, sets: { ...w.sets, [exId]: sets } })
    if (patch.done) onRest()
  }
  const total = Object.values(w.sets).flat().length
  const doneSets = Object.values(w.sets).flat().filter((x) => x.done).length
  return (
    <Card title={`En curso: ${r.name} · ${r.focus}`} icon={<Dumbbell size={16} className="text-sage-600" />}
      action={<span className="text-xs font-semibold text-sage-700 dark:text-sage-200">{doneSets}/{total} series</span>}>
      <Warmup value={w.warmup} onChange={(v) => saveSession({ ...w, warmup: v })} />
      <div className="mt-3 space-y-4">
        {r.exercises.map((e) => <ExerciseLog key={e.id} e={e} sets={w.sets[e.id] ?? []} last={lastFor(all, e.id, w.id)} onChange={(i, p) => update(e.id, i, p)} />)}
      </div>
      <label className="label mt-4">Notas (cómo te sentiste, ajustes)</label>
      <textarea className="field" rows={2} value={w.notes} onChange={(e) => saveSession({ ...w, notes: e.target.value })} placeholder="Ej.: subir a mochila de 4 kg la próxima" />
      <div className="mt-4 flex gap-2">
        <Button className="flex-1" onClick={onFinish}><CheckCircle2 size={16} /> Terminar sesión</Button>
        <Button variant="danger" onClick={onCancel}>Descartar</Button>
      </div>
    </Card>
  )
}

function ExerciseLog({ e, sets, last, onChange }: { e: Exercise; sets: SetLog[]; last?: SetLog[]; onChange: (i: number, p: Partial<SetLog>) => void }) {
  const lastTxt = last?.filter((x) => x.reps || x.weight).map((x) => `${x.reps || '–'}${x.weight ? `×${x.weight}kg` : ''}`).join(' · ')
  return (
    <div className="rounded-xl ring-1 ring-sage-100 dark:ring-sage-800">
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5">
        <div>
          <div className="text-sm font-semibold">{e.name}</div>
          <div className="text-xs text-slate-500">Objetivo {e.sets}×{e.target} {e.unit === 'seg' ? 'segundos' : 'reps'}</div>
        </div>
        <span title={e.tip} className="text-slate-400"><Info size={16} /></span>
      </div>
      {lastTxt && <p className="px-3 pt-1 text-[11px] text-sage-700 dark:text-sage-300">Última vez: {lastTxt}</p>}
      <div className="space-y-1.5 p-3">
        {sets.map((st, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="w-6 text-xs font-semibold text-slate-400">S{i + 1}</span>
            <input inputMode="numeric" aria-label={`${e.name} serie ${i + 1} ${e.unit === 'seg' ? 'segundos' : 'repeticiones'}`} className="field !py-1.5" placeholder={e.unit === 'seg' ? 'seg' : 'reps'} value={st.reps} onChange={(ev) => onChange(i, { reps: ev.target.value })} />
            {e.weighted && <input inputMode="decimal" aria-label={`${e.name} serie ${i + 1} peso`} className="field !py-1.5" placeholder="kg" value={st.weight} onChange={(ev) => onChange(i, { weight: ev.target.value })} />}
            <button type="button" aria-label={`Serie ${i + 1} hecha`} aria-pressed={st.done} onClick={() => onChange(i, { done: !st.done })}
              className={cx('flex h-9 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition', st.done ? 'border-sage-600 bg-sage-600 text-white' : 'border-sage-200 text-sage-300 dark:border-sage-700')}>
              <CheckCircle2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
