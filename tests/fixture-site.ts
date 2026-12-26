// Builds the content for the browser tests: the fixture book, narrated by the stand-in voice.
// Usage: node tests/fixture-site.ts <out-dir>   then build with KATHA_CONTENT_DIR=<out-dir>
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { narrateChapters } from '../scripts/lib/narrate-core.ts'
import { fakeSubscription, fakeTts } from './fake-tts.ts'

const out = path.resolve(process.argv[2] ?? '.e2e-content')
fs.rmSync(out, { recursive: true, force: true })
fs.cpSync(path.join(import.meta.dirname, 'fixtures/content'), out, { recursive: true })
process.env.KATHA_CONTENT_DIR = out
process.env.KATHA_CACHE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'katha-e2e-cache-'))
await narrateChapters('test-book', ['01'], {
  client: () => ({ apiKey: 'not-a-real-key' }),
  confirm: async () => true,
  log: console.log,
  tts: fakeTts(),
  subscription: fakeSubscription(() => 10_000),
}, { all: false })
console.log(`Test content in ${out}`)
