// Settings for the narration scripts. Facts checked in the ElevenLabs docs on 26 Dec 2026; see docs/decisions/0002-narration.md.
export const config = {
  /** Money the scripts may spend, in US dollars. 0 means free credits only. Raise it here if you ever choose to pay. */
  budgetUsd: 0,
  /** Free plan: 10,000 credits a month (elevenlabs.io/pricing). `pnpm credits` reads your real balance. */
  freeCreditsPerMonth: 10_000,
  /** Credits used per character, until a real run measures it. The docs do not list this per model. */
  creditsPerChar: { eleven_v4: 1, eleven_v4_turbo: 0.5, eleven_v3: 1, eleven_multilingual_v2: 1 } as Record<string, number>,
  /** The one-time price if you paid instead, per 1,000 characters (elevenlabs.io/pricing/api). */
  pricePerThousandCharsUsd: { eleven_v4: 0.08, eleven_v4_turbo: 0.04, eleven_v3: 0.08, eleven_multilingual_v2: 0.08 } as Record<string, number>,

  /** Default model. Alternative: eleven_multilingual_v2 (Hindi yes; Marathi, Gujarati, Bengali no). */
  defaultModel: 'eleven_v4',
  /** Per-request character limits from the ElevenLabs models page. */
  modelCharLimit: { eleven_v4: 100_000, eleven_v3: 5_000, eleven_multilingual_v2: 10_000, eleven_flash_v2_5: 40_000 } as Record<string, number>,
  /** Models that accept language_code. The API reference says eleven_multilingual_v2 does not. */
  modelsWithLanguageCode: ['eleven_v4', 'eleven_v4_turbo', 'eleven_v3', 'eleven_v3_conversational'],

  /**
   * Pieces are cut at paragraph breaks at or below this size (or the model's limit, if lower).
   * 4,000 rather than 8,000 so a month's free credits are not left half unused waiting for one big piece.
   */
  targetPieceChars: 4_000,
  /** Neighbouring text sent as previous_text / next_text, so pieces join smoothly. Request IDs expire after 30 minutes. */
  continuityChars: 300,
  /** Raw PCM lets the scripts measure each piece's length exactly. 44.1 kHz PCM needs the Pro tier; 24 kHz does not. */
  outputFormat: 'pcm_24000',
  loudnessLufs: -18,
  mp3BitrateKbps: 64,

  /** Voice samples, only if no voice has been chosen: the same passage, this long, in up to 3 voices. */
  sampleChars: 150,
  sampleVoiceIds: [] as string[],
  /** Longest text for `narrate <book> --try "<text>"`, used to check names and hard words. */
  tryMaxChars: 200,

  maxRetries: 5,
  retryBaseMs: 1_000,
}
