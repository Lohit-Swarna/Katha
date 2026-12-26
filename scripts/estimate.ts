// pnpm estimate <book>: characters, minutes, free months needed, and the one-time price if you paid. Calls nobody.
import { config } from '../katha.config.ts'
import { costUsd } from '../src/lib/audio/budget.ts'
import { loadBookUnchecked, loadTimings } from './lib/content.ts'
import { planChapter } from './lib/narrate-core.ts'

/** Rough Hindi narration speed until a chapter is narrated; then the measured speed is used. */
const GUESS_CHARS_PER_MINUTE = 850

const slug = process.argv[2]
if (!slug) { console.error('Usage: pnpm estimate <book>'); process.exit(2) }
const book = loadBookUnchecked(slug)
const model = book.voice.modelId
const price = config.pricePerThousandCharsUsd[model] ?? 0.08
const perChar = config.creditsPerChar[model] ?? 1
const rows = book.chapters.map((file) => {
  const { pieces } = planChapter(slug, file, book.voice.voiceId || 'voice-not-chosen')
  const chars = pieces.reduce((s, p) => s + p.req.text.length, 0)
  const left = book.voice.voiceId ? pieces.filter((p) => !p.cached).reduce((s, p) => s + p.req.text.length, 0) : chars
  const tf = loadTimings(slug, file)
  return { file, chars, left, ms: tf?.complete ? tf.durationMs : null }
})
const measured = rows.filter((r) => r.ms)
const cpm = measured.length ? measured.reduce((s, r) => s + r.chars, 0) / (measured.reduce((s, r) => s + r.ms!, 0) / 60000) : GUESS_CHARS_PER_MINUTE
const months = (chars: number) => Math.ceil((chars * perChar) / config.freeCreditsPerMonth)

console.log(`${book.title}, model ${model}. Minutes are ${measured.length ? 'measured from narrated chapters' : 'a rough guess until chapter 1 is narrated'}.`)
console.log('Chapter  Characters  ~Minutes  Free months  Or pay once')
for (const r of rows) console.log(`${r.file.padEnd(9)}${r.chars.toLocaleString('en-IN').padStart(10)}  ${(r.chars / cpm).toFixed(1).padStart(8)}  ${String(months(r.chars)).padStart(11)}  $${costUsd(r.chars, price).toFixed(2)}`)
const total = rows.reduce((s, r) => s + r.chars, 0)
const left = rows.reduce((s, r) => s + r.left, 0)
console.log(`\nWhole book: ${total.toLocaleString('en-IN')} characters, about ${(total / cpm / 60).toFixed(1)} hours.`)
console.log(`Still to narrate: ${left.toLocaleString('en-IN')} characters, about ${months(left)} month(s) of free credits (${config.freeCreditsPerMonth.toLocaleString('en-IN')} a month), or $${costUsd(left, price).toFixed(2)} once at $${price} per 1,000 characters.`)
