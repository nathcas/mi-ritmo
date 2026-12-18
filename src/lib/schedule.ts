import type { DayType, Settings, AppState } from './types'
import { fromISO, mondayIndex } from './dates'

export function hasClass(iso: string, s: Settings): boolean {
  if (!s.classStart || !s.classEnd) return false
  if (iso < s.classStart || iso > s.classEnd) return false
  return s.classDays.includes(fromISO(iso).getDay())
}

export function dayTypeFor(iso: string, state: Pick<AppState, 'days' | 'settings'>): DayType {
  return state.days[iso]?.type ?? state.settings.weekTemplate[mondayIndex(iso)]
}

export interface AgendaItem { time: string; title: string; detail?: string; kind: 'clase' | 'entreno' | 'comida' | 'trabajo' | 'descanso' | 'movimiento' }

export function agendaFor(type: DayType, withClass: boolean, stepsGoal: number): AgendaItem[] {
  const items: AgendaItem[] = []
  if (withClass) items.push({ time: '08:00 – 12:00', title: 'Clases virtuales', detail: 'Ten agua y un desayuno a mano antes de conectarte.', kind: 'clase' })

  if (type === 'VIRTUAL') {
    if (!withClass) items.push({ time: 'Mañana', title: 'Desayuno tranquilo', detail: 'Sin apuro: proteína + fruta.', kind: 'comida' })
    items.push({ time: '12:00 – 12:40', title: 'Fuerza en casa', detail: 'Calentamiento 5 min + rutina A, B o C (la que toque).', kind: 'entreno' })
    items.push({ time: '12:40 – 13:00', title: 'Almuerzo fresco en casa', detail: 'Arma el plato: ½ verduras, ¼ proteína, ¼ carbohidrato.', kind: 'comida' })
    items.push({ time: '13:00 – 22:00', title: 'Trabajo (virtual)', detail: 'Pausa activa de 2–3 min cada hora: estira o camina.', kind: 'trabajo' })
    items.push({ time: '18:00 – 20:00', title: 'Snack o cena ligera', detail: 'Que no llegues con hambre extrema a las 10 pm.', kind: 'comida' })
  } else if (type === 'PRESENCIAL') {
    if (!withClass) items.push({ time: 'Mañana', title: 'Prioriza tu descanso', detail: 'Duerme lo que necesites; no hace falta madrugar.', kind: 'descanso' })
    items.push({ time: '11:30 – 12:00', title: 'Prepara 2 tápers', detail: 'Almuerzo (regla del plato) + snack/cena para la tarde-noche.', kind: 'comida' })
    items.push({ time: '12:00', title: 'Sal de casa', detail: 'Lleva botella de agua y los 2 tápers.', kind: 'movimiento' })
    items.push({ time: '13:00 – 22:00', title: 'Trabajo (presencial)', detail: `Meta de pasos: ${stepsGoal.toLocaleString('es')} — usa escaleras y trayectos.`, kind: 'trabajo' })
    items.push({ time: '18:00 – 20:00', title: 'Táper 2: snack/cena', detail: 'Cómelo a tiempo para llegar sin hambre a casa.', kind: 'comida' })
  } else {
    items.push({ time: 'Mañana', title: 'Descanso sin alarma', detail: 'Desayuno con calma.', kind: 'descanso' })
    items.push({ time: 'Media mañana', title: '3.ª sesión de fuerza o caminata larga', detail: 'Rutina pendiente de la semana, o 45–60 min de caminata/cardio suave.', kind: 'entreno' })
    items.push({ time: 'Mediodía', title: 'Almuerzo en familia', detail: 'Regla del plato con lo que cocinó papá.', kind: 'comida' })
    items.push({ time: 'Tarde', title: 'Prepara la semana', detail: 'Revisa tus días presenciales y deja snacks listos.', kind: 'movimiento' })
  }
  return items
}

export const DAY_TYPE_INFO: Record<DayType, { label: string; short: string; color: string }> = {
  PRESENCIAL: { label: 'Presencial', short: 'PRE', color: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200' },
  VIRTUAL: { label: 'Virtual', short: 'VIR', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' },
  LIBRE: { label: 'Libre', short: 'LIB', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
}

export const DAY_CYCLE: DayType[] = ['PRESENCIAL', 'VIRTUAL', 'LIBRE']
