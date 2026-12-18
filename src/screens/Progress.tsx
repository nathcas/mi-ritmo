import { useState } from 'react'
import { Scale, Ruler, Target, BarChart3, Trash2, TrendingDown, Info } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, BarChart, Bar, CartesianGrid, Cell } from 'recharts'
import { useApp, setState, currentWeight } from '../lib/store'
import { todayISO, addDays, formatShort, fromISO, DAY_SHORT, uid } from '../lib/dates'
import { bmi, bmiLabel, kcalGoal, weeksTo } from '../lib/health'
import { Card, Button, ProgressBar, cx } from '../components/ui'

const AXIS = { fontSize: 11, fill: '#7b8a83' }

export default function Progress() {
  const s = useApp()
  const w = currentWeight(s)
  const { heightM, startWeightKg, goals } = s.profile
  const curBmi = bmi(w, heightM)
  const lost = Math.round((startWeightKg - w) * 10) / 10
  const nextGoal = goals.find((g) => g < w)
  const finalGoal = goals[goals.length - 1]

  const series = [...s.measurements].filter((m) => m.weight).sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => ({ date: formatShort(m.date), peso: m.weight }))
  const chartData = series.length ? [{ date: 'Inicio', peso: startWeightKg }, ...series] : []

  const goal = kcalGoal(s.profile, s.settings, w)
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i - 6)).map((d) => {
    const kcal = s.foods.filter((f) => f.date === d).reduce((a, f) => a + f.kcal, 0)
    return { dia: DAY_SHORT[fromISO(d).getDay()], kcal, fill: kcal === 0 ? '#cfe0d6' : kcal > goal ? '#f0a3a3' : kcal >= goal * 0.9 ? '#f3c66b' : '#5fbf95' }
  })
  const logged = last7.filter((d) => d.kcal > 0)
  const avg = logged.length ? Math.round(logged.reduce((a, d) => a + d.kcal, 0) / logged.length) : 0

  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-sage-600 dark:text-sage-300">Progreso</p>
        <h1 className="text-2xl font-bold">Paso a paso, sin prisa</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Un ritmo sostenible es de 0.4–0.6 kg por semana. Los cambios de un día a otro son normales.</p>
      </header>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="Peso actual" value={`${w} kg`} />
        <Tile label="IMC" value={curBmi.toFixed(1)} sub={bmiLabel(curBmi)} />
        <Tile label="Cambio total" value={`${lost > 0 ? '−' : lost < 0 ? '+' : ''}${Math.abs(lost)} kg`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Metas intermedias" icon={<Target size={16} className="text-sage-600" />}>
          <ol className="space-y-3">
            {goals.map((g, i) => {
              const prev = i === 0 ? startWeightKg : goals[i - 1]
              const reached = w <= g
              const pct = reached ? 100 : Math.max(0, ((prev - w) / (prev - g)) * 100)
              const isNext = g === nextGoal
              return (
                <li key={g}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className={cx('font-medium', reached && 'text-emerald-600 dark:text-emerald-400')}>Meta {i + 1}: {g} kg {reached && '✓'}</span>
                    <span className="text-xs text-slate-500">
                      {reached ? '¡Lograda!' : isNext ? `faltan ${(w - g).toFixed(1)} kg · ~${weeksTo(w - g)}–${weeksTo(w - g, 0.4)} sem` : `IMC ${bmi(g, heightM).toFixed(1)}`}
                    </span>
                  </div>
                  <ProgressBar value={pct} max={100} color={reached ? 'bg-emerald-500' : 'bg-sage-500'} />
                </li>
              )
            })}
          </ol>
          {bmi(finalGoal, heightM) < 19 && (
            <p className="mt-3 flex gap-2 rounded-xl bg-sky-50 p-2.5 text-xs text-sky-800 dark:bg-sky-950/30 dark:text-sky-200">
              <Info size={16} className="shrink-0" />
              La meta final de {finalGoal} kg corresponde a un IMC de {bmi(finalGoal, heightM).toFixed(1)}, en el límite inferior del rango saludable. Ve meta por meta y revísala con un profesional de salud cuando te acerques.
            </p>
          )}
        </Card>

        <Card title="Tendencia de peso" icon={<TrendingDown size={16} className="text-sage-600" />}>
          {chartData.length < 2 ? <Empty text="Registra tu peso semanal para ver la tendencia." /> : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cfe0d655" />
                  <XAxis dataKey="date" tick={AXIS} />
                  <YAxis domain={[(min: number) => Math.floor(Math.min(min, nextGoal ?? min) - 1), (max: number) => Math.ceil(max + 1)]} tick={AXIS} />
                  <Tooltip formatter={(v) => [`${v} kg`, 'Peso']} />
                  {nextGoal && <ReferenceLine y={nextGoal} stroke="#10b981" strokeDasharray="4 4" label={{ value: `Meta ${nextGoal}`, fontSize: 10, fill: '#10b981', position: 'insideTopRight' }} />}
                  <Line type="monotone" dataKey="peso" stroke="#4d7c6b" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Calorías: últimos 7 días" icon={<BarChart3 size={16} className="text-sage-600" />}
          action={<span className="text-xs text-slate-500">Promedio: {avg || '—'} kcal</span>}>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cfe0d655" vertical={false} />
                <XAxis dataKey="dia" tick={AXIS} />
                <YAxis tick={AXIS} />
                <Tooltip formatter={(v) => [`${v} kcal`, 'Consumidas']} />
                <ReferenceLine y={goal} stroke="#4d7c6b" strokeDasharray="4 4" label={{ value: `Meta ${goal}`, fontSize: 10, fill: '#4d7c6b', position: 'insideTopRight' }} />
                <Bar dataKey="kcal" radius={[6, 6, 0, 0]}>{last7.map((d, i) => <Cell key={i} fill={d.fill} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <MeasureForm />
      </div>

      <MeasureList />
    </div>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-sage-100 dark:bg-sage-900 dark:ring-sage-800">
      <div className="text-lg font-bold tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
      {sub && <div className="text-[10px] font-medium text-sage-600 dark:text-sage-300">{sub}</div>}
    </div>
  )
}

const Empty = ({ text }: { text: string }) => <p className="flex h-40 items-center justify-center rounded-xl bg-sage-50 px-4 text-center text-sm text-slate-500 dark:bg-sage-800/40">{text}</p>

function MeasureForm() {
  const [date, setDate] = useState(todayISO())
  const [weight, setWeight] = useState('')
  const [waist, setWaist] = useState('')
  const [hip, setHip] = useState('')
  const n = (v: string) => { const x = parseFloat(v.replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : undefined }
  const valid = n(weight) || n(waist) || n(hip)
  const save = () => {
    if (!valid) return
    setState((s) => {
      const other = s.measurements.filter((m) => m.date !== date)
      const prev = s.measurements.find((m) => m.date === date)
      return { ...s, measurements: [...other, { id: prev?.id ?? uid(), date, weight: n(weight) ?? prev?.weight, waist: n(waist) ?? prev?.waist, hip: n(hip) ?? prev?.hip }] }
    })
    setWeight(''); setWaist(''); setHip('')
  }
  return (
    <Card title="Registro semanal" icon={<Scale size={16} className="text-sage-600" />}>
      <p className="mb-3 text-xs text-slate-500">Pésate una vez por semana, mismo día y hora, en ayunas.</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2"><label className="label" htmlFor="m-date">Fecha</label><input id="m-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="col-span-2"><label className="label" htmlFor="m-w">Peso (kg)</label><input id="m-w" inputMode="decimal" className="field" placeholder="Ej.: 59.4" value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
        <div><label className="label" htmlFor="m-waist">Cintura (cm)</label><input id="m-waist" inputMode="decimal" className="field" placeholder="cm" value={waist} onChange={(e) => setWaist(e.target.value)} /></div>
        <div><label className="label" htmlFor="m-hip">Cadera (cm)</label><input id="m-hip" inputMode="decimal" className="field" placeholder="cm" value={hip} onChange={(e) => setHip(e.target.value)} /></div>
      </div>
      <Button className="mt-3 w-full" onClick={save} disabled={!valid}>Guardar registro</Button>
    </Card>
  )
}

function MeasureList() {
  const s = useApp()
  const list = [...s.measurements].sort((a, b) => b.date.localeCompare(a.date))
  if (!list.length) return null
  return (
    <Card title="Historial de medidas" icon={<Ruler size={16} className="text-sage-600" />}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Fecha</th><th>Peso</th><th>Cintura</th><th>Cadera</th><th>C/C</th><th /></tr></thead>
          <tbody className="divide-y divide-sage-100 dark:divide-sage-800">
            {list.map((m) => (
              <tr key={m.id} className="tabular-nums">
                <td className="py-1.5">{formatShort(m.date)}</td>
                <td>{m.weight ? `${m.weight} kg` : '—'}</td>
                <td>{m.waist ? `${m.waist} cm` : '—'}</td>
                <td>{m.hip ? `${m.hip} cm` : '—'}</td>
                <td>{m.waist && m.hip ? (m.waist / m.hip).toFixed(2) : '—'}</td>
                <td className="text-right"><button aria-label="Eliminar medida" onClick={() => confirm('¿Eliminar este registro?') && setState((st) => ({ ...st, measurements: st.measurements.filter((x) => x.id !== m.id) }))} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
