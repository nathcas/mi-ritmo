import { useEffect, useRef, useState } from 'react'
import { Timer, Pause, Play, RotateCcw, X } from 'lucide-react'
import { cx } from './ui'

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    const ctx = new Ctx()
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
      g.gain.setValueAtTime(0.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2)
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2)
    })
    setTimeout(() => ctx.close(), 1000)
  } catch { /* sin audio */ }
  navigator.vibrate?.([200, 100, 200])
}

/** Temporizador de descanso. Cambia `startKey` para reiniciarlo desde fuera. */
export function RestTimer({ startKey, onClose }: { startKey: number; onClose: () => void }) {
  const [duration, setDuration] = useState(() => Number(localStorage.getItem('miritmo:rest') || 60))
  const [left, setLeft] = useState(duration)
  const [running, setRunning] = useState(true)
  const endAt = useRef(Date.now() + duration * 1000)

  const restart = (d = duration) => { endAt.current = Date.now() + d * 1000; setLeft(d); setRunning(true) }
  useEffect(() => { restart() }, [startKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000))
      setLeft(l)
      if (l === 0) { setRunning(false); beep() }
    }, 250)
    return () => clearInterval(id)
  }, [running])

  const toggle = () => {
    if (running) setRunning(false)
    else { if (left === 0) return restart(); endAt.current = Date.now() + left * 1000; setRunning(true) }
  }
  const pick = (d: number) => { setDuration(d); localStorage.setItem('miritmo:rest', String(d)); restart(d) }
  const pct = (left / duration) * 100

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md rounded-2xl bg-sage-800 p-3 text-white shadow-2xl md:bottom-6" role="timer" aria-live="polite">
      <div className="flex items-center gap-3">
        <Timer size={22} className="shrink-0" />
        <div className="flex-1">
          <div className="flex items-baseline justify-between">
            <span className="text-xs opacity-80">{left === 0 ? '¡A la siguiente serie!' : 'Descanso'}</span>
            <span className="text-2xl font-bold tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-emerald-300 transition-all" style={{ width: `${pct}%` }} /></div>
        </div>
        <button aria-label={running ? 'Pausar' : 'Reanudar'} onClick={toggle} className="rounded-full bg-white/15 p-2">{running ? <Pause size={18} /> : <Play size={18} />}</button>
        <button aria-label="Reiniciar" onClick={() => restart()} className="rounded-full bg-white/15 p-2"><RotateCcw size={18} /></button>
        <button aria-label="Cerrar temporizador" onClick={onClose} className="rounded-full p-2 opacity-70"><X size={18} /></button>
      </div>
      <div className="mt-2 flex gap-1">
        {[45, 60, 90].map((d) => (
          <button key={d} onClick={() => pick(d)} className={cx('flex-1 rounded-lg py-1 text-xs font-semibold', d === duration ? 'bg-white text-sage-800' : 'bg-white/10')}>{d} s</button>
        ))}
      </div>
    </div>
  )
}
