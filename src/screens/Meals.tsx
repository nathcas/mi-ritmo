import { useRef, useState } from 'react'
import { Camera, ImagePlus, PencilLine, ChevronLeft, ChevronRight, Pencil, Trash2, Loader2, Salad, Backpack, Plus, X, Check as CheckIcon, Sparkles, NotebookPen } from 'lucide-react'
import { useApp, setState, updateDay } from '../lib/store'
import { todayISO, addDays, formatLong, nowTime, uid } from '../lib/dates'
import { estimateMeal, fileToBase64Jpeg, PROVIDER_LABELS } from '../services/vision'
import { QUICK_FOODS } from '../lib/quickFoods'
import type { FoodEntry, PlateLog } from '../lib/types'
import { Card, Button, Modal, cx } from '../components/ui'
import { CaloriesSummary, useDayCalories } from '../components/CaloriesSummary'
import { FoodEditor, MOMENTS, momentForNow } from '../components/FoodEditor'
import { navigate } from '../lib/nav'

type Editing = { entry: FoodEntry; photo?: string; disclaimer?: string; isNew: boolean } | null

export default function Meals() {
  const s = useApp()
  const [date, setDate] = useState(todayISO())
  const { foods } = useDayCalories(date)
  const [editing, setEditing] = useState<Editing>(null)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const [quickOpen, setQuickOpen] = useState(false)
  const camRef = useRef<HTMLInputElement>(null)
  const galRef = useRef<HTMLInputElement>(null)

  const blank = (): FoodEntry => ({ id: uid(), date, time: nowTime(), moment: momentForNow(), name: '', items: [], kcal: 0, protein: 0, carbs: 0, fat: 0, source: 'manual' })

  const onFile = async (file?: File) => {
    if (!file) return
    setError(''); setScanning(true)
    try {
      const { base64, dataUrl } = await fileToBase64Jpeg(file)
      const p = s.settings.provider
      const est = await estimateMeal(base64, { provider: p, apiKey: p === 'demo' ? undefined : s.settings.apiKeys[p], model: p === 'demo' ? undefined : s.settings.models[p] })
      setEditing({ entry: { ...blank(), name: est.dish, items: est.items, source: 'foto' }, photo: dataUrl, disclaimer: est.disclaimer, isNew: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo analizar la foto.')
    } finally {
      setScanning(false)
      if (camRef.current) camRef.current.value = ''
      if (galRef.current) galRef.current.value = ''
    }
  }

  const saveEntry = (e: FoodEntry) => {
    setState((st) => ({ ...st, foods: st.foods.some((f) => f.id === e.id) ? st.foods.map((f) => (f.id === e.id ? e : f)) : [...st.foods, e] }))
    setEditing(null)
  }
  const removeEntry = (id: string) => { if (confirm('¿Eliminar esta entrada?')) setState((st) => ({ ...st, foods: st.foods.filter((f) => f.id !== id) })) }

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-sage-600 dark:text-sage-300">Comidas y calorías</p>
          <h1 className="text-2xl font-bold">{date === todayISO() ? 'Hoy' : formatLong(date)}</h1>
        </div>
        <div className="flex items-center gap-1">
          <button aria-label="Día anterior" onClick={() => setDate(addDays(date, -1))} className="rounded-lg p-2 hover:bg-sage-100 dark:hover:bg-sage-800"><ChevronLeft size={18} /></button>
          <button aria-label="Día siguiente" onClick={() => setDate(addDays(date, 1))} className="rounded-lg p-2 hover:bg-sage-100 dark:hover:bg-sage-800"><ChevronRight size={18} /></button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <CaloriesSummary date={date} />
          <Card title="Agregar comida" icon={<Sparkles size={16} className="text-sage-600" />}>
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="camera-input" />
            <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="gallery-input" />
            <div className="grid grid-cols-3 gap-2">
              <ActionTile icon={<Camera size={22} />} label="Tomar foto" onClick={() => camRef.current?.click()} disabled={scanning} />
              <ActionTile icon={<ImagePlus size={22} />} label="Galería" onClick={() => galRef.current?.click()} disabled={scanning} />
              <ActionTile icon={<PencilLine size={22} />} label="Manual" onClick={() => setQuickOpen(true)} disabled={scanning} />
            </div>
            {scanning && <p className="mt-3 flex items-center gap-2 text-sm text-sage-700 dark:text-sage-200"><Loader2 size={16} className="animate-spin" /> Analizando la foto…</p>}
            {error && <p className="mt-3 rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
            <p className="mt-3 text-[11px] text-slate-500">
              Análisis con: <b>{PROVIDER_LABELS[s.settings.provider]}</b> · <button className="underline" onClick={() => navigate('ajustes')}>cambiar en Ajustes</button>.
              Las calorías por foto son siempre una estimación aproximada.
            </p>
          </Card>
        </div>

        <Card title="Registro del día" icon={<NotebookPen size={16} className="text-sage-600" />}>
          {foods.length === 0 && <p className="mb-2 text-sm text-slate-500">Todavía no registraste comidas este día.</p>}
          <div className="space-y-3">
            {MOMENTS.map((m) => {
              const list = foods.filter((f) => f.moment === m.value).sort((a, b) => a.time.localeCompare(b.time))
              const kcal = list.reduce((a, f) => a + f.kcal, 0)
              return (
                <div key={m.value}>
                  <div className="flex items-center justify-between border-b border-sage-100 pb-1 dark:border-sage-800">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{m.label}</span>
                    <span className="text-xs font-semibold tabular-nums text-sage-700 dark:text-sage-300">{kcal} kcal</span>
                  </div>
                  {list.map((f) => (
                    <div key={f.id} className="flex items-center gap-2 py-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{f.name} {f.source === 'foto' && <Camera size={12} className="inline text-slate-400" />}</div>
                        <div className="text-[11px] text-slate-500">{f.time} · P {Math.round(f.protein)} · C {Math.round(f.carbs)} · G {Math.round(f.fat)} g</div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{f.kcal}</span>
                      <button aria-label={`Editar ${f.name}`} onClick={() => setEditing({ entry: f, isNew: false })} className="rounded-lg p-1.5 text-slate-400 hover:bg-sage-100 hover:text-sage-700 dark:hover:bg-sage-800"><Pencil size={15} /></button>
                      <button aria-label={`Eliminar ${f.name}`} onClick={() => removeEntry(f.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PlateGuide date={date} />
        <SnackList date={date} />
      </div>

      <Modal open={quickOpen} onClose={() => setQuickOpen(false)} title="Registro manual rápido">
        <p className="mb-3 text-sm text-slate-500">Toca una referencia para editarla antes de guardar, o crea una entrada en blanco.</p>
        <div className="grid grid-cols-2 gap-2">
          {QUICK_FOODS.map((q) => (
            <button key={q.name} onClick={() => { setQuickOpen(false); setEditing({ entry: { ...blank(), name: q.name, items: [{ ...q }] }, isNew: true }) }}
              className="rounded-xl bg-sage-50 p-2.5 text-left hover:bg-sage-100 dark:bg-sage-800/60 dark:hover:bg-sage-800">
              <div className="text-sm font-medium">{q.name}</div>
              <div className="text-[11px] text-slate-500">{q.portion} · {q.kcal} kcal</div>
            </button>
          ))}
        </div>
        <Button variant="soft" className="mt-3 w-full" onClick={() => { setQuickOpen(false); setEditing({ entry: blank(), isNew: true }) }}><Plus size={16} /> Entrada en blanco</Button>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.isNew ? (editing.photo ? 'Resultado del escaneo' : 'Nueva comida') : 'Editar comida'}>
        {editing && <FoodEditor key={editing.entry.id} initial={editing.entry} photo={editing.photo} disclaimer={editing.disclaimer} onSave={saveEntry} onCancel={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}

function ActionTile({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="flex flex-col items-center gap-1.5 rounded-2xl bg-sage-50 py-4 text-sage-700 transition hover:bg-sage-100 disabled:opacity-50 dark:bg-sage-800/60 dark:text-sage-100 dark:hover:bg-sage-800">
      {icon}<span className="text-xs font-semibold">{label}</span>
    </button>
  )
}

function PlateIllustration() {
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label="Plato: mitad verduras, un cuarto proteína, un cuarto carbohidrato">
      <circle cx="60" cy="60" r="58" className="fill-slate-100 dark:fill-sage-800" />
      <path d="M60 60 L60 8 A52 52 0 0 0 60 112 Z" fill="#86c29a" />
      <path d="M60 60 L60 8 A52 52 0 0 1 112 60 Z" fill="#f2a07b" />
      <path d="M60 60 L112 60 A52 52 0 0 1 60 112 Z" fill="#f3cf72" />
      <text x="33" y="64" fontSize="9" textAnchor="middle" fill="#1f3d2c" fontWeight="700">½ Verdura</text>
      <text x="82" y="44" fontSize="8" textAnchor="middle" fill="#5a2a14" fontWeight="700">¼ Prot.</text>
      <text x="82" y="84" fontSize="8" textAnchor="middle" fill="#5a4210" fontWeight="700">¼ Carb.</text>
    </svg>
  )
}

function PlateGuide({ date }: { date: string }) {
  const s = useApp()
  const [moment, setMoment] = useState<'almuerzo' | 'cena'>('almuerzo')
  const [text, setText] = useState('')
  const [parts, setParts] = useState({ veg: false, protein: false, carb: false })
  const logs = s.plates.filter((p) => p.date === date)

  const save = () => {
    if (!text.trim()) return
    const log: PlateLog = { id: uid(), date, moment, text: text.trim(), ...parts }
    setState((st) => ({ ...st, plates: [...st.plates, log] }))
    if (moment === 'almuerzo' && parts.veg && parts.protein && parts.carb) updateDay(date, (d) => ({ ...d, checklist: { ...d.checklist, lunchPlate: true } }))
    setText(''); setParts({ veg: false, protein: false, carb: false })
  }
  const PARTS = [
    { k: 'veg' as const, label: '½ Verduras', hint: 'ensalada, verduras cocidas, sopa de verduras' },
    { k: 'protein' as const, label: '¼ Proteína', hint: 'pollo, pescado, huevo, carne, menestras' },
    { k: 'carb' as const, label: '¼ Carbohidrato', hint: 'arroz, papa, camote, fideos, choclo' },
  ]

  return (
    <Card title="Regla del plato para la comida de casa" icon={<Salad size={16} className="text-sage-600" />}>
      <div className="flex items-center gap-4">
        <PlateIllustration />
        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          <li>1. Sirve primero <b>la mitad</b> de verduras de lo que cocinó papá.</li>
          <li>2. Agrega <b>un cuarto</b> de proteína (palma de la mano).</li>
          <li>3. Completa con <b>un cuarto</b> de carbohidrato (puño cerrado).</li>
          <li>4. Agua o refresco sin azúcar para acompañar.</li>
        </ul>
      </div>
      <div className="mt-4 space-y-2 rounded-xl bg-sage-50 p-3 dark:bg-sage-800/50">
        <div className="flex gap-2">
          {(['almuerzo', 'cena'] as const).map((m) => (
            <button key={m} onClick={() => setMoment(m)} className={cx('rounded-lg px-3 py-1 text-xs font-semibold capitalize', moment === m ? 'bg-sage-600 text-white' : 'bg-white text-slate-600 dark:bg-sage-900 dark:text-slate-300')}>{m}</button>
          ))}
        </div>
        <input aria-label="¿Qué comiste?" className="field" placeholder="¿Qué comiste? Ej.: seco de pollo con ensalada" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="grid grid-cols-3 gap-2">
          {PARTS.map((p) => (
            <button key={p.k} title={p.hint} onClick={() => setParts({ ...parts, [p.k]: !parts[p.k] })} aria-pressed={parts[p.k]}
              className={cx('rounded-xl px-2 py-2 text-xs font-semibold ring-1 transition', parts[p.k] ? 'bg-sage-600 text-white ring-sage-600' : 'bg-white ring-sage-200 dark:bg-sage-900 dark:ring-sage-700')}>
              {parts[p.k] && <CheckIcon size={12} className="mr-0.5 inline" />}{p.label}
            </button>
          ))}
        </div>
        <Button className="w-full" onClick={save} disabled={!text.trim()}>Guardar plato</Button>
      </div>
      {logs.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {logs.map((l) => {
            const ok = l.veg && l.protein && l.carb
            return (
              <li key={l.id} className="flex items-center gap-2 text-sm">
                <span className={cx('rounded-md px-1.5 py-0.5 text-[10px] font-bold', ok ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200')}>{ok ? 'PLATO ✓' : 'PARCIAL'}</span>
                <span className="min-w-0 flex-1 truncate"><span className="capitalize text-slate-500">{l.moment}:</span> {l.text}</span>
                <button aria-label="Eliminar plato" onClick={() => setState((st) => ({ ...st, plates: st.plates.filter((p) => p.id !== l.id) }))} className="p-1 text-slate-400 hover:text-rose-600"><X size={14} /></button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function SnackList({ date }: { date: string }) {
  const s = useApp()
  const [txt, setTxt] = useState('')
  const snackDone = s.days[date]?.checklist?.snack
  const add = () => { if (txt.trim()) { setState((st) => ({ ...st, snacks: [...st.snacks, txt.trim()] })); setTxt('') } }
  return (
    <Card title="Snacks y tápers rápidos (3 min)" icon={<Backpack size={16} className="text-sage-600" />}>
      <p className="mb-2 text-xs text-slate-500">Para tus días presenciales: elige uno al preparar el táper de las 6–8 pm.</p>
      <ul className="space-y-1">
        {s.snacks.map((sn, i) => (
          <li key={i} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-sage-50 dark:hover:bg-sage-800/50">
            <span className="h-1.5 w-1.5 rounded-full bg-sage-400" />
            <span className="flex-1 text-sm">{sn}</span>
            <button className="rounded-lg px-2 py-1 text-[11px] font-semibold text-sage-700 hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-sage-800"
              onClick={() => updateDay(date, (d) => ({ ...d, checklist: { ...d.checklist, snack: true } }))}>Llevo este</button>
            <button aria-label={`Quitar ${sn}`} onClick={() => setState((st) => ({ ...st, snacks: st.snacks.filter((_, j) => j !== i) }))} className="p-1 text-slate-400 hover:text-rose-600"><X size={14} /></button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input aria-label="Nuevo snack" className="field" placeholder="Agregar snack…" value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Button onClick={add} aria-label="Agregar snack"><Plus size={16} /></Button>
      </div>
      {snackDone && <p className="mt-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">✓ Snack/táper marcado en el checklist del día</p>}
    </Card>
  )
}
