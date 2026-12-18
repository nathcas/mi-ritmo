import { useEffect, useState } from 'react'

export type Tab = 'hoy' | 'entrenar' | 'comidas' | 'progreso' | 'ajustes'
const TABS: Tab[] = ['hoy', 'entrenar', 'comidas', 'progreso', 'ajustes']

function read(): Tab {
  const t = window.location.hash.replace(/^#\/?/, '') as Tab
  return TABS.includes(t) ? t : 'hoy'
}

export function navigate(t: Tab) { window.location.hash = `/${t}` }

export function useTab(): Tab {
  const [tab, setTab] = useState<Tab>(read)
  useEffect(() => {
    const h = () => { setTab(read()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return tab
}
