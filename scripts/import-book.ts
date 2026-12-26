// pnpm import-book <book> --chapter N (--file <path.txt> | --wikisource) [--title "<title>"] [--source "<where the file came from>"]
// Imports a chapter's text from a file you supply or from Hindi Wikisource. Never writes text from memory.
// Cleans only page numbers, running headers and broken line breaks; wording fixes come from corrections.json
// and are logged in corrections.md for review. Sentence IDs stay stable when a chapter is imported again.
import fs from 'node:fs'
import path from 'node:path'
import { ChapterSchema, type Chapter } from '../src/lib/content/schema.ts'
import { applyCorrections, cleanPlainText, extractWikisourceParagraphs, type Correction, type CorrectionResult } from '../src/lib/text/clean.ts'
import { assignIds } from '../src/lib/text/ids.ts'
import { toDevanagariDigits } from '../src/lib/text/numerals.ts'
import { splitSentences } from '../src/lib/text/split.ts'
import { bookDir, chapterPath, contentRoot, loadBookUnchecked } from './lib/content.ts'

const args = process.argv.slice(2)
const slug = args[0]
const opt = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }

async function wikisource(title: string): Promise<{ html: string; url: string }> {
  const q = new URLSearchParams({ action: 'parse', page: title, prop: 'text|revid', formatversion: '2', format: 'json', redirects: '1' })
  const res = await fetch(`https://hi.wikisource.org/w/api.php?${q}`, { headers: { 'User-Agent': 'Katha/0.1 (family reading app; https://github.com/Lohit-Swarna/katha)' } })
  if (!res.ok) throw new Error(`Hindi Wikisource answered ${res.status}. Download the chapter yourself and use --file.`)
  const json = (await res.json()) as { parse?: { text: string; revid: number; title: string }; error?: { info: string } }
  if (!json.parse) throw new Error(`Hindi Wikisource: ${json.error?.info ?? 'page not found'} (${title}).`)
  return { html: json.parse.text, url: `https://hi.wikisource.org/w/index.php?title=${encodeURIComponent(json.parse.title)}&oldid=${json.parse.revid}` }
}

async function main() {
  if (!slug) throw new Error('Usage: pnpm import-book <book> --chapter N (--file <path> | --wikisource) [--title "<title>"]')
  const n = Number(opt('--chapter'))
  if (!Number.isInteger(n) || n < 1) throw new Error('Say which chapter with --chapter N.')
  const bookFile = path.join(bookDir(slug), 'book.json')
  const draft = path.join(contentRoot(), 'drafts', `${slug}.book.json`)
  if (!fs.existsSync(bookFile)) {
    if (!fs.existsSync(draft)) throw new Error(`No content/books/${slug}/book.json and no draft at content/drafts/${slug}.book.json.`)
    fs.mkdirSync(path.dirname(bookFile), { recursive: true })
    fs.copyFileSync(draft, bookFile)
    console.log(`Started content/books/${slug}/book.json from the draft. rightsChecked stays false until you check the rights.`)
  }
  const book = loadBookUnchecked(slug)

  let paragraphs: string[]
  let source: string
  const file = opt('--file')
  if (file) {
    paragraphs = cleanPlainText(fs.readFileSync(file, 'utf8'), [book.title])
    source = opt('--source') ?? `file: ${path.basename(file)}`
  } else if (args.includes('--wikisource')) {
    if (!book.wikisourceTitle) throw new Error('book.json has no wikisourceTitle.')
    const page = `${book.wikisourceTitle}/${toDevanagariDigits(n)}`
    const { html, url } = await wikisource(page)
    paragraphs = extractWikisourceParagraphs(html)
    source = url
  } else throw new Error('Give --file <path> or --wikisource.')
  if (paragraphs.length === 0) throw new Error('No text found. Nothing was written. Check the source, or supply the chapter as a file.')

  const corrFile = path.join(bookDir(slug), 'corrections.json')
  const corrections = fs.existsSync(corrFile) ? (JSON.parse(fs.readFileSync(corrFile, 'utf8')) as Correction[]) : []
  const fixed = applyCorrections(paragraphs, n, corrections)
  const sentences = fixed.paragraphs.map(splitSentences).filter((s) => s.length > 0)

  const fileName = String(n).padStart(2, '0')
  const existing = fs.existsSync(chapterPath(slug, fileName)) ? ChapterSchema.parse(JSON.parse(fs.readFileSync(chapterPath(slug, fileName), 'utf8'))) : null
  const { paragraphs: withIds, nextIds } = assignIds(existing, sentences)
  const chapter: Chapter = {
    number: n,
    title: opt('--title') ?? existing?.title ?? `अध्याय ${toDevanagariDigits(n)}`,
    source,
    paragraphs: withIds,
    nextIds,
    companion: existing?.companion ?? null,
    ...(existing?.scenes ? { scenes: existing.scenes } : {}),
  }
  fs.mkdirSync(path.dirname(chapterPath(slug, fileName)), { recursive: true })
  fs.writeFileSync(chapterPath(slug, fileName), `${JSON.stringify(ChapterSchema.parse(chapter), null, 2)}\n`)
  if (!book.chapters.includes(fileName)) {
    const raw = JSON.parse(fs.readFileSync(bookFile, 'utf8')) as { chapters: string[] }
    raw.chapters = [...raw.chapters, fileName].sort()
    fs.writeFileSync(bookFile, `${JSON.stringify(raw, null, 2)}\n`)
  }
  writeCorrectionsLog(slug, n, fixed.results)
  const count = withIds.reduce((s, p) => s + p.sentences.length, 0)
  console.log(`Chapter ${n}: ${withIds.length} paragraphs, ${count} sentences, ${withIds.reduce((s, p) => s + p.sentences.reduce((m, x) => m + x.text.length, 0), 0).toLocaleString('en-IN')} characters, from ${source}.`)
  const bad = fixed.results.filter((r) => r.status !== 'applied')
  if (bad.length) console.log(`${bad.length} correction(s) did not apply; see corrections.md.`)
}

function writeCorrectionsLog(slug: string, chapter: number, results: CorrectionResult[]) {
  const f = path.join(bookDir(slug), 'corrections.md')
  const head = '# Wording corrections\n\nEvery change to the author\'s words, for review. Edit corrections.json and import again to change one.\n'
  const old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : head
  const section = `\n## Chapter ${chapter}\n\n` + (results.length
    ? '| Found | Changed to | Why | Status |\n|---|---|---|---|\n' + results.map((r) => `| ${r.find} | ${r.replace} | ${r.reason} | ${r.status} |`).join('\n') + '\n'
    : 'No wording changes.\n')
  const re = new RegExp(`\\n## Chapter ${chapter}\\n[\\s\\S]*?(?=\\n## Chapter |$)`)
  fs.writeFileSync(f, re.test(old) ? old.replace(re, section.trimEnd() + '\n') : old.trimEnd() + '\n' + section)
}

main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
