// Reads and validates the book content on disk. Used by the build and by the narration scripts.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  BookSchema, ChapterSchema, PronunciationSchema, TimingsFileSchema,
  type Book, type Chapter, type Pronunciation, type TimingsFile,
} from '../../src/lib/content/schema.ts'

const repo = path.resolve(import.meta.dirname, '../..')

/** Tests point KATHA_CONTENT_DIR at a fixture folder; the real site uses ./content. */
export const contentRoot = (): string => path.resolve(process.env.KATHA_CONTENT_DIR ?? path.join(repo, 'content'))
export const bookDir = (slug: string): string => path.join(contentRoot(), 'books', slug)
/** Narration MP3s live beside the book, in content/books/<book>/audio/, and are published as audio/<book>/<file>. */
export const audioPath = (slug: string, file: string): string => path.join(bookDir(slug), 'audio', file)

export class RightsNotCheckedError extends Error {}

const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'))

export function listBookSlugs(): string[] {
  const dir = path.join(contentRoot(), 'books')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
}

/** Validates book.json without the rights check: the scripts need to read books that are not approved yet. */
export function loadBookUnchecked(slug: string): Book {
  const book = BookSchema.parse(readJson(path.join(bookDir(slug), 'book.json')))
  if (book.slug !== slug) throw new Error(`book.json says slug "${book.slug}" but its folder is "${slug}"`)
  return book
}

/** For the site: a book whose rights the owner has not checked stops the build. */
export function loadBookForSite(slug: string): Book {
  const book = loadBookUnchecked(slug)
  if (book.rights.rightsChecked !== true) {
    throw new RightsNotCheckedError(
      `Book "${slug}": rights.rightsChecked is not true. The owner checks the rights and sets it in content/books/${slug}/book.json. ` +
        'Until then the book cannot be in content/books.',
    )
  }
  return book
}

export const chapterPath = (slug: string, file: string): string => path.join(bookDir(slug), 'chapters', `${file}.json`)
export const timingsPath = (slug: string, file: string): string => path.join(bookDir(slug), 'timings', `${file}.json`)

export const loadChapter = (slug: string, file: string): Chapter => ChapterSchema.parse(readJson(chapterPath(slug, file)))

export function loadTimings(slug: string, file: string): TimingsFile | null {
  const f = timingsPath(slug, file)
  return fs.existsSync(f) ? TimingsFileSchema.parse(readJson(f)) : null
}

export function loadPronunciation(slug: string): Pronunciation {
  const f = path.join(bookDir(slug), 'pronunciation.json')
  return fs.existsSync(f) ? PronunciationSchema.parse(readJson(f)) : {}
}

/** Hash of a chapter's spoken content (sentence IDs and text). Changes whenever the words change. */
export function chapterTextHash(ch: Chapter): string {
  const h = createHash('sha256')
  for (const p of ch.paragraphs) for (const s of p.sentences) h.update(`${s.id}\u0000${s.text}\u0001`)
  return h.digest('hex').slice(0, 16)
}
