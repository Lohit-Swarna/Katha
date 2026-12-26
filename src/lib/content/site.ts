import type { Chapter, Timing } from './schema.ts'

/** What the site knows about a chapter without loading its text. */
export interface ChapterSummary {
  file: string
  number: number
  title: string
  characters: number
  audio: { file: string; durationMs: number; complete: boolean } | null
}

export interface SiteBook {
  slug: string
  title: string
  author: string
  description: string
  /** The language the book is written in; its text and titles are marked with it. */
  language: string
  rights: { author: string; authorDeathYear: number; translator: string | null; source: string; licence: string }
  chapters: ChapterSummary[]
}

/** One chapter's text and, when recorded, its timings. Served as content/<book>/<file>.json. */
export interface ChapterData {
  slug: string
  file: string
  chapter: Chapter
  timings: Timing[] | null
}

export const chapterDataPath = (slug: string, file: string): string => `content/${slug}/${file}.json`
export const audioUrl = (base: string, slug: string, file: string): string => `${base}audio/${slug}/${file}`
