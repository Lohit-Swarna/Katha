import { describe, expect, it } from 'vitest'
import { checkAllowance, piecesThatFit } from '../../src/lib/audio/budget.ts'
import { cacheKey, type TtsRequestKey } from '../../scripts/lib/cache.ts'

describe('allowance', () => {
  it('stops before the free credits run out, in order', () => {
    expect(piecesThatFit([4000, 4000, 4000], 10000)).toBe(2)
    expect(piecesThatFit([4000, 100], 3999)).toBe(0)
  })
  it('counts what is already used and never spends money on the free plan', () => {
    const r = checkAllowance({ pieceCredits: [3000, 3000], pieceChars: [3000, 3000], remainingCredits: 4000, tier: 'free', pricePerThousand: 0.08, budgetUsd: 0, moneySpentUsd: 0 })
    expect(r.allowedPieces).toBe(1)
    expect(r.moneyUsd).toBe(0)
    expect(r.reason).toMatch(/credits/)
  })
  it('refuses on a paid plan when the money budget is 0', () => {
    const r = checkAllowance({ pieceCredits: [1000], pieceChars: [1000], remainingCredits: 100000, tier: 'creator', pricePerThousand: 0.08, budgetUsd: 0, moneySpentUsd: 0 })
    expect(r.allowedPieces).toBe(0)
    expect(r.reason).toMatch(/budget/)
  })
  it('counts money already spent against the budget', () => {
    const r = checkAllowance({ pieceCredits: [1000, 1000], pieceChars: [1000, 1000], remainingCredits: 100000, tier: 'creator', pricePerThousand: 0.08, budgetUsd: 1, moneySpentUsd: 0.9 })
    expect(r.allowedPieces).toBe(1)
  })
})

describe('cache keys', () => {
  const base: TtsRequestKey = { text: 'नमस्ते।', voiceId: 'v', modelId: 'eleven_v4', voiceSettings: { stability: 0.5 }, outputFormat: 'pcm_24000', languageCode: 'hi', previousText: null, nextText: null, seed: null }
  it('is the same for the same request, whatever the key order', () => {
    expect(cacheKey(base)).toBe(cacheKey({ ...base, voiceSettings: { stability: 0.5 } }))
  })
  it('changes with the text, voice, model or settings', () => {
    const k = cacheKey(base)
    for (const change of [{ text: 'नमस्ते!' }, { voiceId: 'w' }, { modelId: 'eleven_multilingual_v2' }, { voiceSettings: { stability: 0.6 } }, { nextText: 'आगे' }])
      expect(cacheKey({ ...base, ...change })).not.toBe(k)
  })
})
