import { describe, expect, it } from 'vitest'
import { layoutPiece, splitIntoPieces } from '../../src/lib/audio/chunk.ts'
import { toSpeechText } from '../../src/lib/audio/pronounce.ts'
import { combinePieceTimings, rangeTimes, sentenceIndexAt, type Alignment } from '../../src/lib/audio/timings.ts'

/** A pretend alignment: each character lasts `step` seconds, starting at `start`. */
function fakeAlignment(text: string, step = 0.05, start = 0.1): Alignment {
  const chars = Array.from(text)
  return {
    characters: chars,
    character_start_times_seconds: chars.map((_, i) => start + i * step),
    character_end_times_seconds: chars.map((_, i) => start + (i + 1) * step),
  }
}

describe('timings', () => {
  it('times each sentence from its first to its last character', () => {
    const { text, ranges } = layoutPiece([{ id: 's1', text: 'एक।', paragraphId: 'p1' }, { id: 's2', text: 'दो।', paragraphId: 'p1' }])
    const times = rangeTimes(text, ranges, fakeAlignment(text))
    expect(times[0]!.start).toBeCloseTo(0.1)
    expect(times[1]!.start).toBeCloseTo(0.1 + 4 * 0.05)
  })
  it('offsets each piece by the measured length of the audio before it, not its last timestamp', () => {
    // Piece 1's last character ends at 1.0 s, but its audio is 2.5 s long (trailing silence).
    const { timings } = combinePieceTimings([
      { sentenceIds: ['a'], times: [{ start: 0.1, end: 1.0 }], measuredDurationSec: 2.5 },
      { sentenceIds: ['b'], times: [{ start: 0.2, end: 1.2 }], measuredDurationSec: 1.5 },
    ], 4000)
    expect(timings).toEqual([{ sentenceId: 'a', startMs: 100, endMs: 1000 }, { sentenceId: 'b', startMs: 2700, endMs: 3700 }])
  })
  it('keeps timings in order and inside the file', () => {
    const { timings } = combinePieceTimings([{ sentenceIds: ['a', 'b'], times: [{ start: 0, end: 1.2 }, { start: 1.1, end: 9 }], measuredDurationSec: 5 }], 5000)
    expect(timings[1]).toEqual({ sentenceId: 'b', startMs: 1200, endMs: 5000 })
  })
  it('reports sentences that got no timing', () => {
    const { missing } = combinePieceTimings([{ sentenceIds: ['a', 'b'], times: [{ start: 0, end: 1 }, null], measuredDurationSec: 2 }], 2000)
    expect(missing).toEqual(['b'])
  })
  it('finds the sentence playing at a moment', () => {
    const t = [{ sentenceId: 'a', startMs: 0, endMs: 900 }, { sentenceId: 'b', startMs: 1000, endMs: 1900 }]
    expect(sentenceIndexAt(t, 0)).toBe(0)
    expect(sentenceIndexAt(t, 950)).toBe(0)
    expect(sentenceIndexAt(t, 1000)).toBe(1)
    expect(sentenceIndexAt([{ sentenceId: 'a', startMs: 200, endMs: 900 }], 100)).toBe(-1)
  })
})

describe('pronunciation', () => {
  it('changes only the spoken text and maps timings back to the original sentence', () => {
    const original = 'डॉ. मोटेराम आए। मोटेरामजी बैठे।'
    const { speech, origToSpeech } = toSpeechText(original, { 'डॉ.': 'डॉक्टर', 'मोटेराम': 'मोटे-राम' })
    expect(speech).toBe('डॉक्टर मोटे-राम आए। मोटेरामजी बैठे।') // whole words only
    const secondStart = original.indexOf('मोटेरामजी')
    expect(speech.slice(origToSpeech[secondStart]!)).toBe('मोटेरामजी बैठे।')
    const times = rangeTimes(speech, [[origToSpeech[secondStart]!, origToSpeech[original.length]!]], fakeAlignment(speech, 0.1, 0))
    expect(times[0]!.start).toBeCloseTo(speech.indexOf('मोटेरामजी') * 0.1)
  })
})

describe('pieces', () => {
  const para = (id: string, n: number, len: number) => ({ id, sentences: Array.from({ length: n }, (_, i) => ({ id: `${id}s${i}`, text: 'क'.repeat(len - 1) + '।' })) })
  it('cuts at paragraph breaks and never inside a sentence', () => {
    const pieces = splitIntoPieces([para('p1', 3, 30), para('p2', 3, 30), para('p3', 3, 30)], 200)
    expect(pieces.map((p) => p.sentences.map((s) => s.paragraphId)[0])).toEqual(['p1', 'p3'])
    for (const p of pieces) expect(p.text.length).toBeLessThanOrEqual(200)
  })
  it('splits a long paragraph between sentences', () => {
    const pieces = splitIntoPieces([para('p1', 10, 50)], 120)
    expect(pieces.every((p) => p.text.length <= 120)).toBe(true)
    expect(pieces.flatMap((p) => p.sentences).length).toBe(10)
  })
})
