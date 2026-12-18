import { useState } from 'react'
import { Plus, Trash2, AlertTriangle } from 'lucide-react'
import type { FoodEntry, FoodItem, Moment } from '../lib/types'
import { totalOf } from '../services/vision'
import { Button, Segmented } from './ui'

export const MOMENTS: { value: Moment; label: string }[] = [
  { value: 'desayuno', label: 'Desayuno' },
  { value: 'almuerzo', label: 'Almuerzo' },
  { value: 'snack', label: 'Snack/Táper tarde-noche' },
  { value: 'cena', label: 'Cena' },
  { value: 'bebidas', label: 'Bebidas' },
]

export function momentForNow(d = new Date()): Moment {
  const h = d.getHours()
  if (h < 11) return 'desayuno'
  if (h < 16) return 'almuerzo'
  if (h < 20) return 'snack'
  return 'cena'
}

export const emptyItem = (): FoodItem => ({ name: '', portion: '', kcal: 0, protein: 0, carbs: 0, fat: 0 })

const scaleItem = (i: FoodItem, m: number): FoodItem => ({
  ...i, kcal: Math.round(i.kcal * m), protein: Math.round(i.protein * m * 10) / 10, carbs: Math.round(i.carbs * m * 10) / 10, fat: Math.round(i.fat * m * 10) / 10,
  portion: m === 1 ? i.portion : `${i.portion}${i.portion ? ' ' : ''}(×${m})`,
})

/** Editor de una entrada de comida: ajustar porción, editar ítems y calorías antes de guardar. */
export function FoodEditor({ initial, photo, disclaimer, onSave, onCancel }: {
  initial: FoodEntry; photo?: string; disclaimer?: string; onSave: (e: FoodEntry) => void; onCancel: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [moment, setMoment] = useState<Moment>(initial.moment)
  const [items, setItems] = useState<FoodItem[]>(initial.items.length ? initial.items : [emptyItem()])
  const [mult, setMult] = useState(1)

  const base = totalOf(items)
  const t = { kcal: Math.round(base.kcal * mult), protein: Math.round(base.protein * mult), carbs: Math.round(base.carbs * mult), fat: Math.round(base.fat * mult) }
  const setItem = (i: number, patch: Partial<FoodItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const numVal = (v: string) => Math.max(0, parseFloat(v.replace(',', '.')) || 0)

  const save = () => {
    const finalItems = items.filter((i) => i.name.trim() || i.kcal > 0).map((i) => scaleItem({ ...i, name: i.name.trim() || 'Alimento' }, mult))
    const tot = totalOf(finalItems)
    onSave({ ...initial, name: name.trim() || finalItems[0]?.name || 'Comida', moment, items: finalItems, ...tot })
  }

  return (
    <div className="space-y-4">
      {photo && <img src={photo} alt="Foto de la comida" className="max-h-52 w-full rounded-2xl object-cover" />}
      {disclaimer && <p className="flex gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200"><AlertTriangle size={16} className="shrink-0" /> {disclaimer}</p>}
      <div>
        <label className="label" htmlFor="fe-name">Nombre del plato</label>
        <input id="fe-name" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Arroz con pollo y ensalada" />
      </div>
      <div>
        <label className="label" htmlFor="fe-moment">Momento</label>
        <select id="fe-moment" className="field" value={moment} onChange={(e) => setMoment(e.target.value as Moment)}>
          {MOMENTS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>
      <div>
        <span className="label">Tamaño de porción</span>
        <Segmented value={mult} onChange={setMult} options={[0.5, 1, 1.5, 2].map((m) => ({ value: m, label: `${m}x` }))} />
      </div>

      <div>
        <span className="label">Alimentos (porción 1x)</span>
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={i} className="rounded-xl bg-sage-50 p-2.5 dark:bg-sage-800/50">
              <div className="flex gap-2">
                <input aria-label="Alimento" className="field flex-[2]" placeholder="Alimento" value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} />
                <input aria-label="Porción" className="field flex-1" placeholder="Porción" value={it.portion} onChange={(e) => setItem(i, { portion: e.target.value })} />
                <button aria-label="Quitar alimento" onClick={() => setItems(items.filter((_, j) => j !== i))} className="rounded-lg p-2 text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
                  <label key={k} className="text-[10px] text-slate-500">
                    {{ kcal: 'kcal', protein: 'Prot. g', carbs: 'Carb. g', fat: 'Grasa g' }[k]}
                    <input aria-label={`${it.name || 'Alimento'} ${k}`} inputMode="decimal" className="field !px-2 !py-1.5" value={it[k] || ''} placeholder="0" onChange={(e) => setItem(i, { [k]: numVal(e.target.value) })} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Button variant="ghost" className="mt-2" onClick={() => setItems([...items, emptyItem()])}><Plus size={16} /> Agregar alimento</Button>
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-2xl bg-sage-600 p-3 text-center text-white">
        <div><div className="text-lg font-bold tabular-nums">{t.kcal}</div><div className="text-[10px] opacity-80">kcal</div></div>
        <div><div className="text-lg font-bold tabular-nums">{t.protein}</div><div className="text-[10px] opacity-80">proteína g</div></div>
        <div><div className="text-lg font-bold tabular-nums">{t.carbs}</div><div className="text-[10px] opacity-80">carbos g</div></div>
        <div><div className="text-lg font-bold tabular-nums">{t.fat}</div><div className="text-[10px] opacity-80">grasas g</div></div>
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={save} disabled={t.kcal <= 0}>Guardar en el día</Button>
        <Button variant="soft" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  )
}
