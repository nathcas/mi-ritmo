export type DayType = 'PRESENCIAL' | 'VIRTUAL' | 'LIBRE'
export type Moment = 'desayuno' | 'almuerzo' | 'snack' | 'cena' | 'bebidas'
export type RoutineId = 'A' | 'B' | 'C'
export type Provider = 'demo' | 'anthropic' | 'openai' | 'gemini'
export type Theme = 'sistema' | 'claro' | 'oscuro'

export interface Profile {
  heightM: number
  startWeightKg: number
  age: number
  activity: number // factor de actividad (1.2 – 1.55)
  goals: number[] // metas intermedias + final, en kg
}

export interface Settings {
  theme: Theme
  provider: Provider
  apiKeys: Partial<Record<Exclude<Provider, 'demo'>, string>>
  models: Partial<Record<Exclude<Provider, 'demo'>, string>>
  kcalGoalMode: 'auto' | 'manual'
  kcalGoalManual: number
  stepsGoal: number
  waterGoalGlasses: number // vasos de 250 ml
  classStart: string // YYYY-MM-DD
  classEnd: string
  classDays: number[] // 0=dom … 6=sáb
  weekTemplate: DayType[] // índice 0=lunes … 6=domingo
}

export interface Checklist {
  workout: boolean
  lunchPlate: boolean
  snack: boolean
  noSugar: boolean
  steps: boolean
}

export interface DayLog {
  type?: DayType // si no existe, se usa la plantilla semanal
  checklist: Checklist
  water: number // vasos
}

export interface FoodItem {
  name: string
  portion: string
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface FoodEntry {
  id: string
  date: string
  time: string // HH:MM
  moment: Moment
  name: string
  items: FoodItem[]
  kcal: number
  protein: number
  carbs: number
  fat: number
  source: 'foto' | 'manual'
}

export interface PlateLog {
  id: string
  date: string
  moment: 'almuerzo' | 'cena'
  text: string
  veg: boolean
  protein: boolean
  carb: boolean
}

export interface SetLog { reps: string; weight: string; done: boolean }

export interface WorkoutSession {
  id: string
  date: string
  routine: RoutineId
  warmup: boolean
  sets: Record<string, SetLog[]>
  notes: string
  completed: boolean
}

export interface Measurement {
  id: string
  date: string
  weight?: number
  waist?: number
  hip?: number
}

export interface AppState {
  version: 1
  profile: Profile
  settings: Settings
  days: Record<string, DayLog>
  foods: FoodEntry[]
  plates: PlateLog[]
  snacks: string[]
  workouts: WorkoutSession[]
  measurements: Measurement[]
}
