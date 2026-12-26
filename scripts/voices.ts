// pnpm voices: lists voices this account can use through the API. Free to run.
// On the free plan, Voice Library voices cannot be used through the API, so pick from ElevenLabs' default voices.
import { config } from '../katha.config.ts'
import { requireApiKey } from './lib/env.ts'
import { listMyVoices } from './lib/elevenlabs.ts'

const voices = await listMyVoices({ apiKey: requireApiKey(), maxRetries: config.maxRetries, retryBaseMs: config.retryBaseMs })
const hindi = (v: (typeof voices)[number]) => v.verified_languages?.some((l) => l.language === 'hi') || /hindi/i.test(`${v.labels?.language ?? ''} ${v.labels?.accent ?? ''}`)
const sorted = [...voices].sort((a, b) => Number(hindi(b)) - Number(hindi(a)))
for (const v of sorted) {
  const labels = Object.entries(v.labels ?? {}).map(([k, x]) => `${k}: ${x}`).join(', ')
  console.log(`${hindi(v) ? '[Hindi] ' : ''}${v.voice_id}  ${v.name}${labels ? `  (${labels})` : ''}${v.preview_url ? `\n    preview: ${v.preview_url}` : ''}`)
}
console.log('\nListen to the previews first (free). Then either put the chosen ID in book.json (voice.voiceId),')
console.log('or put up to 3 IDs in sampleVoiceIds in katha.config.ts and run: pnpm narrate <book> --sample')
