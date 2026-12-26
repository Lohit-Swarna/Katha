// A stand-in for ElevenLabs used by every test: a tone per character, then half a second of silence,
// with matching character timestamps. Tests never call the real service and never use credits.
import type { TtsRequestKey } from '../scripts/lib/cache.ts'
import type { Subscription, TtsResult } from '../scripts/lib/elevenlabs.ts'

export const FAKE_RATE = 24000
export const FAKE_CHAR_SEC = 0.06
export const FAKE_TAIL_SEC = 0.5

export function fakeTts(calls: TtsRequestKey[] = []) {
  return async (req: TtsRequestKey): Promise<TtsResult> => {
    calls.push(req)
    const chars = Array.from(req.text)
    const seconds = chars.length * FAKE_CHAR_SEC + FAKE_TAIL_SEC
    const pcm = Buffer.alloc(Math.round(seconds * FAKE_RATE) * 2)
    for (let i = 0; i < Math.round(chars.length * FAKE_CHAR_SEC * FAKE_RATE); i++) pcm.writeInt16LE(Math.round(Math.sin(i / 8) * 8000), i * 2)
    return {
      audioBase64: pcm.toString('base64'),
      alignment: {
        characters: chars,
        character_start_times_seconds: chars.map((_, i) => i * FAKE_CHAR_SEC),
        character_end_times_seconds: chars.map((_, i) => (i + 1) * FAKE_CHAR_SEC),
      },
      requestId: `req-${calls.length}`,
      characterCount: req.text.length,
    }
  }
}

export const fakeSubscription = (remaining: () => number) => async (): Promise<Subscription> =>
  ({ tier: 'free', status: 'free', character_count: 10_000 - remaining(), character_limit: 10_000, next_character_count_reset_unix: null })
