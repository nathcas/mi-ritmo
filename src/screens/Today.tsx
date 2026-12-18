import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, GraduationCap, Dumbbell, Salad, Backpack, CupSoda, Footprints, GlassWater, Minus, Plus, Clock, Bed, Briefcase, Utensils, ArrowRight, CalendarSync, RefreshCw } from 'lucide-react'
import { useApp, updateDay, emptyDay } from '../lib/store'
import { todayISO, weekDates, addDays, fromISO, DAY_SHORT, formatLong, formatShort } from '../lib/dates'
import { dayTypeFor, hasClass, agendaFor, DAY_TYPE_INFO, DAY_CYCLE, type AgendaItem } from '../lib/schedule'
import { ROUTINES } from '../lib/routines'
import { navigate } from '../lib/nav'
import type { DayType, Checklist } from '../lib/types'
import { Card, Check, Segmented, Button, cx } from '../components/ui'
import { CaloriesSummary } from '../components/CaloriesSummary'
import { useWeekWorkouts } from './Train'
import { useGcalStatus, syncNow } from '../services/gcalAuth'

const KIND_ICON: Record<AgendaItem['kind'], React.ReactNode> = {
  clase: <GraduationCap size={16} />, entreno: <Dumbbell size={16} />, comida: <Utensils size={16} />,
  trabajo: <Briefcase size={16} />, descanso: <Bed size={16} />, movimiento: <Footprints size={16} />,
}

export default function Today() {
  const s = useApp()
  const today = todayISO()
  const [selected, setSelected] = useState(today)
  const week = weekDates(selected)
  const type = dayTypeFor(selected, s)
  const withClass = hasClass(selected, s.settings)
  const day = s.days[selected] ?? emptyDay()
  const counts = week.reduce((a, d) => { a[dayTypeFor(d, s)]++; return a }, { PRESENCIAL: 0, VIRTUAL: 0, LIBRE: 0 } as Record<DayType, number>)
  const { next, done } = useWeekWorkouts(selected)
  const workoutToday = s.workouts.some((w) => w.date === selected && w.completed)

  const setType = (t: DayType) => updateDay(selected, (d) => ({ ...d, type: t, typeSource: 'manual' }))
  const toggle = (k: keyof Checklist) => (v: boolean) => updateDay(selected, (d) => ({ ...d, checklist: { ...d.checklist, [k]: v } }))
  const water = (delta: number) => updateDay(selected, (d) => ({ ...d, water: Math.max(0, Math.min(16, d.water + delta)) }))
  const waterL = (day.water * 0.25).toFixed(day.water % 4 === 0 ? 0 : 2).replace(/0$/, '')
  const checklist = { ...emptyDay().checklist, ...day.checklist, workout: day.checklist?.workout || workoutToday }
  const doneCount = Object.entries(checklist).filter(([k, v]) => v && (k !== 'steps' || type === 'PRESENCIAL')).length + (day.water >= 6 ? 1 : 0)
  const totalCount = (type === 'PRESENCIAL' ? 5 : 4) + 1

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-sage-600 dark:text-sage-300">{selected === today ? 'Hoy' : 'Día seleccionado'}</p>
          <h1 className="text-2xl font-bold">{formatLong(selected)}</h1>
        </div>
        <div className="text-right text-xs text-slate-500">
          <div className="text-lg font-bold text-sage-700 dark:text-sage-200">{doneCount}/{totalCount}</div>hábitos
        </div>
      </header>

      <Card title="Mi semana" icon={<CalendarDays size={16} className="text-sage-600" />}
        action={<div className="flex items-center gap-1">
          <button aria-label="Semana anterior" className="rounded-lg p-1 hover:bg-sage-100 dark:hover:bg-sage-800" onClick={() => setSelected(addDays(selected, -7))}><ChevronLeft size={18} /></button>
          {selected !== today && <button className="rounded-lg px-2 py-0.5 text-xs font-medium text-sage-700 hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-sage-800" onClick={() => setSelected(today)}>Hoy</button>}
          <button aria-label="Semana siguiente" className="rounded-lg p-1 hover:bg-sage-100 dark:hover:bg-sage-800" onClick={() => setSelected(addDays(selected, 7))}><ChevronRight size={18} /></button>
        </div>}>
        <div className="grid grid-cols-7 gap-1">
          {week.map((d) => {
            const t = dayTypeFor(d, s)
            const cls = hasClass(d, s.settings)
            return (
              <button key={d} onClick={() => setSelected(d)} aria-label={`${formatLong(d)}: ${DAY_TYPE_INFO[t].label}`}
                className={cx('flex flex-col items-center gap-1 rounded-xl py-2 transition', d === selected ? 'bg-sage-600 text-white shadow' : 'hover:bg-sage-50 dark:hover:bg-sage-800')}>
                <span className="text-[11px] opacity-80">{DAY_SHORT[fromISO(d).getDay()]}</span>
                <span className={cx('text-sm font-bold', d === today && d !== selected && 'text-sage-600 underline underline-offset-4 dark:text-sage-300')}>{fromISO(d).getDate()}</span>
                <span className={cx('rounded-md px-1 text-[9px] font-bold', d === selected ? 'bg-white/20 text-white' : DAY_TYPE_INFO[t].color)}>{DAY_TYPE_INFO[t].short}</span>
                <span className={cx('h-1.5 w-1.5 rounded-full', cls ? (d === selected ? 'bg-white' : 'bg-indigo-400') : 'bg-transparent')} title={cls ? 'Clase virtual' : undefined} />
              </button>
            )
          })}
        </div>
        <div className="mt-3 space-y-2">
          <Segmented value={type} onChange={setType} options={DAY_CYCLE.map((t) => ({ value: t, label: DAY_TYPE_INFO[t].label.toUpperCase() }))} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Esta semana: {counts.PRESENCIAL} presencial · {counts.VIRTUAL} virtual · {counts.LIBRE} libre
            {(counts.PRESENCIAL !== 4 || counts.VIRTUAL !== 2 || counts.LIBRE !== 1) && <span className="text-amber-600 dark:text-amber-400"> (tu patrón habitual es 4 · 2 · 1)</span>}
            <span className="ml-1 inline-flex items-center gap-1"><span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo-400" /> clase</span>
          </p>
          {day.typeSource === 'calendar' && <p className="flex items-center gap-1.5 text-xs text-sky-700 dark:text-sky-300"><CalendarSync size={14} /> Tipo de día tomado de tus turnos en Google Calendar. Si lo cambias aquí, tu elección manda.</p>}
          <GcalStatusLine />
        </div>
      </Card>

      <Card title={`Agenda recomendada · ${DAY_TYPE_INFO[type].label}`} icon={<Clock size={16} className="text-sage-600" />}>
        {withClass && <p className="mb-3 flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200"><GraduationCap size={16} /> Hoy tienes clase virtual de 8:00 am a 12:00 pm</p>}
        <ol className="relative space-y-3 border-l-2 border-sage-100 pl-4 dark:border-sage-800">
          {agendaFor(type, withClass, s.settings.stepsGoal).map((a) => (
            <li key={a.key} className="relative">
              <span className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-sage-600 ring-2 ring-sage-100 dark:bg-sage-900 dark:text-sage-300 dark:ring-sage-800">{KIND_ICON[a.kind]}</span>
              <div className="text-[11px] font-semibold text-sage-600 dark:text-sage-300">{a.time}</div>
              <div className="text-sm font-medium">{a.title}</div>
              {a.detail && <div className="text-xs text-slate-500 dark:text-slate-400">{a.detail}</div>}
            </li>
          ))}
        </ol>
        {type !== 'PRESENCIAL' && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-sage-50 p-3 dark:bg-sage-800/60">
            <div className="text-sm">
              <div className="font-semibold">{workoutToday ? '¡Entrenamiento hecho! 💪' : `Te toca: ${ROUTINES[next].name} · ${ROUTINES[next].focus}`}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{done.length}/3 sesiones de fuerza esta semana</div>
            </div>
            {!workoutToday && <Button onClick={() => navigate('entrenar')}>Entrenar <ArrowRight size={16} /></Button>}
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Checklist del día" icon={<Salad size={16} className="text-sage-600" />}>
          <div className="space-y-1">
            <Check checked={checklist.workout} onChange={toggle('workout')} icon={<Dumbbell size={18} />} label="Entrenamiento / movimiento del día"
              sub={workoutToday ? 'Registrado en Entrenar' : type === 'PRESENCIAL' ? 'Caminar y moverte en el trabajo cuenta' : 'Fuerza en casa o caminata'} />
            <Check checked={checklist.lunchPlate} onChange={toggle('lunchPlate')} icon={<Salad size={18} />} label="Almuerzo con regla del plato" sub="½ verdura · ¼ proteína · ¼ carbohidrato" />
            <Check checked={checklist.snack} onChange={toggle('snack')} icon={<Backpack size={18} />} label="Snack/táper de la tarde-noche" sub="Para no llegar con hambre extrema a las 10 pm" />
            <Check checked={checklist.noSugar} onChange={toggle('noSugar')} icon={<CupSoda size={18} />} label="Sin bebidas azucaradas" />
            {type === 'PRESENCIAL' && <Check checked={checklist.steps} onChange={toggle('steps')} icon={<Footprints size={18} />} label={`Meta de pasos (${s.settings.stepsGoal.toLocaleString('es')})`} />}
          </div>
          <div className="mt-3 rounded-xl bg-sky-50 p-3 dark:bg-sky-950/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-sky-800 dark:text-sky-200"><GlassWater size={18} /> Hidratación</div>
              <div className="flex items-center gap-2">
                <button aria-label="Quitar un vaso" onClick={() => water(-1)} className="rounded-lg bg-white p-1.5 text-sky-700 shadow-sm dark:bg-sky-900 dark:text-sky-200"><Minus size={16} /></button>
                <span className="w-16 text-center text-sm font-bold tabular-nums text-sky-800 dark:text-sky-100">{waterL} L</span>
                <button aria-label="Sumar un vaso" onClick={() => water(1)} className="rounded-lg bg-sky-500 p-1.5 text-white shadow-sm"><Plus size={16} /></button>
              </div>
            </div>
            <div className="mt-2 flex gap-1">
              {Array.from({ length: s.settings.waterGoalGlasses }, (_, i) => (
                <button key={i} aria-label={`${i + 1} vasos`} onClick={() => updateDay(selected, (d) => ({ ...d, water: i + 1 === d.water ? i : i + 1 }))}
                  className={cx('h-6 flex-1 rounded-md transition', i < day.water ? 'bg-sky-400' : 'bg-sky-100 dark:bg-sky-900/60', i === 5 && 'ring-1 ring-sky-300 ring-offset-1 dark:ring-offset-sky-950')} />
              ))}
            </div>
            <p className="mt-1 text-[11px] text-sky-700/80 dark:text-sky-300/80">{day.water} vasos de 250 ml · meta 1.5–2 L {day.water >= 6 && '✓'}</p>
          </div>
        </Card>
        <div className="space-y-2">
          <CaloriesSummary date={selected} compact />
          <Button variant="soft" className="w-full" onClick={() => navigate('comidas')}><Utensils size={16} /> Registrar comida o escanear foto</Button>
          <p className="px-1 text-center text-[11px] text-slate-500">Datos del {formatShort(selected)}</p>
        </div>
      </div>
    </div>
  )
}

function GcalStatusLine() {
  const s = useApp()
  const st = useGcalStatus()
  const g = s.settings.gcal
  if (!g.clientId) return null
  const connected = !!st.token && st.expiresAt > Date.now()
  const busy = st.phase === 'sincronizando' || st.phase === 'conectando'
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-sage-50 px-3 py-2 text-xs dark:bg-sage-800/50">
      <span className="flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-300">
        <CalendarSync size={14} className="shrink-0 text-sage-600" />
        <span className="truncate">
          {!connected ? 'Google Calendar: sesión cerrada' : busy ? 'Sincronizando…' : st.phase === 'error' ? st.message : g.lastSync ? `Google Calendar al día · ${new Date(g.lastSync).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : 'Google Calendar conectado'}
        </span>
      </span>
      {connected
        ? <button onClick={() => void syncNow()} disabled={busy || !g.targetCalendarId} className="flex shrink-0 items-center gap-1 font-semibold text-sage-700 disabled:opacity-50 dark:text-sage-200"><RefreshCw size={13} className={busy ? 'animate-spin' : ''} /> Sincronizar</button>
        : <button onClick={() => navigate('ajustes')} className="shrink-0 font-semibold text-sage-700 dark:text-sage-200">Conectar</button>}
    </div>
  )
}
