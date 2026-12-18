import type { Profile, Settings, FoodEntry } from './types'

export function bmi(weightKg: number, heightM: number): number {
  return weightKg / (heightM * heightM)
}

export function bmiLabel(v: number): string {
  if (v < 18.5) return 'Bajo peso'
  if (v < 25) return 'Rango saludable'
  if (v < 30) return 'Sobrepeso'
  return 'Obesidad'
}

/** Metabolismo basal (Mifflin-St Jeor, mujer). */
export function bmr(weightKg: number, heightM: number, age: number): number {
  return 10 * weightKg + 6.25 * heightM * 100 - 5 * age - 161
}

/**
 * Meta calórica de referencia: gasto estimado menos un déficit moderado (~400 kcal),
 * que equivale a ~0.4–0.5 kg/semana. Nunca por debajo de 1200 kcal.
 */
export function autoKcalGoal(profile: Profile, currentWeight: number): number {
  const tdee = bmr(currentWeight, profile.heightM, profile.age) * profile.activity
  const goal = Math.max(1200, tdee - 400)
  return Math.round(goal / 10) * 10
}

export function kcalGoal(profile: Profile, settings: Settings, currentWeight: number): number {
  return settings.kcalGoalMode === 'manual' && settings.kcalGoalManual > 0
    ? settings.kcalGoalManual
    : autoKcalGoal(profile, currentWeight)
}

/** Reparto de macros de referencia: 30% proteína, 40% carbohidratos, 30% grasas. */
export function macroGoals(kcal: number) {
  return {
    protein: Math.round((kcal * 0.3) / 4),
    carbs: Math.round((kcal * 0.4) / 4),
    fat: Math.round((kcal * 0.3) / 9),
  }
}

export function sumFoods(foods: FoodEntry[]) {
  return foods.reduce(
    (a, f) => ({ kcal: a.kcal + f.kcal, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export type KcalStatus = 'ok' | 'cerca' | 'sobre'

/** Verde hasta el 90 %, ámbar entre 90 % y 100 %, rojo suave si se supera. */
export function kcalStatus(consumed: number, goal: number): KcalStatus {
  if (consumed > goal) return 'sobre'
  if (consumed >= goal * 0.9) return 'cerca'
  return 'ok'
}

/** Semanas estimadas para bajar `kg` a un ritmo dado (kg/semana). */
export function weeksTo(kg: number, rate = 0.5): number {
  return Math.max(0, Math.ceil(kg / rate))
}
