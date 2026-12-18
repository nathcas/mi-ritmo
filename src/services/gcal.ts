/**
 * Sincronización con Google Calendar (sin servidor).
 * - Escribe la agenda recomendada como eventos marcados con extendedProperties.private.miritmo = "1".
 *   Sólo se crean, actualizan o borran eventos con esa marca: nunca se tocan tus otros eventos.
 * - Lee un calendario de turnos y, por palabras clave, marca cada día como PRESENCIAL / VIRTUAL / LIBRE
 *   (lo que marcaste a mano en la app siempre tiene prioridad).
 */
import type { AppState, DayType, GcalSettings, SyncKind } from '../lib/types'
import { addDays, weekStart, fromISO, toISO, todayISO } from '../lib/dates'
import { agendaFor, dayTypeFor, hasClass } from '../lib/schedule'
import { emptyDay } from '../lib/store'

export const API = 'https://www.googleapis.com/calendar/v3'
export const SCOPES = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly'

export const KIND_LABELS: Record<SyncKind, string> = {
  entreno: 'Entrenamientos',
  comida: 'Comidas y tápers',
  movimiento: 'Salida de casa',
  clase: 'Clases virtuales',
  trabajo: 'Turno de trabajo (13–22 h)',
  descanso: 'Descanso',
}
const COLORS: Partial<Record<SyncKind, string>> = { entreno: '10', comida: '5', movimiento: '2', clase: '9', trabajo: '8' }
const REMIND: Partial<Record<SyncKind, number>> = { entreno: 10, movimiento: 15, comida: 10 }

export interface GEvent {
  id: string
  status?: string
  summary?: string
  description?: string
  start: { date?: string; dateTime?: string; timeZone?: string }
  end: { date?: string; dateTime?: string; timeZone?: string }
  colorId?: string
  reminders?: { useDefault: boolean; overrides?: { method: string; minutes: number }[] }
  extendedProperties?: { private?: Record<string, string> }
}

export interface GCalendar { id: string; summary: string; primary?: boolean; accessRole: string; backgroundColor?: string }

export interface Range { from: string; to: string } // ambos inclusive (YYYY-MM-DD)

export function syncRange(weeksAhead: number, today = todayISO()): Range {
  const from = weekStart(today)
  return { from, to: addDays(from, 7 * (weeksAhead + 1) - 1) }
}

export function datesIn(r: Range): string[] {
  const out: string[] = []
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push(d)
  return out
}

const hex = (s: string) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join('')
/** Id determinista válido para Google (base32hex: 0-9 y a-v). */
export const eventId = (date: string, key: string) => `miritmo${date.replaceAll('-', '')}${hex(key)}`

function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

/** Eventos que deberían existir en el calendario para el rango dado. */
export function planEvents(state: AppState, range: Range, tz = localTimeZone()): GEvent[] {
  const { kinds } = state.settings.gcal
  const events: GEvent[] = []
  for (const date of datesIn(range)) {
    const type = dayTypeFor(date, state)
    for (const a of agendaFor(type, hasClass(date, state.settings), state.settings.stepsGoal)) {
      if (!a.start || !a.end || !kinds.includes(a.kind)) continue
      const body: GEvent = {
        id: eventId(date, a.key),
        summary: a.title,
        description: `${a.detail ?? ''}\n\nDía ${type.toLowerCase()} · creado por Mi Ritmo`.trim(),
        start: { dateTime: `${date}T${a.start}:00`, timeZone: tz },
        end: { dateTime: `${date}T${a.end}:00`, timeZone: tz },
        colorId: COLORS[a.kind],
        reminders: REMIND[a.kind] ? { useDefault: false, overrides: [{ method: 'popup', minutes: REMIND[a.kind]! }] } : { useDefault: false, overrides: [] },
      }
      const sig = hash(JSON.stringify([body.summary, body.description, body.start, body.end, body.colorId, body.reminders]))
      events.push({ ...body, extendedProperties: { private: { miritmo: '1', sig } } })
    }
  }
  return events
}

export interface SyncOp { op: 'insert' | 'update' | 'delete'; id: string; event?: GEvent }

/** Compara lo deseado con lo que ya existe (sólo eventos de Mi Ritmo). */
export function diffEvents(desired: GEvent[], existing: GEvent[]): { ops: SyncOp[]; unchanged: number } {
  const have = new Map(existing.filter((e) => e.status !== 'cancelled').map((e) => [e.id, e]))
  const ops: SyncOp[] = []
  let unchanged = 0
  for (const ev of desired) {
    const cur = have.get(ev.id)
    if (!cur) ops.push({ op: 'insert', id: ev.id, event: ev })
    else if (cur.extendedProperties?.private?.sig !== ev.extendedProperties?.private?.sig) ops.push({ op: 'update', id: ev.id, event: ev })
    else unchanged++
    have.delete(ev.id)
  }
  for (const id of have.keys()) ops.push({ op: 'delete', id })
  return { ops, unchanged }
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const PRIORITY: DayType[] = ['PRESENCIAL', 'VIRTUAL', 'LIBRE']

/** Fechas (YYYY-MM-DD) que ocupa un evento. */
export function eventDates(e: GEvent): string[] {
  if (e.start.date) {
    const out: string[] = []
    const end = e.end.date ?? addDays(e.start.date, 1)
    for (let d = e.start.date; d < end; d = addDays(d, 1)) out.push(d)
    return out
  }
  if (e.start.dateTime) return [toISO(new Date(e.start.dateTime))]
  return []
}

/** Tipo de día según los eventos de turnos y las palabras clave. */
export function classifyShifts(events: GEvent[], keywords: GcalSettings['keywords'], range: Range): Record<string, DayType> {
  const kw = Object.fromEntries(PRIORITY.map((t) => [t, keywords[t].split(',').map((k) => norm(k.trim())).filter(Boolean)])) as Record<DayType, string[]>
  const found: Record<string, DayType[]> = {}
  for (const e of events) {
    if (e.status === 'cancelled' || e.extendedProperties?.private?.miritmo) continue
    const text = norm(e.summary ?? '')
    const t = PRIORITY.find((p) => kw[p].some((k) => text.includes(k)))
    if (!t) continue
    for (const d of eventDates(e)) if (d >= range.from && d <= range.to) (found[d] ??= []).push(t)
  }
  return Object.fromEntries(Object.entries(found).map(([d, ts]) => [d, PRIORITY.find((p) => ts.includes(p))!]))
}

/** Aplica los turnos leídos sin pisar lo marcado a mano. Devuelve el mismo objeto si no hay cambios. */
export function applyShifts(state: AppState, shifts: Record<string, DayType>, range: Range): { state: AppState; changed: number } {
  let days = state.days
  let changed = 0
  for (const d of datesIn(range)) {
    const cur = days[d]
    if (cur?.typeSource === 'manual') continue
    const t = shifts[d]
    if (t && (cur?.type !== t || cur?.typeSource !== 'calendar')) {
      days = { ...days, [d]: { ...(cur ?? emptyDay()), type: t, typeSource: 'calendar' } }
      changed++
    } else if (!t && cur?.typeSource === 'calendar') {
      const { type: _t, typeSource: _s, ...rest } = cur
      days = { ...days, [d]: rest }
      changed++
    }
  }
  return { state: changed ? { ...state, days } : state, changed }
}

// ───────────── Cliente HTTP ─────────────

export class GcalAuthError extends Error {}

export function createClient(token: string, fetchImpl: typeof fetch = (...a) => fetch(...a)) {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetchImpl(API + path, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 401) throw new GcalAuthError('La sesión de Google expiró. Vuelve a conectar.')
    if (!res.ok) {
      let msg = `${res.status}`
      try { const j = await res.json(); msg = j?.error?.message || msg } catch { /* sin cuerpo */ }
      const err = new Error(res.status === 403 ? `Google rechazó la solicitud: ${msg}. Revisa que la API de Calendar esté habilitada y que diste los permisos.` : `Error de Google Calendar: ${msg}`)
      ;(err as any).status = res.status
      throw err
    }
    return res.status === 204 ? (undefined as T) : res.json()
  }
  const enc = encodeURIComponent

  async function listAll(calendarId: string, params: Record<string, string>): Promise<GEvent[]> {
    const out: GEvent[] = []
    let pageToken = ''
    do {
      const q = new URLSearchParams({ ...params, singleEvents: 'true', maxResults: '2500', ...(pageToken ? { pageToken } : {}) })
      const r = await call<{ items?: GEvent[]; nextPageToken?: string }>('GET', `/calendars/${enc(calendarId)}/events?${q}`)
      out.push(...(r.items ?? []))
      pageToken = r.nextPageToken ?? ''
    } while (pageToken)
    return out
  }

  return {
    async calendars(): Promise<GCalendar[]> {
      const r = await call<{ items?: GCalendar[] }>('GET', '/users/me/calendarList?minAccessRole=reader')
      return r.items ?? []
    },
    events: (calendarId: string, r: Range) => listAll(calendarId, rangeParams(r)),
    ownEvents: (calendarId: string, r?: Range) => listAll(calendarId, { privateExtendedProperty: 'miritmo=1', ...(r ? rangeParams(r) : {}) }),
    insert: (calendarId: string, e: GEvent) => call<GEvent>('POST', `/calendars/${enc(calendarId)}/events`, e),
    update: (calendarId: string, e: GEvent) => call<GEvent>('PUT', `/calendars/${enc(calendarId)}/events/${enc(e.id)}`, { ...e, status: 'confirmed' }),
    remove: (calendarId: string, id: string) => call<void>('DELETE', `/calendars/${enc(calendarId)}/events/${enc(id)}`),
  }
}
export type GcalClient = ReturnType<typeof createClient>

function rangeParams(r: Range) {
  return { timeMin: fromISO(r.from).toISOString(), timeMax: fromISO(addDays(r.to, 1)).toISOString() }
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const queue = [...items]
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => { while (queue.length) await fn(queue.shift()!) }))
}

export interface SyncResult { created: number; updated: number; deleted: number; unchanged: number; daysFromCalendar: number; range: Range }

/** Sincronización completa: lee turnos (opcional) y luego escribe la agenda. */
export async function runSync(client: GcalClient, get: () => AppState, apply: (s: AppState) => void, today = todayISO()): Promise<SyncResult> {
  const g = get().settings.gcal
  if (!g.targetCalendarId) throw new Error('Elige primero el calendario donde se guardarán los eventos.')
  const range = syncRange(g.weeksAhead, today)
  let daysFromCalendar = 0

  if (g.sourceCalendarId) {
    const shifts = classifyShifts(await client.events(g.sourceCalendarId, range), g.keywords, range)
    const r = applyShifts(get(), shifts, range)
    if (r.changed) apply(r.state)
    daysFromCalendar = Object.keys(shifts).length
  }

  const desired = planEvents(get(), range)
  const existing = await client.ownEvents(g.targetCalendarId, range)
  const { ops, unchanged } = diffEvents(desired, existing)
  const res: SyncResult = { created: 0, updated: 0, deleted: 0, unchanged, daysFromCalendar, range }
  await pool(ops, 4, async (o) => {
    if (o.op === 'delete') { await client.remove(g.targetCalendarId, o.id).catch(ignoreGone); res.deleted++ }
    else if (o.op === 'update') { await client.update(g.targetCalendarId, o.event!); res.updated++ }
    else {
      try { await client.insert(g.targetCalendarId, o.event!) }
      catch (e) {
        // Un evento borrado antes conserva su id: se "revive" actualizándolo.
        if ((e as any).status === 409) await client.update(g.targetCalendarId, o.event!)
        else throw e
      }
      res.created++
    }
  })
  return res
}

function ignoreGone(e: unknown) { if ((e as any)?.status !== 404 && (e as any)?.status !== 410) throw e }

/** Borra todos los eventos creados por Mi Ritmo en el calendario indicado. */
export async function removeAll(client: GcalClient, calendarId: string): Promise<number> {
  const own = (await client.ownEvents(calendarId)).filter((e) => e.status !== 'cancelled')
  await pool(own, 4, (e) => client.remove(calendarId, e.id).catch(ignoreGone))
  return own.length
}
