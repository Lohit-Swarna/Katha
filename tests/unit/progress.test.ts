import { describe, expect, it } from 'vitest'
import type { SiteBook } from '../../src/lib/content/site.ts'
import { bookFraction, chapterMinutes, chapterStatus, pickContinue, progressKey, resumeMs, type ProgressRecord } from '../../src/lib/progress/progress.ts'

const chapter = (file: string, characters = 1400) => ({ file, number: Number(file), title: `अध्याय ${file}`, characters, audio: null })
const book = (slug: string, files: string[]): SiteBook => ({
  slug, title: slug, author: 'लेखक', description: '', language: 'hi',
  rights: { author: 'a', authorDeathYear: 1900, translator: null, source: 's', licence: 'l' },
  chapters: files.map((f) => chapter(f)),
})
const rec = (slug: string, file: string, over: Partial<ProgressRecord> = {}): ProgressRecord => ({
  key: progressKey(slug, file), slug, file, sentenceId: 's0003', fraction: 0.4, positionMs: null, finished: false, updatedAt: 1, ...over,
})
const shelf = [book('a', ['01', '02', '03']), book('b', ['01'])]

describe('pickContinue', () => {
  it('offers the first chapter of the first book on her first visit', () => {
    const p = pickContinue(shelf, [])
    expect(p?.book.slug).toBe('a')
    expect(p?.chapter.file).toBe('01')
    expect(p?.firstTime).toBe(true)
  })
  it('returns to the chapter she touched last', () => {
    const p = pickContinue(shelf, [rec('a', '01', { updatedAt: 5 }), rec('b', '01', { updatedAt: 9 })])
    expect(p?.book.slug).toBe('b')
    expect(p?.record?.sentenceId).toBe('s0003')
    expect(p?.firstTime).toBe(false)
  })
  it('moves on to the next chapter once one is finished', () => {
    const p = pickContinue(shelf, [rec('a', '02', { finished: true, updatedAt: 3 })])
    expect(p?.chapter.file).toBe('03')
    expect(p?.record).toBeUndefined()
  })
  it('after the last chapter of a book, goes back to what she touched before it', () => {
    const p = pickContinue(shelf, [rec('a', '02', { updatedAt: 2 }), rec('b', '01', { finished: true, updatedAt: 8 })])
    expect(p?.book.slug).toBe('a')
    expect(p?.chapter.file).toBe('02')
  })
  it('returns null on an empty shelf', () => {
    expect(pickContinue([], [])).toBeNull()
  })
  it('ignores records for books no longer on the shelf', () => {
    expect(pickContinue(shelf, [rec('gone', '01', { updatedAt: 9 })])?.chapter.file).toBe('01')
  })
})

describe('resume and status', () => {
  it('starts the voice five seconds early, never before zero', () => {
    expect(resumeMs(rec('a', '01', { positionMs: 65_000 }))).toBe(60_000)
    expect(resumeMs(rec('a', '01', { positionMs: 3_000 }))).toBe(0)
    expect(resumeMs(rec('a', '01'))).toBeNull()
    expect(resumeMs(rec('a', '01', { positionMs: 9_000, finished: true }))).toBeNull()
    expect(resumeMs(undefined)).toBeNull()
  })
  it('labels chapters new, in progress or finished', () => {
    expect(chapterStatus(undefined)).toBe('new')
    expect(chapterStatus(rec('a', '01'))).toBe('reading')
    expect(chapterStatus(rec('a', '01', { finished: true }))).toBe('done')
  })
  it('estimates minutes from the recording, else from the length of the text', () => {
    expect(chapterMinutes(chapter('01', 7000))).toBe(10)
    expect(chapterMinutes(chapter('01', 100))).toBe(1)
    expect(chapterMinutes({ ...chapter('01', 7000), audio: { file: 'x.mp3', durationMs: 25 * 60_000, complete: true } })).toBe(25)
  })
  it('measures a book by its finished and part-read chapters', () => {
    const b = shelf[0]!
    expect(bookFraction(b, [])).toBe(0)
    expect(bookFraction(b, [rec('a', '01', { finished: true }), rec('a', '02', { fraction: 0.5 })])).toBeCloseTo(0.5)
  })
})
