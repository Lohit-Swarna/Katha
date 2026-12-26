// Maa's settings: theme, text size and whether the next chapter starts by itself.
// Kept in localStorage (not IndexedDB) because public/boot.js reads theme and size before the first paint.
import { useSyncExternalStore } from 'react'

export type Lang = 'hi' | 'en' | 'te'

export const themes = ['system', 'light', 'dark'] as const
export type Theme = (typeof themes)[number]
/** 0 is 22px; 1, 2 and 3 are 25, 28 and 32px (styles.css). */
export const textSizes = [0, 1, 2, 3] as const
export type TextSize = (typeof textSizes)[number]

export interface Settings { theme: Theme; text: TextSize; autoplay: boolean; lang: Lang }

const key = (name: string) => `${__STORAGE_PREFIX__}${name}`
const listeners = new Set<() => void>()

function read(name: string): string | null {
  try { return localStorage.getItem(key(name)) } catch { return null }
}
function write(name: string, value: string | null): boolean {
  try {
    if (value === null) localStorage.removeItem(key(name))
    else localStorage.setItem(key(name), value)
    return true
  } catch { return false }
}

const defaults: Settings = { theme: 'system', text: 0, autoplay: false, lang: 'hi' }
let current: Settings = defaults
let started = false

function fromStorage(): Settings {
  const theme = read('theme')
  const text = Number(read('text'))
  const lang = read('lang')
  return {
    lang: lang === 'en' || lang === 'te' ? lang : 'hi',
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    text: text === 1 || text === 2 || text === 3 ? text : 0,
    autoplay: read('autoplay') === 'on',
  }
}

function apply(s: Settings) {
  const root = document.documentElement
  if (s.theme === 'system') delete root.dataset.theme
  else root.dataset.theme = s.theme
  if (s.text === 0) delete root.dataset.text
  else root.dataset.text = String(s.text)
  root.lang = s.lang
}

/** Changes one setting, applies it at once and saves it. Returns false if the phone would not save it. */
export function setSetting<K extends keyof Settings>(name: K, value: Settings[K]): boolean {
  current = { ...current, [name]: value }
  apply(current)
  const saved = name === 'theme' ? write('theme', value === 'system' ? null : String(value))
    : name === 'text' ? write('text', value === 0 ? null : String(value))
      : name === 'lang' ? write('lang', value === 'hi' ? null : String(value))
        : write('autoplay', value ? 'on' : null)
  for (const l of listeners) l()
  return saved
}

export const getSettings = (): Settings => {
  if (!started && typeof window !== 'undefined') { started = true; current = fromStorage() }
  return current
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useSettings = (): Settings => useSyncExternalStore(subscribe, getSettings, () => defaults)
