/** Inicio de sesión con Google Identity Services (token en el navegador, sin servidor). */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { getState, setState, useApp } from '../lib/store'
import { SCOPES, createClient, runSync, removeAll, GcalAuthError, type SyncResult, type GCalendar } from './gcal'

declare global { interface Window { google?: any } }

const TOKEN_KEY = 'miritmo:gcal-token'
const GIS_SRC = 'https://accounts.google.com/gsi/client'

export interface GcalStatus {
  token: string | null
  expiresAt: number
  phase: 'idle' | 'conectando' | 'sincronizando' | 'ok' | 'error'
  message: string
  result?: SyncResult
  calendars: GCalendar[]
}

function readToken(): { token: string | null; expiresAt: number } {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
    if (t && t.expiresAt > Date.now() + 30_000) return t
  } catch { /* nada */ }
  return { token: null, expiresAt: 0 }
}

let status: GcalStatus = { ...readToken(), phase: 'idle', message: '', calendars: [] }
const listeners = new Set<() => void>()
function set(p: Partial<GcalStatus>) { status = { ...status, ...p }; listeners.forEach((l) => l()) }
export const getGcalStatus = () => status

export function useGcalStatus(): GcalStatus {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, getGcalStatus)
}

export const isConnected = () => !!status.token && status.expiresAt > Date.now() + 30_000

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = GIS_SRC; s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('No se pudo cargar el inicio de sesión de Google. ¿Tienes conexión?'))
    document.head.appendChild(s)
  })
}

/** Abre la ventana de Google para autorizar. Debe llamarse desde un toque/clic. */
export async function connect(clientId: string): Promise<void> {
  if (!clientId.trim()) throw new Error('Falta el Client ID de Google.')
  set({ phase: 'conectando', message: 'Abriendo Google…' })
  try {
    await loadGis()
    const resp = await new Promise<any>((resolve, reject) => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: SCOPES,
        callback: (r: any) => (r.error ? reject(new Error(r.error_description || r.error)) : resolve(r)),
        error_callback: (e: any) => reject(new Error(e?.type === 'popup_closed' ? 'Cerraste la ventana de Google.' : e?.message || 'No se pudo abrir la ventana de Google (¿bloqueador de ventanas?).')),
      })
      client.requestAccessToken({ prompt: '' })
    })
    if (!window.google.accounts.oauth2.hasGrantedAllScopes(resp, ...SCOPES.split(' '))) {
      throw new Error('Faltan permisos: marca las casillas de Calendar en la ventana de Google.')
    }
    const t = { token: resp.access_token as string, expiresAt: Date.now() + Number(resp.expires_in || 3600) * 1000 }
    localStorage.setItem(TOKEN_KEY, JSON.stringify(t))
    set({ ...t, phase: 'idle', message: 'Conectado a Google Calendar.' })
    await loadCalendars()
  } catch (e) {
    set({ phase: 'error', message: e instanceof Error ? e.message : String(e) })
    throw e
  }
}

export function disconnect() {
  const tok = status.token
  if (tok) try { window.google?.accounts?.oauth2?.revoke(tok, () => {}) } catch { /* nada */ }
  localStorage.removeItem(TOKEN_KEY)
  set({ token: null, expiresAt: 0, phase: 'idle', message: 'Desconectado de Google.', calendars: [], result: undefined })
}

function expired() {
  localStorage.removeItem(TOKEN_KEY)
  set({ token: null, expiresAt: 0, phase: 'error', message: 'La sesión de Google expiró (dura ~1 hora). Toca "Conectar" para seguir sincronizando.' })
}

async function withClient<T>(fn: (c: ReturnType<typeof createClient>) => Promise<T>): Promise<T | undefined> {
  if (!isConnected()) { expired(); return }
  try { return await fn(createClient(status.token!)) }
  catch (e) {
    if (e instanceof GcalAuthError) expired()
    else set({ phase: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}

export async function loadCalendars() {
  await withClient(async (c) => {
    const calendars = await c.calendars()
    set({ calendars })
    // Por defecto: escribir en el calendario principal.
    const g = getState().settings.gcal
    if (!g.targetCalendarId) {
      const primary = calendars.find((x) => x.primary)
      if (primary) setState((s) => ({ ...s, settings: { ...s.settings, gcal: { ...s.settings.gcal, targetCalendarId: primary.id } } }))
    }
  })
}

let running: Promise<void> | null = null
let again = false

/** Sincroniza ahora (si ya hay una en curso, programa otra al terminar). */
export function syncNow(): Promise<void> {
  if (running) { again = true; return running }
  running = (async () => {
    set({ phase: 'sincronizando', message: 'Sincronizando con Google Calendar…' })
    const r = await withClient((c) => runSync(c, getState, (s) => setState(() => s)))
    if (r) {
      setState((s) => ({ ...s, settings: { ...s.settings, gcal: { ...s.settings.gcal, lastSync: new Date().toISOString() } } }))
      set({ phase: 'ok', result: r, message: summary(r) })
    }
  })().finally(() => {
    running = null
    if (again) { again = false; void syncNow() }
  })
  return running
}

export async function removeAllEvents(): Promise<void> {
  const cal = getState().settings.gcal.targetCalendarId
  if (!cal) return
  // Apaga la sincronización automática (si no, el próximo cambio los volvería a crear) y espera la que esté en curso.
  setState((s) => ({ ...s, settings: { ...s.settings, gcal: { ...s.settings.gcal, autoSync: false } } }))
  again = false
  if (running) await running.catch(() => {})
  set({ phase: 'sincronizando', message: 'Quitando eventos de Mi Ritmo…' })
  const n = await withClient((c) => removeAll(c, cal))
  if (n !== undefined) set({ phase: 'ok', result: undefined, message: `Se quitaron ${n} eventos de Mi Ritmo del calendario. La sincronización automática quedó desactivada.` })
}

export function summary(r: SyncResult): string {
  const parts = [r.created && `${r.created} creados`, r.updated && `${r.updated} actualizados`, r.deleted && `${r.deleted} quitados`].filter(Boolean)
  const cal = r.daysFromCalendar ? ` · ${r.daysFromCalendar} ${r.daysFromCalendar === 1 ? 'día leído' : 'días leídos'} de tus turnos` : ''
  return `Sincronizado: ${parts.length ? parts.join(', ') : 'sin cambios'}${r.unchanged ? ` (${r.unchanged} ya estaban al día)` : ''}${cal}.`
}

/** Sincroniza sola al abrir la app y cuando cambian días u opciones (con espera de 2.5 s). */
export function useAutoSync() {
  const s = useApp()
  const g = s.settings.gcal
  const key = JSON.stringify([s.days, s.settings.weekTemplate, s.settings.classStart, s.settings.classEnd, s.settings.classDays, s.settings.stepsGoal,
    g.targetCalendarId, g.sourceCalendarId, g.kinds, g.weeksAhead, g.keywords])
  const first = useRef(true)
  useEffect(() => {
    if (!g.autoSync || !g.targetCalendarId || !isConnected()) return
    const t = setTimeout(() => { void syncNow() }, first.current ? 800 : 2500)
    first.current = false
    return () => clearTimeout(t)
  }, [key, g.autoSync]) // eslint-disable-line react-hooks/exhaustive-deps
}
