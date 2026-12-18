import { useRef, useState } from 'react'
import { KeyRound, Flame, User, CalendarDays, Palette, Download, Upload, Eye, EyeOff, RotateCcw, ShieldCheck } from 'lucide-react'
import { useApp, setState, replaceState, defaultState, currentWeight, normalize } from '../lib/store'
import { autoKcalGoal, bmr } from '../lib/health'
import { todayISO } from '../lib/dates'
import { DAY_CYCLE, DAY_TYPE_INFO } from '../lib/schedule'
import { DEFAULT_MODELS, PROVIDER_LABELS } from '../services/vision'
import type { Provider, Settings as S, Profile, Theme, DayType } from '../lib/types'
import { Card, Button, Segmented, cx } from '../components/ui'
import { GoogleCalendarCard } from '../components/GoogleCalendarCard'

const setSettings = (p: Partial<S>) => setState((s) => ({ ...s, settings: { ...s.settings, ...p } }))
const setProfile = (p: Partial<Profile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...p } }))
const num = (v: string, fallback = 0) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : fallback }

export function applyTheme(t: Theme) {
  const dark = t === 'oscuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

export default function Settings() {
  const s = useApp()
  const { settings: st, profile: pf } = s
  const [showKey, setShowKey] = useState(false)
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const w = currentWeight(s)
  const auto = autoKcalGoal(pf, w)
  const prov = st.provider

  const exportJSON = () => {
    const data = { ...s, settings: { ...s.settings, apiKeys: {} } } // la API key no se exporta
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `mi-ritmo-backup-${todayISO()}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    setMsg('Backup descargado ✓ (sin tu API key, por seguridad)')
  }
  const importJSON = async (f?: File) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (!data || typeof data !== 'object' || !('profile' in data || 'foods' in data)) throw new Error()
      if (!confirm('Esto reemplazará todos tus datos actuales por los del backup. ¿Continuar?')) return
      const next = normalize(data)
      next.settings.apiKeys = { ...s.settings.apiKeys, ...next.settings.apiKeys }
      replaceState(next); applyTheme(next.settings.theme)
      setMsg('Backup importado correctamente ✓')
    } catch { setMsg('El archivo no es un backup válido de Mi Ritmo.') }
    finally { if (fileRef.current) fileRef.current.value = '' }
  }

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-sage-600 dark:text-sage-300">Ajustes</p>
        <h1 className="text-2xl font-bold">Configuración</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Escáner de comida con IA" icon={<KeyRound size={16} className="text-sage-600" />}>
          <label className="label" htmlFor="provider">Proveedor</label>
          <select id="provider" className="field" value={prov} onChange={(e) => setSettings({ provider: e.target.value as Provider })}>
            {(Object.keys(PROVIDER_LABELS) as Provider[]).map((p) => <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>)}
          </select>
          {prov === 'demo' ? (
            <p className="mt-2 text-xs text-slate-500">El modo demo devuelve resultados simulados para probar la interfaz sin gastar nada.</p>
          ) : (
            <div className="mt-3 space-y-3">
              <div>
                <label className="label" htmlFor="apikey">API key de {PROVIDER_LABELS[prov]}</label>
                <div className="flex gap-2">
                  <input id="apikey" type={showKey ? 'text' : 'password'} autoComplete="off" className="field font-mono" placeholder="Pega aquí tu API key"
                    value={st.apiKeys[prov] ?? ''} onChange={(e) => setSettings({ apiKeys: { ...st.apiKeys, [prov]: e.target.value.trim() } })} />
                  <Button variant="soft" aria-label={showKey ? 'Ocultar' : 'Mostrar'} onClick={() => setShowKey(!showKey)}>{showKey ? <EyeOff size={16} /> : <Eye size={16} />}</Button>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="model">Modelo (opcional)</label>
                <input id="model" className="field font-mono" placeholder={DEFAULT_MODELS[prov]} value={st.models[prov] ?? ''} onChange={(e) => setSettings({ models: { ...st.models, [prov]: e.target.value.trim() } })} />
              </div>
              <p className="flex gap-2 text-xs text-slate-500"><ShieldCheck size={16} className="shrink-0 text-sage-600" /> La key se guarda sólo en este dispositivo (localStorage) y se envía directamente al proveedor. No se incluye en los backups.</p>
            </div>
          )}
        </Card>

        <GoogleCalendarCard />

        <Card title="Meta calórica diaria" icon={<Flame size={16} className="text-sage-600" />}>
          <Segmented value={st.kcalGoalMode} onChange={(v) => setSettings({ kcalGoalMode: v })} options={[{ value: 'auto', label: 'Automática' }, { value: 'manual', label: 'Manual' }]} />
          {st.kcalGoalMode === 'auto' ? (
            <div className="mt-3 rounded-xl bg-sage-50 p-3 text-sm dark:bg-sage-800/50">
              <div className="text-2xl font-bold">{auto} kcal</div>
              <p className="text-xs text-slate-500">Metabolismo basal ≈ {Math.round(bmr(w, pf.heightM, pf.age))} kcal × actividad {pf.activity} − ~400 kcal de déficit moderado (mínimo 1200). Se recalcula con tu último peso.</p>
            </div>
          ) : (
            <div className="mt-3">
              <label className="label" htmlFor="kcal">kcal por día</label>
              <input id="kcal" inputMode="numeric" className="field" value={st.kcalGoalManual || ''} onChange={(e) => setSettings({ kcalGoalManual: Math.round(num(e.target.value)) })} />
              <p className="mt-1 text-xs text-slate-500">Referencia automática: {auto} kcal.</p>
            </div>
          )}
        </Card>

        <Card title="Perfil" icon={<User size={16} className="text-sage-600" />}>
          <div className="grid grid-cols-2 gap-2">
            <Field id="h" label="Estatura (m)" value={pf.heightM} onChange={(v) => setProfile({ heightM: num(v, pf.heightM) })} />
            <Field id="sw" label="Peso inicial (kg)" value={pf.startWeightKg} onChange={(v) => setProfile({ startWeightKg: num(v, pf.startWeightKg) })} />
            <Field id="age" label="Edad" value={pf.age} onChange={(v) => setProfile({ age: Math.round(num(v, pf.age)) })} />
            <div>
              <label className="label" htmlFor="act">Actividad</label>
              <select id="act" className="field" value={pf.activity} onChange={(e) => setProfile({ activity: Number(e.target.value) })}>
                <option value={1.2}>Sedentaria (1.2)</option>
                <option value={1.375}>Ligera (1.375)</option>
                <option value={1.55}>Moderada (1.55)</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="label" htmlFor="goals">Metas intermedias y final (kg, separadas por coma)</label>
              <input id="goals" className="field" defaultValue={pf.goals.join(', ')} key={pf.goals.join()}
                onBlur={(e) => { const g = e.target.value.split(',').map((x) => num(x, NaN)).filter((x) => x > 0).sort((a, b) => b - a); if (g.length) setProfile({ goals: g }) }} />
            </div>
          </div>
        </Card>

        <Card title="Horario y hábitos" icon={<CalendarDays size={16} className="text-sage-600" />}>
          <span className="label">Plantilla semanal (se usa si no marcas el día a mano)</span>
          <div className="grid grid-cols-7 gap-1">
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => {
              const t = st.weekTemplate[i]
              const cycle = () => { const next = [...st.weekTemplate] as DayType[]; next[i] = DAY_CYCLE[(DAY_CYCLE.indexOf(t) + 1) % 3]; setSettings({ weekTemplate: next }) }
              return (
                <button key={d} onClick={cycle} className={cx('rounded-lg py-1.5 text-center text-[10px] font-bold', DAY_TYPE_INFO[t].color)}>
                  <div className="text-xs">{d}</div>{DAY_TYPE_INFO[t].short}
                </button>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Toca un día para alternar Presencial → Virtual → Libre.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div><label className="label" htmlFor="cs">Clases desde</label><input id="cs" type="date" className="field" value={st.classStart} onChange={(e) => setSettings({ classStart: e.target.value })} /></div>
            <div><label className="label" htmlFor="ce">Clases hasta</label><input id="ce" type="date" className="field" value={st.classEnd} onChange={(e) => setSettings({ classEnd: e.target.value })} /></div>
            <Field id="steps" label="Meta de pasos" value={st.stepsGoal} onChange={(v) => setSettings({ stepsGoal: Math.round(num(v, st.stepsGoal)) })} />
            <Field id="water" label="Vasos de agua (250 ml)" value={st.waterGoalGlasses} onChange={(v) => setSettings({ waterGoalGlasses: Math.min(12, Math.max(4, Math.round(num(v, 8)))) })} />
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Clases: Lun, Mar, Jue y Vie de 8:00 am a 12:00 pm.</p>
        </Card>

        <Card title="Apariencia" icon={<Palette size={16} className="text-sage-600" />}>
          <Segmented value={st.theme} onChange={(t) => { setSettings({ theme: t }); applyTheme(t) }}
            options={[{ value: 'sistema', label: 'Sistema' }, { value: 'claro', label: 'Claro' }, { value: 'oscuro', label: 'Oscuro' }]} />
        </Card>

        <Card title="Copia de seguridad" icon={<Download size={16} className="text-sage-600" />}>
          <p className="mb-3 text-xs text-slate-500">Tus datos viven en este dispositivo. Descarga un backup JSON de vez en cuando para no perderlos.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportJSON}><Download size={16} /> Exportar JSON</Button>
            <Button variant="soft" onClick={() => fileRef.current?.click()}><Upload size={16} /> Importar JSON</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" data-testid="import-input" onChange={(e) => importJSON(e.target.files?.[0])} />
            <Button variant="danger" onClick={() => { if (confirm('¿Borrar TODOS los datos y volver a los valores iniciales? Esta acción no se puede deshacer.')) { replaceState(defaultState()); applyTheme('sistema'); setMsg('Datos reiniciados.') } }}><RotateCcw size={16} /> Reiniciar</Button>
          </div>
          {msg && <p className="mt-2 text-xs font-medium text-sage-700 dark:text-sage-300" role="status">{msg}</p>}
        </Card>
      </div>
      <p className="pb-4 text-center text-[11px] text-slate-400">Mi Ritmo v1.0 · funciona sin conexión · los datos no salen de tu dispositivo</p>
    </div>
  )
}

function Field({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} inputMode="decimal" className="field" defaultValue={value} key={value} onBlur={(e) => onChange(e.target.value)} />
    </div>
  )
}
