import { useEffect, useState } from 'react'
import { CalendarSync, Link2, Unlink, RefreshCw, Trash2, Loader2, Copy, ChevronDown } from 'lucide-react'
import { useApp, setState } from '../lib/store'
import type { GcalSettings, SyncKind, DayType } from '../lib/types'
import { KIND_LABELS, syncRange } from '../services/gcal'
import { useGcalStatus, connect, disconnect, syncNow, removeAllEvents, loadCalendars, isConnected } from '../services/gcalAuth'
import { formatShort } from '../lib/dates'
import { DAY_TYPE_INFO } from '../lib/schedule'
import { Card, Button, cx } from './ui'

const setG = (p: Partial<GcalSettings>) => setState((s) => ({ ...s, settings: { ...s.settings, gcal: { ...s.settings.gcal, ...p } } }))
const KINDS: SyncKind[] = ['entreno', 'comida', 'movimiento', 'clase', 'trabajo']

export function GoogleCalendarCard() {
  const s = useApp()
  const g = s.settings.gcal
  const st = useGcalStatus()
  const connected = !!st.token && st.expiresAt > Date.now()
  const [clientId, setClientId] = useState(g.clientId)
  const busy = st.phase === 'conectando' || st.phase === 'sincronizando'
  const writable = st.calendars.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer')
  const range = syncRange(g.weeksAhead)

  useEffect(() => { if (isConnected() && !st.calendars.length) void loadCalendars() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const doConnect = () => { setG({ clientId: clientId.trim() }); connect(clientId).catch(() => {}) }
  const toggleKind = (k: SyncKind) => setG({ kinds: g.kinds.includes(k) ? g.kinds.filter((x) => x !== k) : [...g.kinds, k] })

  return (
    <Card title="Google Calendar" icon={<CalendarSync size={16} className="text-sage-600" />} className="lg:col-span-2"
      action={connected ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">Conectado</span>
        : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-sage-800 dark:text-slate-300">Sin conectar</span>}>
      <p className="mb-3 text-xs text-slate-500">
        Envía tu agenda recomendada a Google Calendar y, si quieres, lee tus turnos para marcar cada día como presencial, virtual o libre.
        Mi Ritmo sólo crea, cambia o borra sus propios eventos.
      </p>

      {!connected && (
        <div className="space-y-3">
          <SetupGuide />
          <div>
            <label className="label" htmlFor="gcid">Client ID de Google (OAuth, aplicación web)</label>
            <input id="gcid" className="field font-mono text-xs" placeholder="1234567890-abc….apps.googleusercontent.com" value={clientId} onChange={(e) => setClientId(e.target.value)} />
          </div>
          <Button onClick={doConnect} disabled={busy || !clientId.trim()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} Conectar con Google</Button>
        </div>
      )}

      {connected && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="gtarget">Guardar eventos en</label>
              <select id="gtarget" className="field" value={g.targetCalendarId} onChange={(e) => setG({ targetCalendarId: e.target.value })}>
                <option value="">— Elige un calendario —</option>
                {writable.map((c) => <option key={c.id} value={c.id}>{c.summary}{c.primary ? ' (principal)' : ''}</option>)}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">Tip: crea en Google Calendar un calendario llamado "Mi Ritmo" para poder ocultarlo o cambiarle el color.</p>
            </div>
            <div>
              <span className="label">Qué enviar</span>
              <div className="flex flex-wrap gap-1.5">
                {KINDS.map((k) => (
                  <button key={k} onClick={() => toggleKind(k)} aria-pressed={g.kinds.includes(k)}
                    className={cx('rounded-full px-3 py-1 text-xs font-semibold ring-1 transition', g.kinds.includes(k) ? 'bg-sage-600 text-white ring-sage-600' : 'bg-white text-slate-600 ring-sage-200 dark:bg-sage-900 dark:text-slate-300 dark:ring-sage-700')}>
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="gweeks">Período</label>
              <select id="gweeks" className="field" value={g.weeksAhead} onChange={(e) => setG({ weeksAhead: Number(e.target.value) })}>
                {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n === 0 ? 'Sólo esta semana' : `Esta semana + ${n} ${n === 1 ? 'siguiente' : 'siguientes'}`}</option>)}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">Del {formatShort(range.from)} al {formatShort(range.to)}.</p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="gsource">Leer mis turnos desde</label>
              <select id="gsource" className="field" value={g.sourceCalendarId} onChange={(e) => setG({ sourceCalendarId: e.target.value })}>
                <option value="">No leer turnos</option>
                {st.calendars.map((c) => <option key={c.id} value={c.id}>{c.summary}{c.primary ? ' (principal)' : ''}</option>)}
              </select>
            </div>
            {g.sourceCalendarId && (
              <div className="space-y-2 rounded-xl bg-sage-50 p-3 dark:bg-sage-800/50">
                <p className="text-[11px] text-slate-500">Si un evento contiene estas palabras (separadas por comas), ese día se marca así. Lo que marques a mano en "Hoy" siempre tiene prioridad.</p>
                {(['PRESENCIAL', 'VIRTUAL', 'LIBRE'] as DayType[]).map((t) => (
                  <div key={t} className="flex items-center gap-2">
                    <span className={cx('w-24 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-bold', DAY_TYPE_INFO[t].color)}>{t}</span>
                    <input aria-label={`Palabras clave ${t}`} className="field !py-1.5 text-sm" value={g.keywords[t]} onChange={(e) => setG({ keywords: { ...g.keywords, [t]: e.target.value } })} />
                  </div>
                ))}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={g.autoSync} onChange={(e) => setG({ autoSync: e.target.checked })} />
              Sincronizar automáticamente al hacer cambios
            </label>
          </div>

          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button onClick={() => void syncNow()} disabled={busy || !g.targetCalendarId}>{busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Sincronizar ahora</Button>
            <Button variant="soft" onClick={() => { if (confirm('¿Quitar del calendario todos los eventos creados por Mi Ritmo?')) void removeAllEvents() }} disabled={busy || !g.targetCalendarId}><Trash2 size={16} /> Quitar eventos de Mi Ritmo</Button>
            <Button variant="ghost" onClick={disconnect}><Unlink size={16} /> Desconectar</Button>
          </div>
        </div>
      )}

      {st.message && (
        <p role="status" className={cx('mt-3 rounded-xl p-2.5 text-xs', st.phase === 'error' ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300' : 'bg-sage-50 text-sage-800 dark:bg-sage-800/50 dark:text-sage-100')}>
          {st.message}
        </p>
      )}
      {g.lastSync && <p className="mt-1 text-[11px] text-slate-400">Última sincronización: {new Date(g.lastSync).toLocaleString('es')}</p>}
    </Card>
  )
}

function SetupGuide() {
  const origin = window.location.origin
  const [copied, setCopied] = useState(false)
  return (
    <details className="group rounded-xl bg-sky-50 p-3 text-xs text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
        Cómo obtener el Client ID (una sola vez, ~10 min) <ChevronDown size={16} className="transition group-open:rotate-180" />
      </summary>
      <ol className="mt-2 list-decimal space-y-1.5 pl-4">
        <li>Entra a <a className="underline" href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">console.cloud.google.com</a> y crea un proyecto (ej. "Mi Ritmo").</li>
        <li>En <a className="underline" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noreferrer">Biblioteca de APIs</a>, habilita <b>Google Calendar API</b>.</li>
        <li>En <b>Google Auth Platform → Branding</b>, configura la app: nombre "Mi Ritmo" y tu correo de soporte.</li>
        <li>En <b>Audience</b>, deja el tipo <b>External</b>, en modo <b>Testing</b>, y agrega tu Gmail en <b>Test users</b>.</li>
        <li>En <b>Clients → Create client</b>: tipo <b>Web application</b>. En <b>Authorized JavaScript origins</b> agrega:
          <span className="mt-1 flex items-center gap-2">
            <code className="rounded bg-white px-1.5 py-0.5 dark:bg-sky-900">{origin}</code>
            <button className="inline-flex items-center gap-1 underline" onClick={() => { navigator.clipboard?.writeText(origin); setCopied(true) }}><Copy size={12} />{copied ? 'Copiado' : 'Copiar'}</button>
          </span>
          No hace falta ninguna "redirect URI".</li>
        <li>Copia el <b>Client ID</b> y pégalo abajo. No es secreto.</li>
        <li>Al conectar, Google dirá que la app "no está verificada": es normal porque es tuya. Toca <b>Continuar</b> y marca los permisos de Calendar.</li>
      </ol>
    </details>
  )
}
