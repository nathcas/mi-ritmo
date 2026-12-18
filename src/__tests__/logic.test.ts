import { describe, it, expect } from 'vitest'
import { hasClass, dayTypeFor, agendaFor } from '../lib/schedule'
import { defaultState, normalize, currentWeight } from '../lib/store'
import { bmi, autoKcalGoal, kcalStatus, macroGoals, weeksTo } from '../lib/health'
import { weekStart, weekDates, addDays, toISO, mondayIndex } from '../lib/dates'
import { nextRoutine } from '../lib/routines'
import { parseEstimate, estimateMeal, totalOf } from '../services/vision'

const st = defaultState()

describe('fechas', () => {
  it('semana empieza el lunes', () => {
    expect(weekStart('2026-12-18')).toBe('2026-12-14') // viernes → lunes
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // domingo → lunes anterior
    expect(weekDates('2026-12-18')).toHaveLength(7)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(toISO(new Date(2027, 0, 4))).toBe('2027-01-04')
    expect(mondayIndex('2027-01-04')).toBe(0)
  })
})

describe('horario de clases (4 ene – 13 feb; lun, mar, jue, vie)', () => {
  it('detecta días con clase', () => {
    expect(hasClass('2027-01-04', st.settings)).toBe(true) // lunes
    expect(hasClass('2027-01-05', st.settings)).toBe(true) // martes
    expect(hasClass('2027-01-06', st.settings)).toBe(false) // miércoles libre
    expect(hasClass('2027-01-07', st.settings)).toBe(true) // jueves
    expect(hasClass('2027-02-12', st.settings)).toBe(true) // viernes
    expect(hasClass('2027-01-09', st.settings)).toBe(false) // sábado
    expect(hasClass('2027-02-15', st.settings)).toBe(false) // después del fin
    expect(hasClass('2026-12-21', st.settings)).toBe(false) // antes del inicio
  })
  it('agenda virtual incluye fuerza 12:00–12:40 y clase', () => {
    const a = agendaFor('VIRTUAL', true, 8000)
    expect(a[0].kind).toBe('clase')
    expect(a.some((x) => x.time === '12:00 – 12:40' && x.kind === 'entreno')).toBe(true)
  })
  it('agenda presencial recuerda 2 tápers y salida a las 12', () => {
    const a = agendaFor('PRESENCIAL', false, 8000)
    expect(a.some((x) => /2 tápers/.test(x.title))).toBe(true)
    expect(a.some((x) => x.time === '12:00')).toBe(true)
  })
  it('usa plantilla 4-2-1 salvo que el día se marque a mano', () => {
    const counts = weekDates('2026-12-14').map((d) => dayTypeFor(d, st))
    expect(counts.filter((t) => t === 'PRESENCIAL')).toHaveLength(4)
    expect(counts.filter((t) => t === 'VIRTUAL')).toHaveLength(2)
    expect(counts.filter((t) => t === 'LIBRE')).toHaveLength(1)
    const s2 = { ...st, days: { '2026-12-14': { type: 'LIBRE' as const, checklist: { workout: false, lunchPlate: false, snack: false, noSugar: false, steps: false }, water: 0 } } }
    expect(dayTypeFor('2026-12-14', s2)).toBe('LIBRE')
  })
})

describe('salud y calorías', () => {
  it('IMC con 60 kg y 1.54 m', () => { expect(bmi(60, 1.54)).toBeCloseTo(25.3, 1) })
  it('meta automática moderada y ≥1200', () => {
    const g = autoKcalGoal(st.profile, 60)
    expect(g).toBeGreaterThanOrEqual(1200)
    expect(g).toBeLessThan(1600)
    expect(autoKcalGoal({ ...st.profile, activity: 1.2 }, 44)).toBe(1200)
  })
  it('estado de color', () => {
    expect(kcalStatus(1000, 1400)).toBe('ok')
    expect(kcalStatus(1300, 1400)).toBe('cerca')
    expect(kcalStatus(1500, 1400)).toBe('sobre')
  })
  it('macros suman aprox. la meta', () => {
    const m = macroGoals(1400)
    expect(m.protein * 4 + m.carbs * 4 + m.fat * 9).toBeGreaterThan(1380)
  })
  it('semanas a ritmo sostenible', () => { expect(weeksTo(4, 0.5)).toBe(8) })
  it('peso actual = último registro', () => {
    const s = { ...st, measurements: [{ id: '1', date: '2027-01-01', weight: 59 }, { id: '2', date: '2027-01-08', weight: 58.4 }, { id: '3', date: '2027-01-09', waist: 70 }] }
    expect(currentWeight(s)).toBe(58.4)
  })
})

describe('rutinas', () => {
  it('sugiere la pendiente de la semana', () => {
    expect(nextRoutine([])).toBe('A')
    expect(nextRoutine(['A'])).toBe('B')
    expect(nextRoutine(['A', 'C'])).toBe('B')
    expect(nextRoutine([], 'B')).toBe('C')
    expect(nextRoutine(['A', 'B', 'C'], 'C')).toBe('A')
  })
})

describe('respuesta de la IA', () => {
  it('parsea JSON con bloque de código y texto extra', () => {
    const txt = 'Aquí está:\n```json\n{"dish":"Arroz con pollo","items":[{"name":"Arroz","portion":"1 taza","kcal":"200","protein":4,"carbs":44,"fat":0.5},{"name":"Pollo","portion":"120 g","kcal":250,"protein":28,"carbs":0,"fat":15}],"disclaimer":"aprox"}\n```'
    const r = parseEstimate(txt)
    expect(r.dish).toBe('Arroz con pollo')
    expect(r.items).toHaveLength(2)
    expect(r.items[0].kcal).toBe(200)
    expect(r.total.kcal).toBe(450) // total calculado si falta
  })
  it('falla con texto sin JSON', () => { expect(() => parseEstimate('no sé')).toThrow() })
  it('modo demo devuelve estimación coherente', async () => {
    const r = await estimateMeal('x', { provider: 'demo' })
    expect(r.items.length).toBeGreaterThan(0)
    expect(r.total.kcal).toBe(totalOf(r.items).kcal)
    expect(r.disclaimer).toMatch(/aproximada/)
  })
  it('sin API key avisa', async () => {
    await expect(estimateMeal('x', { provider: 'anthropic' })).rejects.toThrow(/API key/)
  })
})

describe('backup', () => {
  it('normaliza backups parciales', () => {
    const n = normalize({ foods: [{ id: 'a' }], settings: { theme: 'oscuro' } })
    expect(n.foods).toHaveLength(1)
    expect(n.settings.theme).toBe('oscuro')
    expect(n.settings.weekTemplate).toHaveLength(7)
    expect(n.profile.heightM).toBe(1.54)
    expect(normalize(null).snacks.length).toBeGreaterThan(0)
  })
})
