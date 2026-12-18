/**
 * Servicio de estimación de calorías por foto.
 * Desacoplado del resto de la app: recibe una imagen en base64 y devuelve un `MealEstimate`.
 * Proveedores: modo demo (sin red), Anthropic Claude, OpenAI y Google Gemini.
 * La API key vive sólo en el navegador (localStorage) y se envía directo al proveedor.
 */
import type { FoodItem, Provider } from '../lib/types'

export interface MealEstimate {
  dish: string
  items: FoodItem[]
  total: { kcal: number; protein: number; carbs: number; fat: number }
  disclaimer: string
}

export const DEFAULT_MODELS: Record<Exclude<Provider, 'demo'>, string> = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
}

export const PROVIDER_LABELS: Record<Provider, string> = {
  demo: 'Modo demo (simulación, sin API key)',
  anthropic: 'Anthropic Claude',
  openai: 'OpenAI',
  gemini: 'Google Gemini',
}

export const DISCLAIMER = 'Estimación aproximada a partir de una foto. Las porciones y el aceite usado pueden cambiar bastante el total.'

export const PROMPT = `Eres un asistente de nutrición. Analiza la foto de comida casera (probablemente cocina latinoamericana/peruana).
Identifica cada alimento visible, estima su porción y sus calorías y macronutrientes.
Responde SOLO con un objeto JSON válido, sin texto adicional ni bloques de código, con esta forma exacta:
{
  "dish": "nombre general del plato en español",
  "items": [
    { "name": "alimento", "portion": "porción aproximada (ej. 1 taza, 120 g)", "kcal": 0, "protein": 0, "carbs": 0, "fat": 0 }
  ],
  "total": { "kcal": 0, "protein": 0, "carbs": 0, "fat": 0 },
  "disclaimer": "aviso breve de que es una estimación aproximada"
}
Usa números (no rangos). Proteína, carbohidratos y grasas en gramos. Si no ves comida, devuelve items vacío y dish "No se detectó comida".`

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : 0
}

/** Extrae y valida el JSON devuelto por el modelo (tolera ```json …``` y texto alrededor). */
export function parseEstimate(text: string): MealEstimate {
  const cleaned = text.replace(/```(?:json)?/gi, '')
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('La respuesta de la IA no contenía JSON.')
  let raw: any
  try { raw = JSON.parse(cleaned.slice(start, end + 1)) } catch { throw new Error('No se pudo leer el JSON de la IA.') }
  const items: FoodItem[] = (Array.isArray(raw.items) ? raw.items : []).map((i: any) => ({
    name: String(i?.name ?? 'Alimento'),
    portion: String(i?.portion ?? ''),
    kcal: Math.round(num(i?.kcal)),
    protein: num(i?.protein),
    carbs: num(i?.carbs),
    fat: num(i?.fat),
  }))
  const summed = totalOf(items)
  const t = raw.total ?? {}
  return {
    dish: String(raw.dish ?? 'Comida'),
    items,
    // Si el modelo no da totales, se calculan con los ítems.
    total: {
      kcal: Math.round(num(t.kcal)) || summed.kcal,
      protein: num(t.protein) || summed.protein,
      carbs: num(t.carbs) || summed.carbs,
      fat: num(t.fat) || summed.fat,
    },
    disclaimer: String(raw.disclaimer || DISCLAIMER),
  }
}

export function totalOf(items: FoodItem[]) {
  const r = items.reduce((a, i) => ({ kcal: a.kcal + i.kcal, protein: a.protein + i.protein, carbs: a.carbs + i.carbs, fat: a.fat + i.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 })
  return { kcal: Math.round(r.kcal), protein: round1(r.protein), carbs: round1(r.carbs), fat: round1(r.fat) }
}
const round1 = (n: number) => Math.round(n * 10) / 10

/** Reduce la imagen (máx. 1024 px, JPEG) para enviar menos datos. */
export async function fileToBase64Jpeg(file: File, max = 1024): Promise<{ base64: string; dataUrl: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo abrir la imagen.')); i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    return { dataUrl, base64: dataUrl.split(',')[1] }
  } finally { URL.revokeObjectURL(url) }
}

async function readError(res: Response): Promise<string> {
  let msg = `${res.status} ${res.statusText}`
  try { const j = await res.json(); msg = j?.error?.message || j?.message || msg } catch { /* ignorar */ }
  if (res.status === 401 || res.status === 403) return `API key inválida o sin permisos (${msg}).`
  if (res.status === 429) return `Límite de uso alcanzado, intenta en un momento (${msg}).`
  return `Error del proveedor: ${msg}`
}

async function callAnthropic(base64: string, key: string, model: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model, max_tokens: 1500,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
        { type: 'text', text: PROMPT },
      ] }],
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const j = await res.json()
  return (j.content ?? []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
}

async function callOpenAI(base64: string, key: string, model: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model, response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [
        { type: 'text', text: PROMPT },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
      ] }],
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const j = await res.json()
  return j.choices?.[0]?.message?.content ?? ''
}

async function callGemini(base64: string, key: string, model: string): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: base64 } }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  })
  if (!res.ok) throw new Error(await readError(res))
  const j = await res.json()
  return (j.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('')
}

const DEMO_MEALS: MealEstimate[] = [
  { dish: 'Arroz con pollo casero y ensalada', items: [
    { name: 'Arroz verde', portion: '¾ taza (150 g)', kcal: 230, protein: 4.5, carbs: 45, fat: 4 },
    { name: 'Pierna de pollo', portion: '1 presa (120 g)', kcal: 250, protein: 28, carbs: 0, fat: 15 },
    { name: 'Ensalada de lechuga y tomate', portion: '1 taza', kcal: 35, protein: 1.5, carbs: 6, fat: 0.5 },
    { name: 'Zanahoria y arvejas', portion: '¼ taza', kcal: 30, protein: 1.5, carbs: 5.5, fat: 0.2 },
  ], total: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, disclaimer: DISCLAIMER },
  { dish: 'Lomo saltado con arroz', items: [
    { name: 'Carne de res salteada', portion: '100 g', kcal: 220, protein: 24, carbs: 2, fat: 13 },
    { name: 'Cebolla y tomate', portion: '½ taza', kcal: 30, protein: 1, carbs: 6, fat: 0.2 },
    { name: 'Papas fritas', portion: '80 g', kcal: 250, protein: 3, carbs: 30, fat: 13 },
    { name: 'Arroz blanco', portion: '½ taza (100 g)', kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 },
  ], total: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, disclaimer: DISCLAIMER },
  { dish: 'Yogur griego con fruta', items: [
    { name: 'Yogur griego natural', portion: '170 g', kcal: 100, protein: 17, carbs: 6, fat: 0.7 },
    { name: 'Fresas y plátano', portion: '½ taza', kcal: 70, protein: 1, carbs: 17, fat: 0.3 },
  ], total: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, disclaimer: DISCLAIMER },
]

export interface EstimateOptions { provider: Provider; apiKey?: string; model?: string }

export async function estimateMeal(base64: string, opts: EstimateOptions): Promise<MealEstimate> {
  if (opts.provider === 'demo') {
    await new Promise((r) => setTimeout(r, 900))
    const m = structuredClone(DEMO_MEALS[Math.floor(Math.random() * DEMO_MEALS.length)])
    return { ...m, total: totalOf(m.items), disclaimer: `${DISCLAIMER} (Resultado simulado: modo demo)` }
  }
  if (!opts.apiKey) throw new Error('Falta la API key. Agrégala en Ajustes o usa el modo demo.')
  const model = opts.model || DEFAULT_MODELS[opts.provider]
  const text = opts.provider === 'anthropic' ? await callAnthropic(base64, opts.apiKey, model)
    : opts.provider === 'openai' ? await callOpenAI(base64, opts.apiKey, model)
    : await callGemini(base64, opts.apiKey, model)
  return parseEstimate(text)
}
