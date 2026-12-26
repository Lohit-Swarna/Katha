// Maa's place in every chapter, kept in IndexedDB on her phone only. Nothing leaves the phone.
// The database name carries the storage prefix, because all of the owner's Pages sites share one origin.
import { useSyncExternalStore } from 'react'
import { progressKey, type ProgressRecord } from './lib/progress/progress.ts'

const DB = `${__STORAGE_PREFIX__}progress`
const STORE = 'chapters'

let records: ProgressRecord[] = []
let loaded = false
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const emit = () => { for (const l of listeners) l() }

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'key' }) }
    req.onsuccess = () => resolve(req.result)
    // Private windows or a full phone: progress then lasts only until the page closes.
    req.onerror = () => resolve(null)
    req.onblocked = () => resolve(null)
  })
}

let db: Promise<IDBDatabase | null> | null = null
const database = () => (db ??= open())

function load(): Promise<void> {
  loading ??= database().then((d) => new Promise<void>((resolve) => {
    if (!d) { loaded = true; emit(); resolve(); return }
    const req = d.transaction(STORE).objectStore(STORE).getAll()
    req.onsuccess = () => {
      // Anything saved here in the meantime is newer than what was on disk.
      const fresh = new Map(records.map((r) => [r.key, r]))
      records = [...(req.result as ProgressRecord[]).filter((r) => !fresh.has(r.key)), ...fresh.values()]
      loaded = true
      emit()
      resolve()
    }
    req.onerror = () => { loaded = true; emit(); resolve() }
  }))
  return loading
}

export interface SaveInput { slug: string; file: string; sentenceId: string; fraction: number; positionMs: number | null; finished?: boolean }

/** Saves her place. A finished chapter stays finished when she opens it again. */
export function saveProgress(input: SaveInput): void {
  const key = progressKey(input.slug, input.file)
  const old = records.find((r) => r.key === key)
  const record: ProgressRecord = {
    key, slug: input.slug, file: input.file, sentenceId: input.sentenceId,
    fraction: Math.min(1, Math.max(0, input.fraction)),
    positionMs: input.positionMs,
    finished: input.finished === true || old?.finished === true,
    updatedAt: Date.now(),
  }
  if (old && old.sentenceId === record.sentenceId && old.positionMs === record.positionMs && old.finished === record.finished) return
  records = [...records.filter((r) => r.key !== key), record]
  emit()
  void database().then((d) => {
    if (!d) return
    try { d.transaction(STORE, 'readwrite').objectStore(STORE).put(record) } catch { /* the page is closing; the last save stands */ }
  })
}

/** Forgets every saved place (Settings). */
export async function forgetProgress(): Promise<void> {
  records = []
  emit()
  const d = await database()
  if (d) d.transaction(STORE, 'readwrite').objectStore(STORE).clear()
}

export const getProgress = (slug: string, file: string): ProgressRecord | undefined => records.find((r) => r.key === progressKey(slug, file))

const subscribe = (l: () => void) => {
  listeners.add(l)
  if (!loaded) void load()
  return () => { listeners.delete(l) }
}
const none: ProgressRecord[] = []

/** Every saved place, and whether they have been read from the phone yet (pages are drawn ahead of time without them). */
export function useProgress(): { records: ProgressRecord[]; ready: boolean } {
  const list = useSyncExternalStore(subscribe, () => records, () => none)
  const ready = useSyncExternalStore(subscribe, () => loaded, () => false)
  return { records: list, ready }
}

export const progressReady = (): Promise<void> => load()
