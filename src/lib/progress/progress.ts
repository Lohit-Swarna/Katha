// Where Maa is in each chapter, and what the Home and Book screens make of it.
// Pure logic, so it is tested without a browser. Storage lives in src/progress-store.ts.
import type { ChapterSummary, SiteBook } from '../content/site.ts'

export interface ProgressRecord {
  /** "<book>/<chapter file>", such as "nirmala/01". */
  key: string
  slug: string
  file: string
  /** The sentence she was on: the one being read aloud, or the top line on screen while reading. */
  sentenceId: string
  /** How far into the chapter, 0 to 1, by sentence. */
  fraction: number
  /** Where the recorded voice was, if she was listening to it. */
  positionMs: number | null
  finished: boolean
  updatedAt: number
}

export type ChapterStatus = 'new' | 'reading' | 'done'

/** How far back to start again, so she hears the end of the last sentence again. */
export const RESUME_REWIND_MS = 5_000

export const progressKey = (slug: string, file: string): string => `${slug}/${file}`

export function chapterStatus(record: ProgressRecord | undefined): ChapterStatus {
  if (!record) return 'new'
  return record.finished ? 'done' : 'reading'
}

/** Where the recorded voice starts again: five seconds before where she stopped, never before the start. */
export function resumeMs(record: ProgressRecord | undefined): number | null {
  if (!record || record.finished || record.positionMs === null) return null
  return Math.max(0, record.positionMs - RESUME_REWIND_MS)
}

/** A rough length for a chapter: the recording's length if there is one, else reading aloud at about 700 letters a minute. */
export function chapterMinutes(summary: ChapterSummary): number {
  if (summary.audio?.complete) return Math.max(1, Math.round(summary.audio.durationMs / 60_000))
  return Math.max(1, Math.round(summary.characters / 700))
}

export interface ContinuePoint {
  book: SiteBook
  chapter: ChapterSummary
  record: ProgressRecord | undefined
  /** True when she has not opened any book yet. */
  firstTime: boolean
}

/**
 * The one thing the Home screen offers first. The chapter she touched last, unless she finished it,
 * in which case the next one. With nothing saved yet, the first chapter of the first book.
 * Returns null when the shelf is empty or every book is finished.
 */
export function pickContinue(books: SiteBook[], records: ProgressRecord[]): ContinuePoint | null {
  const latest = [...records].sort((a, b) => b.updatedAt - a.updatedAt)
  for (const rec of latest) {
    const book = books.find((b) => b.slug === rec.slug)
    const index = book?.chapters.findIndex((c) => c.file === rec.file) ?? -1
    if (!book || index < 0) continue
    if (!rec.finished) return { book, chapter: book.chapters[index]!, record: rec, firstTime: false }
    const next = book.chapters[index + 1]
    if (next) {
      const nextRec = records.find((r) => r.key === progressKey(book.slug, next.file))
      if (!nextRec?.finished) return { book, chapter: next, record: nextRec, firstTime: false }
    }
    // That book is done as far as it goes; look at what she touched before it.
  }
  const first = books[0]
  if (!first?.chapters[0]) return null
  if (records.length > 0) {
    // Everything she touched is finished: offer the first chapter of any book she has not finished.
    for (const book of books) {
      const open = book.chapters.find((c) => !records.find((r) => r.key === progressKey(book.slug, c.file))?.finished)
      if (open) return { book, chapter: open, record: records.find((r) => r.key === progressKey(book.slug, open.file)), firstTime: false }
    }
    return null
  }
  return { book: first, chapter: first.chapters[0], record: undefined, firstTime: true }
}

/** How much of a book she has finished, 0 to 1, weighted by chapter length. */
export function bookFraction(book: SiteBook, records: ProgressRecord[]): number {
  const total = book.chapters.reduce((s, c) => s + c.characters, 0)
  if (total === 0) return 0
  const done = book.chapters.reduce((s, c) => {
    const r = records.find((x) => x.key === progressKey(book.slug, c.file))
    return s + c.characters * (r ? (r.finished ? 1 : r.fraction) : 0)
  }, 0)
  return Math.min(1, done / total)
}
