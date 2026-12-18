import { describe, it, expect } from 'vitest'
import { defaultState } from '../lib/store'
import type { AppState } from '../lib/types'
import { eventId, planEvents, diffEvents, classifyShifts, applyShifts, runSync, removeAll, syncRange, eventDates, type GEvent, type GcalClient } from '../services/gcal'

const TODAY = '2027-01-06' // miércoles; semana del lunes 4 de enero (con clases)
const base = (): AppState => {
  const s = defaultState()
  s.settings.gcal = { ...s.settings.gcal, targetCalendarId: 'primary', weeksAhead: 0 }
  return s
}

/** Google Calendar falso en memoria. */
function fakeClient(shiftEvents: GEvent[] = []) {
  const store = new Map<string, GEvent>()
  const calls: string[] = []
  const gone = (status: number) => Object.assign(new Error(String(status)), { status })
  const client: GcalClient = {
    calendars: async () => [{ id: 'primary', summary: 'Yo', primary: true, accessRole: 'owner' }],
    events: async () => shiftEvents,
    ownEvents: async () => [...store.values()],
    insert: async (_c, e) => { calls.push('insert'); if (store.has(e.id) || e.id.startsWith('dead')) throw gone(409); store.set(e.id, e); return e },
    update: async (_c, e) => { calls.push('update'); store.set(e.id, e); return e },
    remove: async (_c, id) => { calls.push('delete'); if (!store.delete(id)) throw gone(410) },
  }
  return { client, store, calls }
}

describe('ids y planificación', () => {
  it('ids válidos para Google (base32hex) y deterministas', () => {
    const id = eventId('2027-01-04', 'fuerza')
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/)
    expect(eventId('2027-01-04', 'fuerza')).toBe(id)
    expect(eventId('2027-01-04', 'snack')).not.toBe(id)
  })
  it('rango: semana actual + N', () => {
    expect(syncRange(0, TODAY)).toEqual({ from: '2027-01-04', to: '2027-01-10' })
    expect(syncRange(1, TODAY).to).toBe('2027-01-17')
  })
  it('lunes virtual: fuerza 12:00–12:40 y almuerzo; sin clases/trabajo por defecto', () => {
    const ev = planEvents(base(), { from: '2027-01-04', to: '2027-01-04' }, 'America/Lima')
    expect(ev.map((e) => e.summary)).toEqual(['Fuerza en casa', 'Almuerzo fresco en casa', 'Snack o cena ligera'])
    expect(ev[0].start).toEqual({ dateTime: '2027-01-04T12:00:00', timeZone: 'America/Lima' })
    expect(ev[0].end.dateTime).toBe('2027-01-04T12:40:00')
    expect(ev[0].extendedProperties?.private?.miritmo).toBe('1')
    expect(ev[0].reminders?.overrides?.[0].minutes).toBe(10)
  })
  it('respeta qué tipos se envían', () => {
    const s = base(); s.settings.gcal.kinds = ['clase', 'trabajo']
    const ev = planEvents(s, { from: '2027-01-04', to: '2027-01-04' })
    expect(ev.map((e) => e.summary)).toEqual(['Clases virtuales', 'Trabajo (virtual)'])
  })
  it('martes presencial: tápers y salida a las 12', () => {
    const ev = planEvents(base(), { from: '2027-01-05', to: '2027-01-05' })
    expect(ev.map((e) => e.summary)).toEqual(['Prepara 2 tápers', 'Sal de casa', 'Táper 2: snack/cena'])
  })
})

describe('diferencias', () => {
  it('crea, actualiza, borra y deja igual', () => {
    const desired = planEvents(base(), { from: '2027-01-04', to: '2027-01-04' })
    const old = { ...desired[1], extendedProperties: { private: { miritmo: '1', sig: 'viejo' } } }
    const stale: GEvent = { id: 'miritmoXX', start: {}, end: {}, extendedProperties: { private: { miritmo: '1' } } }
    const { ops, unchanged } = diffEvents(desired, [desired[0], old, stale])
    expect(unchanged).toBe(1)
    expect(ops.map((o) => o.op).sort()).toEqual(['delete', 'insert', 'update'])
  })
})

describe('lectura de turnos', () => {
  const range = { from: '2027-01-04', to: '2027-01-10' }
  const kw = defaultState().settings.gcal.keywords
  it('clasifica por palabras clave sin importar tildes/mayúsculas', () => {
    const ev: GEvent[] = [
      { id: '1', summary: 'Turno PRESENCIAL', start: { dateTime: '2027-01-04T13:00:00-05:00' }, end: { dateTime: '2027-01-04T22:00:00-05:00' } },
      { id: '2', summary: 'Trabajo remoto', start: { date: '2027-01-05' }, end: { date: '2027-01-07' } }, // todo el día, 2 días
      { id: '3', summary: 'Día LIBRE 🎉', start: { date: '2027-01-09' }, end: { date: '2027-01-10' } },
      { id: '4', summary: 'Cumpleaños', start: { date: '2027-01-08' }, end: { date: '2027-01-09' } },
      { id: '5', summary: 'Fuerza en casa', start: { date: '2027-01-08' }, end: { date: '2027-01-09' }, extendedProperties: { private: { miritmo: '1' } } },
    ]
    expect(classifyShifts(ev, { ...kw, LIBRE: 'líbre' }, range)).toEqual({ '2027-01-04': 'PRESENCIAL', '2027-01-05': 'VIRTUAL', '2027-01-06': 'VIRTUAL', '2027-01-09': 'LIBRE' })
  })
  it('si un día tiene dos turnos, gana presencial', () => {
    const ev: GEvent[] = [
      { id: '1', summary: 'virtual', start: { date: '2027-01-04' }, end: { date: '2027-01-05' } },
      { id: '2', summary: 'oficina', start: { date: '2027-01-04' }, end: { date: '2027-01-05' } },
    ]
    expect(classifyShifts(ev, kw, range)['2027-01-04']).toBe('PRESENCIAL')
  })
  it('eventDates de todo el día excluye la fecha final', () => {
    expect(eventDates({ id: 'x', start: { date: '2027-01-05' }, end: { date: '2027-01-07' } })).toEqual(['2027-01-05', '2027-01-06'])
  })
  it('lo manual manda; lo que viene del calendario se revierte si desaparece', () => {
    const s = base()
    s.days['2027-01-04'] = { type: 'LIBRE', typeSource: 'manual', checklist: { workout: true, lunchPlate: false, snack: false, noSugar: false, steps: false }, water: 3 }
    const r1 = applyShifts(s, { '2027-01-04': 'PRESENCIAL', '2027-01-05': 'VIRTUAL' }, range)
    expect(r1.state.days['2027-01-04'].type).toBe('LIBRE')
    expect(r1.state.days['2027-01-05']).toMatchObject({ type: 'VIRTUAL', typeSource: 'calendar' })
    expect(r1.changed).toBe(1)
    expect(applyShifts(r1.state, { '2027-01-05': 'VIRTUAL' }, range).state).toBe(r1.state) // sin cambios → mismo objeto
    const r3 = applyShifts(r1.state, {}, range)
    expect(r3.state.days['2027-01-05'].type).toBeUndefined()
  })
})

describe('sincronización completa', () => {
  it('crea la semana, es idempotente y reacciona a cambios', async () => {
    let s = base()
    const { client, store, calls } = fakeClient()
    const r1 = await runSync(client, () => s, (n) => { s = n }, TODAY)
    expect(r1.created).toBe(store.size)
    expect(store.size).toBeGreaterThan(10)
    calls.length = 0
    const r2 = await runSync(client, () => s, (n) => { s = n }, TODAY)
    expect(r2).toMatchObject({ created: 0, updated: 0, deleted: 0 })
    expect(calls).toEqual([])
    // Lunes pasa de VIRTUAL a PRESENCIAL: se quitan fuerza/almuerzo/snack y entran tápers/salida/táper 2
    s = { ...s, days: { ...s.days, '2027-01-04': { type: 'PRESENCIAL', typeSource: 'manual', checklist: { workout: false, lunchPlate: false, snack: false, noSugar: false, steps: false }, water: 0 } } }
    const r3 = await runSync(client, () => s, (n) => { s = n }, TODAY)
    expect(r3.deleted).toBe(3)
    expect(r3.created).toBe(3)
    expect([...store.values()].some((e) => e.summary === 'Sal de casa' && e.start.dateTime === '2027-01-04T12:00:00')).toBe(true)
  })
  it('lee turnos antes de escribir', async () => {
    let s = base(); s.settings.gcal.sourceCalendarId = 'turnos'
    const { client, store } = fakeClient([{ id: 't', summary: 'Libre', start: { date: '2027-01-05' }, end: { date: '2027-01-06' } }])
    const r = await runSync(client, () => s, (n) => { s = n }, TODAY)
    expect(r.daysFromCalendar).toBe(1)
    expect(s.days['2027-01-05'].type).toBe('LIBRE')
    expect([...store.values()].some((e) => e.summary?.startsWith('3.ª sesión') && e.start.dateTime?.startsWith('2027-01-05'))).toBe(true)
  })
  it('exige calendario de destino', async () => {
    const s = base(); s.settings.gcal.targetCalendarId = ''
    await expect(runSync(fakeClient().client, () => s, () => {}, TODAY)).rejects.toThrow(/calendario/)
  })
  it('quitar todo', async () => {
    let s = base()
    const { client, store } = fakeClient()
    await runSync(client, () => s, (n) => { s = n }, TODAY)
    const n = await removeAll(client, 'primary')
    expect(n).toBeGreaterThan(0)
    expect(store.size).toBe(0)
  })
})
