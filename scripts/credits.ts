// pnpm credits: your real ElevenLabs balance and when it renews. Free to run.
import { config } from '../katha.config.ts'
import { requireApiKey } from './lib/env.ts'
import { getSubscription } from './lib/elevenlabs.ts'
import { readLedger } from './lib/store.ts'

const sub = await getSubscription({ apiKey: requireApiKey(), maxRetries: config.maxRetries, retryBaseMs: config.retryBaseMs })
const left = sub.character_limit - sub.character_count
console.log(`Plan: ${sub.tier} (${sub.status})`)
console.log(`Credits: ${sub.character_count.toLocaleString('en-IN')} used of ${sub.character_limit.toLocaleString('en-IN')}; ${left.toLocaleString('en-IN')} left.`)
if (sub.next_character_count_reset_unix) console.log(`Renews: ${new Date(sub.next_character_count_reset_unix * 1000).toString()}`)
if (sub.can_extend_character_limit) console.log('This account could go past its limit with usage billing. Keep that off; the scripts never use it.')
if (sub.tier === 'free') console.log('Free plan: no commercial use, and published audio must credit elevenlabs.io in its title (the scripts do this).')
const used = readLedger().reduce((s, e) => s + e.credits, 0)
console.log(`Recorded by these scripts so far: ${used.toLocaleString('en-IN')} credits.`)
