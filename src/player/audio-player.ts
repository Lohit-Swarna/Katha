// One audio element for the whole app. Phones allow sound only from a player that a tap has started,
// and the lock screen controls follow this one element through the Media Session API.
import { useSyncExternalStore } from 'react'

export interface PlayerState {
  src: string | null
  playing: boolean
  currentMs: number
  durationMs: number
  rate: number
  error: boolean
  ended: boolean
}

const initial: PlayerState = { src: null, playing: false, currentMs: 0, durationMs: 0, rate: 1, error: false, ended: false }
let state = initial
const listeners = new Set<() => void>()
let element: HTMLAudioElement | null = null

function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch }
  for (const l of listeners) l()
}

function audio(): HTMLAudioElement {
  if (element) return element
  const a = new Audio()
  a.preload = 'metadata'
  a.addEventListener('play', () => set({ playing: true, ended: false, error: false }))
  // A phone call or unplugged headphones pause the element; we stay paused at that place.
  a.addEventListener('pause', () => set({ playing: false, currentMs: a.currentTime * 1000 }))
  a.addEventListener('ended', () => set({ playing: false, ended: true }))
  a.addEventListener('timeupdate', () => set({ currentMs: a.currentTime * 1000 }))
  a.addEventListener('loadedmetadata', () => set({ durationMs: Number.isFinite(a.duration) ? a.duration * 1000 : 0 }))
  a.addEventListener('error', () => set({ playing: false, error: true }))
  a.addEventListener('ratechange', () => set({ rate: a.playbackRate }))
  element = a
  return a
}

/** Precise position for highlighting, read straight from the element. */
export const positionMs = (): number => (element ? element.currentTime * 1000 : 0)

export interface TrackInfo { title: string; artist: string; album: string }

function mediaSession(info: TrackInfo) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata(info)
  const a = audio()
  const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
    ['play', () => void a.play()],
    ['pause', () => a.pause()],
    ['seekbackward', () => seekBy(-15_000)],
    ['seekforward', () => seekBy(15_000)],
    ['seekto', (d) => { if (d.seekTime !== undefined) seekTo(d.seekTime * 1000) }],
  ]
  for (const [action, handler] of handlers) {
    try { navigator.mediaSession.setActionHandler(action, handler) } catch { /* not supported on this phone */ }
  }
}

export const player = {
  load(src: string, info: TrackInfo) {
    const a = audio()
    if (state.src !== src) {
      a.src = src
      set({ src, currentMs: 0, durationMs: 0, ended: false, error: false })
    }
    mediaSession(info)
  },
  async play(): Promise<boolean> {
    try {
      await audio().play()
      return true
    } catch {
      set({ playing: false })
      return false
    }
  },
  pause() { element?.pause() },
  setRate(rate: number) { audio().playbackRate = rate },
  stop() {
    if (!element) return
    element.pause()
    element.removeAttribute('src')
    element.load()
    set({ ...initial, rate: state.rate })
  },
}

export function seekTo(ms: number) {
  const a = audio()
  const max = Number.isFinite(a.duration) ? a.duration * 1000 : Infinity
  a.currentTime = Math.max(0, Math.min(ms, max)) / 1000
  set({ currentMs: a.currentTime * 1000, ended: false })
}
export const seekBy = (deltaMs: number) => seekTo(positionMs() + deltaMs)

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const serverSnapshot = () => initial
export const usePlayer = (): PlayerState => useSyncExternalStore(subscribe, () => state, serverSnapshot)
