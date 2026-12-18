import type { RoutineId } from './types'

export interface Exercise {
  id: string
  name: string
  sets: number
  target: string // ej. "12-15" o "25-40 s"
  unit: 'reps' | 'seg'
  weighted: boolean // admite registrar peso
  tip: string
}

export interface Routine { id: RoutineId; name: string; focus: string; exercises: Exercise[] }

export const WARMUP = [
  'Círculos de hombros adelante y atrás (30 s)',
  'Círculos de cadera (30 s por lado)',
  'Marcha suave en el sitio elevando rodillas (2 min)',
  'Balanceo de brazos y rotaciones de tronco (1 min)',
  '10 sentadillas lentas sin peso',
]

export const ROUTINES: Record<RoutineId, Routine> = {
  A: {
    id: 'A', name: 'Rutina A', focus: 'Cuerpo completo',
    exercises: [
      { id: 'a-sentadilla', name: 'Sentadilla clásica', sets: 3, target: '12-15', unit: 'reps', weighted: true, tip: 'Pies al ancho de hombros, peso en talones, espalda neutra.' },
      { id: 'a-flexiones', name: 'Flexiones inclinadas o de rodillas', sets: 3, target: '8-12', unit: 'reps', weighted: false, tip: 'Manos en mesa/silla firme; baja controlado con el core activo.' },
      { id: 'a-zancadas', name: 'Zancadas alternas', sets: 3, target: '10/pierna', unit: 'reps', weighted: true, tip: 'Rodilla delantera alineada con el pie; torso erguido.' },
      { id: 'a-remo', name: 'Remo con mochila o botellas', sets: 3, target: '12', unit: 'reps', weighted: true, tip: 'Inclina el torso, lleva codos hacia atrás pegados al cuerpo.' },
      { id: 'a-plancha', name: 'Plancha abdominal', sets: 3, target: '25-40', unit: 'seg', weighted: false, tip: 'Cuerpo en línea recta, sin hundir la cadera.' },
    ],
  },
  B: {
    id: 'B', name: 'Rutina B', focus: 'Tren inferior y abdomen',
    exercises: [
      { id: 'b-puente', name: 'Puente de glúteo', sets: 3, target: '15', unit: 'reps', weighted: true, tip: 'Aprieta glúteos arriba 1–2 s; no arquees la zona lumbar.' },
      { id: 'b-pmr', name: 'Peso muerto rumano con peso', sets: 3, target: '12', unit: 'reps', weighted: true, tip: 'Cadera atrás, rodillas apenas flexionadas, espalda recta.' },
      { id: 'b-sumo', name: 'Sentadilla sumo', sets: 3, target: '12-15', unit: 'reps', weighted: true, tip: 'Pies abiertos, puntas hacia afuera, rodillas siguen a los pies.' },
      { id: 'b-talones', name: 'Elevación de talones', sets: 3, target: '15-20', unit: 'reps', weighted: true, tip: 'Sube lento, pausa arriba; apóyate en la pared si hace falta.' },
      { id: 'b-deadbug', name: 'Dead bug o bicicleta', sets: 3, target: '10/lado', unit: 'reps', weighted: false, tip: 'Zona lumbar pegada al suelo durante todo el movimiento.' },
    ],
  },
  C: {
    id: 'C', name: 'Rutina C', focus: 'Tren superior y cuerpo completo',
    exercises: [
      { id: 'c-press', name: 'Press de hombros', sets: 3, target: '12', unit: 'reps', weighted: true, tip: 'Con botellas o mochila; no bloquees codos arriba.' },
      { id: 'c-pared', name: 'Sentadilla isométrica en pared', sets: 3, target: '30-40', unit: 'seg', weighted: false, tip: 'Rodillas a ~90°, espalda apoyada, respira.' },
      { id: 'c-fondos', name: 'Fondos de tríceps en silla', sets: 3, target: '10-12', unit: 'reps', weighted: false, tip: 'Silla estable contra la pared; codos hacia atrás.' },
      { id: 'c-zancada-atras', name: 'Zancada hacia atrás', sets: 3, target: '10/pierna', unit: 'reps', weighted: true, tip: 'Da el paso atrás y baja controlado; empuja con el talón delantero.' },
      { id: 'c-lateral', name: 'Plancha lateral', sets: 3, target: '20-30/lado', unit: 'seg', weighted: false, tip: 'Cadera arriba; puedes apoyar la rodilla inferior.' },
    ],
  },
}

export const ROUTINE_ORDER: RoutineId[] = ['A', 'B', 'C']

/** Siguiente rutina sugerida según lo ya completado esta semana. */
export function nextRoutine(doneThisWeek: RoutineId[], lastEver?: RoutineId): RoutineId {
  const pending = ROUTINE_ORDER.filter((r) => !doneThisWeek.includes(r))
  if (pending.length && pending.length < 3) return pending[0]
  if (!lastEver) return 'A'
  return ROUTINE_ORDER[(ROUTINE_ORDER.indexOf(lastEver) + 1) % 3]
}
