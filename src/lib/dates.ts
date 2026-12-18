export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha local en formato YYYY-MM-DD (sin desfase UTC). */
export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayISO = () => toISO(new Date())

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** Lunes de la semana que contiene la fecha. */
export function weekStart(iso: string): string {
  const d = fromISO(iso)
  const dow = (d.getDay() + 6) % 7 // 0 = lunes
  return addDays(iso, -dow)
}

export function weekDates(iso: string): string[] {
  const start = weekStart(iso)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

/** Índice de la plantilla semanal: 0 = lunes … 6 = domingo */
export const mondayIndex = (iso: string) => (fromISO(iso).getDay() + 6) % 7

export function formatLong(iso: string): string {
  const d = fromISO(iso)
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

export function formatShort(iso: string): string {
  const d = fromISO(iso)
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`
}

export function nowTime(): string {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
