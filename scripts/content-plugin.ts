// Vite plugin: validates every book at build time (a book without rightsChecked: true stops the build),
// exposes the shelf as `virtual:katha-content`, and emits each chapter as content/<book>/<file>.json.
import fs from 'node:fs'
import type { Plugin } from 'vite'
import type { ChapterData, SiteBook } from '../src/lib/content/site.ts'
import { chapterDataPath } from '../src/lib/content/site.ts'
import { audioPath, listBookSlugs, loadBookForSite, loadChapter, loadTimings } from './lib/content.ts'

export function siteBooks(): SiteBook[] {
  return listBookSlugs().map((slug) => {
    const book = loadBookForSite(slug)
    return {
      slug,
      title: book.title,
      author: book.author,
      description: book.description,
      language: book.language,
      rights: {
        author: book.rights.author,
        authorDeathYear: book.rights.authorDeathYear,
        translator: book.rights.translator,
        source: book.rights.source,
        licence: book.rights.licence,
      },
      chapters: book.chapters.map((file) => {
        const ch = loadChapter(slug, file)
        const tf = loadTimings(slug, file)
        return {
          file,
          number: ch.number,
          title: ch.title,
          characters: ch.paragraphs.reduce((n, p) => n + p.sentences.reduce((m, s) => m + s.text.length, 0), 0),
          audio: tf ? { file: tf.audioFile, durationMs: tf.durationMs, complete: tf.complete } : null,
        }
      }),
    }
  })
}

export function chapterData(slug: string, file: string): ChapterData {
  const chapter = loadChapter(slug, file)
  // Only approved companions reach the site.
  const companion = chapter.companion?.approved ? chapter.companion : null
  return { slug, file, chapter: { ...chapter, companion }, timings: loadTimings(slug, file)?.timings ?? null }
}

const ID = 'virtual:katha-content'

export function kathaContent(): Plugin {
  let base = '/'
  return {
    name: 'katha-content',
    configResolved(c) { base = c.base },
    resolveId(id) { return id === ID ? '\0' + ID : null },
    load(id) {
      if (id !== '\0' + ID) return null
      return `export const books = ${JSON.stringify(siteBooks())}`
    },
    generateBundle(options) {
      if (options.format !== 'es' || this.environment?.name === 'ssr') return
      for (const b of siteBooks())
        for (const c of b.chapters) {
          this.emitFile({ type: 'asset', fileName: chapterDataPath(b.slug, c.file), source: JSON.stringify(chapterData(b.slug, c.file)) })
          if (c.audio) this.emitFile({ type: 'asset', fileName: `audio/${b.slug}/${c.audio.file}`, source: fs.readFileSync(audioPath(b.slug, c.audio.file)) })
        }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').slice(base.length - 1)
        const a = /^\/audio\/([a-z0-9-]+)\/([0-9a-f]{16}\.mp3)$/.exec(url)
        if (a) {
          res.setHeader('content-type', 'audio/mpeg')
          res.end(fs.readFileSync(audioPath(a[1]!, a[2]!)))
          return
        }
        const m = /^\/content\/([a-z0-9-]+)\/(\d{2,3})\.json$/.exec(url)
        if (!m) return next()
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(chapterData(m[1]!, m[2]!)))
      })
    },
  }
}
