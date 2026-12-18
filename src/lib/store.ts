import { useSyncExternalStore } from 'react'
import type { AppState, DayLog, Checklist, GcalSettings } from './types'

const KEY = 'miritmo:v1'

export const DEFAULT_SNACKS = [
  'Yogur griego + fruta picada',
  'Huevos duros (2) + tomate cherry',
  'Wrap de atún o pollo con palta',
  'Puñado de frutos secos (30 g)',
  'Fruta + queso fresco',
]

export const DEFAULT_GCAL: GcalSettings = {
  clientId: '',
  targetCalendarId: '',
  sourceCalendarId: '',
  kinds: ['entreno', 'comida', 'movimiento'],
  weeksAhead: 1,
  keywords: { PRESENCIAL: 'presencial, oficina', VIRTUAL: 'virtual, remoto, home office', LIBRE: 'libre, descanso' },
  autoSync: true,
}

export function defaultState(): AppState {
  return {
    version: 1,
    profile: { heightM: 1.54, startWeightKg: 60, age: 25, activity: 1.375, goals: [56, 52, 48, 44] },
    settings: {
      theme: 'sistema',
      provider: 'demo',
      apiKeys: {},
      models: {},
      kcalGoalMode: 'auto',
      kcalGoalManual: 1400,
      stepsGoal: 8000,
      waterGoalGlasses: 8,
      classStart: '2027-01-04',
      classEnd: '2027-02-13',
      classDays: [1, 2, 4, 5],
      // Lun … Dom: 4 presenciales, 2 virtuales, 1 libre (ajustable cada semana)
      weekTemplate: ['VIRTUAL', 'PRESENCIAL', 'PRESENCIAL', 'VIRTUAL', 'PRESENCIAL', 'PRESENCIAL', 'LIBRE'],
      gcal: { ...DEFAULT_GCAL, keywords: { ...DEFAULT_GCAL.keywords } },
    },
    days: {},
    foods: [],
    plates: [],
    snacks: [...DEFAULT_SNACKS],
    workouts: [],
    measurements: [],
  }
}

/** Mezcla un estado importado/guardado con los valores por defecto (tolera versiones parciales). */
export function normalize(raw: unknown): AppState {
  const d = defaultState()
  if (!raw || typeof raw !== 'object') return d
  const r = raw as Partial<AppState>
  return {
    ...d,
    ...r,
    version: 1,
    profile: { ...d.profile, ...(r.profile ?? {}) },
    settings: {
      ...d.settings,
      ...(r.settings ?? {}),
      apiKeys: { ...(r.settings?.apiKeys ?? {}) },
      models: { ...(r.settings?.models ?? {}) },
      gcal: {
        ...d.settings.gcal,
        ...(r.settings?.gcal ?? {}),
        keywords: { ...d.settings.gcal.keywords, ...(r.settings?.gcal?.keywords ?? {}) },
      },
    },
    days: r.days ?? {},
    foods: Array.isArray(r.foods) ? r.foods : [],
    plates: Array.isArray(r.plates) ? r.plates : [],
    snacks: Array.isArray(r.snacks) ? r.snacks : d.snacks,
    workouts: Array.isArray(r.workouts) ? r.workouts : [],
    measurements: Array.isArray(r.measurements) ? r.measurements : [],
  }
}

function load(): AppState {
  try {
    const s = localStorage.getItem(KEY)
    return s ? normalize(JSON.parse(s)) : defaultState()
  } catch {
    return defaultState()
  }
}

let state: AppState = typeof localStorage !== 'undefined' ? load() : defaultState()
const listeners = new Set<() => void>()

export function getState() { return state }

export function setState(updater: (s: AppState) => AppState) {
  state = updater(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { console.error('No se pudo guardar', e) }
  listeners.forEach((l) => l())
}

export function replaceState(next: AppState) { setState(() => normalize(next)) }

const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }

/** Estado completo de la app (referencia inmutable: cambia sólo cuando hay cambios). */
export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState)
}

export const EMPTY_CHECKLIST: Checklist = { workout: false, lunchPlate: false, snack: false, noSugar: false, steps: false }

export function emptyDay(): DayLog { return { checklist: { ...EMPTY_CHECKLIST }, water: 0 } }

export function updateDay(iso: string, fn: (d: DayLog) => DayLog) {
  setState((s) => {
    const cur = s.days[iso] ?? emptyDay()
    return { ...s, days: { ...s.days, [iso]: fn({ ...cur, checklist: { ...EMPTY_CHECKLIST, ...cur.checklist } }) } }
  })
}

/** Peso más reciente registrado (o el inicial). */
export function currentWeight(s: AppState): number {
  const w = [...s.measurements].filter((m) => m.weight).sort((a, b) => a.date.localeCompare(b.date))
  return w.length ? (w[w.length - 1].weight as number) : s.profile.startWeightKg
}
