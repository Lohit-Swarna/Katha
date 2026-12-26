// The narration pipeline: plan pieces, check the allowance, call ElevenLabs only for what is not cached,
// join and normalise with ffmpeg, and write hash-named MP3s plus sentence timings.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { config } from '../../katha.config.ts'
import { checkAllowance, costUsd, type AllowanceCheck } from '../../src/lib/audio/budget.ts'
import { layoutPiece, splitIntoPieces, type Piece } from '../../src/lib/audio/chunk.ts'
import { toSpeechText } from '../../src/lib/audio/pronounce.ts'
import { combinePieceTimings, rangeTimes } from '../../src/lib/audio/timings.ts'
import type { Book, TimingsFile } from '../../src/lib/content/schema.ts'
import { cacheKey, type TtsRequestKey } from './cache.ts'
import { audioPath, chapterTextHash, loadBookUnchecked, loadChapter, loadPronunciation, loadTimings, timingsPath } from './content.ts'
import { getSubscription, textToSpeechWithTimestamps, type ClientOptions, type Subscription, type TtsResult } from './elevenlabs.ts'
import { joinAndMaster, mp3Ms, pieceToWav } from './ffmpeg.ts'
import { appendLedger, readCache, readLedger, writeCache, type Confirm, type LedgerEntry } from './store.ts'

export interface Deps {
  /** Client options with the key. Called only when ElevenLabs is actually needed. */
  client: () => ClientOptions
  confirm: Confirm
  log: (msg: string) => void
  /** Stand-ins for tests, so tests never call ElevenLabs. */
  tts?: (req: TtsRequestKey, opts: ClientOptions) => Promise<TtsResult>
  subscription?: (opts: ClientOptions) => Promise<Subscription>
}

export interface PlannedPiece {
  piece: Piece
  req: TtsRequestKey
  key: string
  cached: boolean
  speechRanges: Array<[number, number]>
}

const price = (model: string): number => {
  const p = config.pricePerThousandCharsUsd[model]
  if (p === undefined) throw new Error(`No price in katha.config.ts for model ${model}.`)
  return p
}
const creditsFor = (model: string, chars: number): number => Math.ceil(chars * (config.creditsPerChar[model] ?? 1))
const pieceLimit = (model: string): number => Math.min(config.targetPieceChars, config.modelCharLimit[model] ?? config.targetPieceChars)

function requestBase(book: Book, voiceId: string) {
  const modelId = book.voice.modelId
  return {
    voiceId,
    modelId,
    voiceSettings: book.voice.settings as Record<string, unknown>,
    outputFormat: config.outputFormat,
    languageCode: config.modelsWithLanguageCode.includes(modelId) ? book.language : null,
    seed: book.voice.seed ?? null,
  }
}

/** Plans one chapter's requests. Spends nothing and calls nobody. */
export function planChapter(slug: string, file: string, voiceIdOverride?: string): { book: Book; pieces: PlannedPiece[] } {
  const book = loadBookUnchecked(slug)
  const chapter = loadChapter(slug, file)
  const dict = loadPronunciation(slug)
  const base = requestBase(book, voiceIdOverride ?? book.voice.voiceId)
  const raw = splitIntoPieces(chapter.paragraphs, pieceLimit(base.modelId))
  const speech = raw.map((p) => {
    const { text, ranges } = layoutPiece(p.sentences)
    const st = toSpeechText(text, dict)
    return { speech: st.speech, ranges: ranges.map(([a, b]) => [st.origToSpeech[a]!, st.origToSpeech[b]!] as [number, number]) }
  })
  const pieces = raw.map((piece, i) => {
    const prev = i > 0 ? speech[i - 1]!.speech : null
    const next = i + 1 < speech.length ? speech[i + 1]!.speech : null
    const req: TtsRequestKey = {
      ...base,
      text: speech[i]!.speech,
      previousText: prev ? prev.slice(-config.continuityChars) : null,
      nextText: next ? next.slice(0, config.continuityChars) : null,
    }
    const key = cacheKey(req)
    return { piece, req, key, cached: readCache(key) !== null, speechRanges: speech[i]!.ranges }
  })
  return { book, pieces }
}

function assertMayNarrate(book: Book) {
  if (book.rights.rightsChecked !== true) throw new Error(`rightsChecked is not true for "${book.slug}". Narration waits until you have checked the rights.`)
}

async function allowance(deps: Deps, book: Book, uncached: PlannedPiece[]): Promise<{ check: AllowanceCheck; sub: Subscription }> {
  const opts = deps.client()
  const sub = await (deps.subscription ?? getSubscription)(opts)
  if (sub.can_extend_character_limit) deps.log('Note: this ElevenLabs account could go past its limit with usage billing. The scripts never do; keep it switched off.')
  const remaining = sub.character_limit - sub.character_count
  const moneySpent = readLedger().reduce((s, e) => s + e.costUsd, 0)
  const check = checkAllowance({
    pieceCredits: uncached.map((p) => creditsFor(book.voice.modelId, p.req.text.length)),
    pieceChars: uncached.map((p) => p.req.text.length),
    remainingCredits: remaining,
    tier: sub.tier,
    pricePerThousand: price(book.voice.modelId),
    budgetUsd: config.budgetUsd,
    moneySpentUsd: moneySpent,
  })
  deps.log(`ElevenLabs plan: ${sub.tier}. Credits used ${sub.character_count.toLocaleString('en-IN')} of ${sub.character_limit.toLocaleString('en-IN')}; ${remaining.toLocaleString('en-IN')} left` +
    (sub.next_character_count_reset_unix ? `, renewing on ${new Date(sub.next_character_count_reset_unix * 1000).toDateString()}.` : '.'))
  return { check, sub }
}

async function fetchPiece(p: { req: TtsRequestKey; key: string }, deps: Deps, meta: { book: string; chapter: string; kind: LedgerEntry['kind']; tier: string }) {
  const cached = readCache(p.key)
  if (cached) return cached
  deps.log(`  Sending ${p.req.text.length.toLocaleString('en-IN')} characters to ElevenLabs…`)
  const opts = deps.client()
  const result = await (deps.tts ?? textToSpeechWithTimestamps)(p.req, opts)
  const credits = result.characterCount ?? creditsFor(p.req.modelId, p.req.text.length)
  const entry = { audioBase64: result.audioBase64, alignment: result.alignment, requestId: result.requestId, credits, createdAt: new Date().toISOString() }
  writeCache(p.key, entry)
  appendLedger({
    at: entry.createdAt, book: meta.book, chapter: meta.chapter, kind: meta.kind,
    characters: p.req.text.length, credits,
    costUsd: meta.tier === 'free' ? 0 : costUsd(p.req.text.length, price(p.req.modelId)),
    cacheKey: p.key,
  })
  return entry
}

const fileHash = (parts: string[]): string => createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 16)

/** Builds the chapter's MP3 and timings from its longest run of cached pieces. Returns null if none are cached. */
export function renderChapter(slug: string, file: string, deps: Pick<Deps, 'log'>): TimingsFile | null {
  const { book, pieces } = planChapter(slug, file)
  const done: PlannedPiece[] = []
  for (const p of pieces) { if (!readCache(p.key)) break; done.push(p) }
  if (done.length === 0) return null
  const chapter = loadChapter(slug, file)
  const complete = done.length === pieces.length
  const audioFile = `${fileHash([chapterTextHash(chapter), ...done.map((p) => p.key), String(config.loudnessLufs), String(config.mp3BitrateKbps)])}.mp3`
  const work = fs.mkdtempSync(path.join(os.tmpdir(), `katha-${slug}-${file}-`))
  try {
    const parts: Array<{ sentenceIds: string[]; times: ReturnType<typeof rangeTimes>; measuredDurationSec: number }> = []
    const wavs: string[] = []
    done.forEach((p, i) => {
      const data = readCache(p.key)!
      const wav = path.join(work, `${String(i).padStart(3, '0')}.wav`)
      const seconds = pieceToWav(Buffer.from(data.audioBase64, 'base64'), p.req.outputFormat, wav)
      wavs.push(wav)
      parts.push({ sentenceIds: p.piece.sentences.map((s) => s.id), times: rangeTimes(p.req.text, p.speechRanges, data.alignment), measuredDurationSec: seconds })
    })
    const out = audioPath(slug, audioFile)
    joinAndMaster(wavs, out, config.loudnessLufs, config.mp3BitrateKbps, {
      title: `${chapter.title} · ${book.title} (elevenlabs.io)`,
      artist: book.author,
      album: 'कथा',
      comment: 'Narration made with elevenlabs.io',
    })
    const durationMs = mp3Ms(out)
    const { timings, missing } = combinePieceTimings(parts, durationMs)
    if (missing.length) deps.log(`  Warning: ${missing.length} sentence(s) got no timing: ${missing.slice(0, 10).join(', ')}`)
    const old = loadTimings(slug, file)
    const tf: TimingsFile = { audioFile, complete, durationMs, textHash: chapterTextHash(chapter), voiceId: book.voice.voiceId, modelId: book.voice.modelId, timings }
    fs.mkdirSync(path.dirname(timingsPath(slug, file)), { recursive: true })
    fs.writeFileSync(timingsPath(slug, file), `${JSON.stringify(tf, null, 2)}\n`)
    if (old && old.audioFile !== audioFile && fs.existsSync(audioPath(slug, old.audioFile))) fs.rmSync(audioPath(slug, old.audioFile))
    deps.log(`  Chapter ${file}: ${(durationMs / 60000).toFixed(1)} min, ${timings.length} sentences timed, ${complete ? 'complete' : `${done.length} of ${pieces.length} pieces (the rest waits for next month's credits)`}.`)
    return tf
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
}

/** Narrates chapters in order, within the free credits left, and saves its place for next month. */
export async function narrateChapters(slug: string, files: string[], deps: Deps, opts: { all: boolean }): Promise<void> {
  const book = loadBookUnchecked(slug)
  assertMayNarrate(book)
  if (!book.voice.voiceId) throw new Error(`No voice chosen for "${slug}". Put the voice ID in content/books/${slug}/book.json (voice.voiceId).`)
  const plans = files.map((f) => ({ file: f, ...planChapter(slug, f) }))
  const uncached = plans.flatMap((p) => p.pieces.filter((x) => !x.cached).map((x) => ({ ...x, file: p.file })))
  if (uncached.length === 0) {
    deps.log('Everything asked for is already narrated. Rebuilding the audio files costs nothing.')
  } else {
    const { check, sub } = await allowance(deps, book, uncached)
    const chars = uncached.slice(0, check.allowedPieces).reduce((s, p) => s + p.req.text.length, 0)
    deps.log(`To narrate: ${uncached.length} piece(s), about ${check.creditsNeeded.toLocaleString('en-IN')} credits. ` +
      `Now: ${check.allowedPieces} piece(s), ${chars.toLocaleString('en-IN')} characters, about ${check.creditsAllowed.toLocaleString('en-IN')} credits` +
      (check.moneyUsd > 0 ? `, $${check.moneyUsd.toFixed(2)}` : ', no money') + '.')
    if (check.reason) deps.log(`Stopping after that, because ${check.reason}. Run the same command next month to continue.`)
    if (check.allowedPieces > 0) {
      const expected = opts.all ? `use ${check.creditsAllowed} credits` : 'yes'
      if (!(await deps.confirm(`Narrate ${chars.toLocaleString('en-IN')} characters now?`, expected))) { deps.log('Stopped. Nothing was used.'); return }
      for (const p of uncached.slice(0, check.allowedPieces)) await fetchPiece(p, deps, { book: slug, chapter: p.file, kind: 'chapter', tier: sub.tier })
    }
  }
  for (const p of plans) renderChapter(slug, p.file, deps)
}

/** Picks about `chars` characters from the start of the first chapter, ending at a sentence. */
export function samplePassage(slug: string, chars: number): Piece['sentences'] {
  const book = loadBookUnchecked(slug)
  const first = book.chapters[0]
  if (!first) throw new Error(`"${slug}" has no chapters yet. Import chapter 1 first.`)
  const out: Piece['sentences'] = []
  for (const p of loadChapter(slug, first).paragraphs)
    for (const s of p.sentences) {
      const next = [...out, { ...s, paragraphId: p.id }]
      if (out.length > 0 && layoutPiece(next).text.length > chars) return out
      out.push({ ...s, paragraphId: p.id })
    }
  return out
}

async function shortRecordings(slug: string, texts: Array<{ voiceId: string; text: string; name: string }>, kind: 'sample' | 'try', deps: Deps, outDir: string): Promise<string[]> {
  const book = loadBookUnchecked(slug)
  assertMayNarrate(book)
  const dict = loadPronunciation(slug)
  const planned = texts.map((x) => {
    const req: TtsRequestKey = { ...requestBase(book, x.voiceId), text: toSpeechText(x.text, dict).speech, previousText: null, nextText: null }
    const key = cacheKey(req)
    return { req, key, name: x.name, cached: readCache(key) !== null }
  })
  const uncached = planned.filter((p) => !p.cached)
  let tier = 'free'
  if (uncached.length) {
    const { check, sub } = await allowance(deps, book, uncached.map((p) => ({ ...p, piece: { sentences: [], text: '' }, speechRanges: [] })))
    tier = sub.tier
    if (check.allowedPieces < uncached.length) throw new Error(`Stopped: ${check.reason ?? 'not enough credits'}. Nothing was used.`)
    const chars = uncached.reduce((s, p) => s + p.req.text.length, 0)
    if (!(await deps.confirm(`Send ${chars} characters (${uncached.length} recording(s)) to ElevenLabs?`, 'yes'))) { deps.log('Stopped. Nothing was used.'); return [] }
  }
  const outputs: string[] = []
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'katha-short-'))
  try {
    for (const p of planned) {
      const data = await fetchPiece(p, deps, { book: slug, chapter: kind, kind, tier })
      const wav = path.join(work, `${p.key}.wav`)
      pieceToWav(Buffer.from(data.audioBase64, 'base64'), p.req.outputFormat, wav)
      const out = path.join(outDir, `${p.name}.mp3`)
      joinAndMaster([wav], out, config.loudnessLufs, config.mp3BitrateKbps, { title: `${book.title} (elevenlabs.io)` })
      outputs.push(out)
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
  return outputs
}

/** The same short passage in up to 3 voices, for choosing a narrator. Then stop. */
export async function narrateSamples(slug: string, voiceIds: string[], deps: Deps, outDir: string): Promise<string[]> {
  if (voiceIds.length === 0 || voiceIds.length > 3) throw new Error('Put 1 to 3 voice IDs in sampleVoiceIds in katha.config.ts (see `pnpm voices`).')
  const text = layoutPiece(samplePassage(slug, config.sampleChars)).text
  const out = await shortRecordings(slug, voiceIds.map((v, i) => ({ voiceId: v, text, name: `${slug}-sample-${i + 1}-${v}` })), 'sample', deps, outDir)
  if (out.length) deps.log(`Samples:\n${out.map((o) => `  ${path.relative(process.cwd(), o)}`).join('\n')}\nListen with Maa, then put the chosen ID in content/books/${slug}/book.json (voice.voiceId).`)
  return out
}

/** One or two sentences in the chosen voice, to check names and hard words before a chapter. */
export async function narrateTry(slug: string, text: string, deps: Deps, outDir: string): Promise<string[]> {
  const book = loadBookUnchecked(slug)
  if (!book.voice.voiceId) throw new Error('Choose a voice first (voice.voiceId in book.json).')
  if (text.length > config.tryMaxChars) throw new Error(`Keep the test text under ${config.tryMaxChars} characters.`)
  const name = `${slug}-try-${createHash('sha256').update(text).digest('hex').slice(0, 8)}`
  const out = await shortRecordings(slug, [{ voiceId: book.voice.voiceId, text, name }], 'try', deps, outDir)
  if (out.length) deps.log(`Listen: ${path.relative(process.cwd(), out[0]!)}. If a word is wrong, add it to content/books/${slug}/pronunciation.json and try again.`)
  return out
}
