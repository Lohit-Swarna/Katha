// The whole narration pipeline with ElevenLabs replaced by a stand-in, so no credits are ever used.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { config } from '../../katha.config.ts'
import type { TtsRequestKey } from '../../scripts/lib/cache.ts'
import { callApi, FatalApiError, type ClientOptions } from '../../scripts/lib/elevenlabs.ts'
import { FAKE_CHAR_SEC as CHAR_SEC, FAKE_TAIL_SEC as TAIL_SEC, fakeSubscription, fakeTts } from '../fake-tts.ts'
import { narrateChapters, narrateSamples } from '../../scripts/lib/narrate-core.ts'
import { readLedger } from '../../scripts/lib/store.ts'
import { verifyBook } from '../../scripts/lib/verify-core.ts'

const fixtures = path.resolve(import.meta.dirname, '../fixtures/content')
let tmp = ''
let remaining = 0
const calls: TtsRequestKey[] = []
const deps = {
  client: (): ClientOptions => ({ apiKey: 'test-key-not-real' }),
  confirm: async () => true,
  log: () => {},
  tts: fakeTts(calls),
  subscription: fakeSubscription(() => remaining),
}
const savedPiece = config.targetPieceChars

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'katha-test-'))
  fs.cpSync(fixtures, path.join(tmp, 'content'), { recursive: true })
  process.env.KATHA_CONTENT_DIR = path.join(tmp, 'content')
  process.env.KATHA_CACHE_DIR = path.join(tmp, 'cache')
  calls.length = 0
  remaining = 10_000
  config.targetPieceChars = 120
})
afterAll(() => { config.targetPieceChars = savedPiece })

describe('narration with a stand-in for ElevenLabs', () => {
  it('narrates a chapter, highlights match the voice, and verify passes', async () => {
    await narrateChapters('test-book', ['01'], deps, { all: false })
    expect(calls.length).toBeGreaterThan(1)
    expect(calls.every((c) => c.languageCode === 'hi' && c.modelId === 'eleven_v4')).toBe(true)
    expect(calls[1]!.previousText).toBeTruthy()
    const tf = JSON.parse(fs.readFileSync(path.join(tmp, 'content/books/test-book/timings/01.json'), 'utf8'))
    expect(tf.complete).toBe(true)
    expect(tf.audioFile).toMatch(/^[0-9a-f]{16}\.mp3$/)
    // The last sentence of the second piece starts after all of piece one, silence included.
    const firstPieceSentences = calls[0]!.text.split(/(?<=[।?!"])\s+/).length
    const secondStart = tf.timings[firstPieceSentences].startMs
    expect(secondStart).toBeGreaterThanOrEqual(Math.round((Array.from(calls[0]!.text).length * CHAR_SEC + TAIL_SEC) * 1000) - 60)
    expect(verifyBook('test-book', ['01'])[0]!.status).toBe('ok')
    expect(verifyBook('test-book', ['02'])[0]!.status).toBe('pending')
  })

  it('costs nothing the second time', async () => {
    await narrateChapters('test-book', ['01'], deps, { all: false })
    const n = calls.length
    await narrateChapters('test-book', ['01'], deps, { all: false })
    expect(calls.length).toBe(n)
    expect(readLedger().length).toBe(n)
  })

  it('stops before the credits run out and continues next month', async () => {
    remaining = 150
    await narrateChapters('test-book', ['01'], deps, { all: false })
    const tf = JSON.parse(fs.readFileSync(path.join(tmp, 'content/books/test-book/timings/01.json'), 'utf8'))
    expect(tf.complete).toBe(false)
    expect(verifyBook('test-book', ['01'])[0]!.status).toBe('partial')
    expect(readLedger().reduce((s, e) => s + e.credits, 0)).toBeLessThanOrEqual(150)
    remaining = 10_000
    await narrateChapters('test-book', ['01'], deps, { all: false })
    expect(verifyBook('test-book', ['01'])[0]!.status).toBe('ok')
  })

  it('does nothing when the person does not confirm', async () => {
    await narrateChapters('test-book', ['01'], { ...deps, confirm: async () => false }, { all: false })
    expect(calls.length).toBe(0)
  })

  it('makes short voice samples and nothing else', async () => {
    const out = await narrateSamples('test-book', ['voice-a', 'voice-b'], deps, path.join(tmp, 'samples'))
    expect(out).toHaveLength(2)
    expect(calls.every((c) => c.text.length <= config.sampleChars)).toBe(true)
  })

  it('refuses a book whose rights are not checked', async () => {
    const f = path.join(tmp, 'content/books/test-book/book.json')
    const book = JSON.parse(fs.readFileSync(f, 'utf8'))
    book.rights.rightsChecked = false
    fs.writeFileSync(f, JSON.stringify(book))
    await expect(narrateChapters('test-book', ['01'], deps, { all: false })).rejects.toThrow(/rightsChecked/)
    expect(calls.length).toBe(0)
  })
})

describe('retries', () => {
  const response = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status })
  const opts = (statuses: number[]): ClientOptions & { seen: number[] } => {
    const seen: number[] = []
    return { apiKey: 'k', retryBaseMs: 1, sleep: async () => {}, seen, fetchImpl: async () => { const s = statuses[seen.length] ?? 200; seen.push(s); return response(s) } }
  }
  it('retries rate limits and server errors with backoff', async () => {
    const o = opts([429, 503, 200])
    await callApi('/x', { method: 'GET' }, o)
    expect(o.seen).toEqual([429, 503, 200])
  })
  it('gives up after 5 retries', async () => {
    const o = opts([500, 500, 500, 500, 500, 500, 500])
    await expect(callApi('/x', { method: 'GET' }, { ...o, maxRetries: 5 })).rejects.toBeInstanceOf(FatalApiError)
    expect(o.seen.length).toBe(6)
  })
  it('stops at once on authentication, quota and validation errors', async () => {
    for (const s of [401, 402, 422]) {
      const o = opts([s, 200])
      await expect(callApi('/x', { method: 'GET' }, o)).rejects.toBeInstanceOf(FatalApiError)
      expect(o.seen).toEqual([s])
    }
  })
})
