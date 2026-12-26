// pnpm narrate <book> --sample | --try "<text>" | --chapter N | --all
import path from 'node:path'
import { config } from '../katha.config.ts'
import { loadBookUnchecked } from './lib/content.ts'
import { requireApiKey } from './lib/env.ts'
import { narrateChapters, narrateSamples, narrateTry } from './lib/narrate-core.ts'
import { terminalConfirm } from './lib/store.ts'

const args = process.argv.slice(2)
const slug = args[0]
const deps = {
  client: () => ({ apiKey: requireApiKey(), maxRetries: config.maxRetries, retryBaseMs: config.retryBaseMs, log: console.log }),
  confirm: terminalConfirm,
  log: console.log,
}
const samples = path.resolve(import.meta.dirname, '..', 'samples')

async function main() {
  if (!slug || slug.startsWith('--')) throw new Error('Usage: pnpm narrate <book> --sample | --try "<text>" | --chapter N | --all')
  const book = loadBookUnchecked(slug)
  if (args.includes('--sample')) {
    if (book.voice.voiceId) throw new Error('A voice is already chosen in book.json, so no samples are needed.')
    await narrateSamples(slug, config.sampleVoiceIds, deps, samples)
    console.log('Stopping here until you choose a voice.')
    return
  }
  const ti = args.indexOf('--try')
  if (ti >= 0) { await narrateTry(slug, args[ti + 1] ?? '', deps, samples); return }
  const ci = args.indexOf('--chapter')
  if (ci >= 0) {
    const file = String(Number(args[ci + 1])).padStart(2, '0')
    if (!book.chapters.includes(file)) throw new Error(`Chapter ${args[ci + 1]} is not in book.json. Import it first.`)
    await narrateChapters(slug, [file], deps, { all: false })
    return
  }
  if (args.includes('--all')) { await narrateChapters(slug, book.chapters, deps, { all: true }); return }
  throw new Error('Say --sample, --try "<text>", --chapter N or --all.')
}
main().catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
