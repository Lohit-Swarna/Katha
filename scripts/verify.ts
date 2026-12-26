// pnpm verify <book> [--chapter N]
import { verifyBook } from './lib/verify-core.ts'

const [slug, ...rest] = process.argv.slice(2)
if (!slug) { console.error('Usage: pnpm verify <book> [--chapter N]'); process.exit(2) }
const ci = rest.indexOf('--chapter')
const only = ci >= 0 ? [String(Number(rest[ci + 1])).padStart(2, '0')] : undefined
const results = verifyBook(slug, only)
const words = { ok: 'narrated, all checks passed', pending: 'pending: no recorded audio yet (Phone voice covers it)', partial: 'partly narrated', failed: 'FAILED' }
for (const r of results) {
  console.log(`Chapter ${r.chapter}: ${words[r.status]}${r.note ? ` (${r.note})` : ''}`)
  for (const p of r.problems) console.log(`  - ${p}`)
}
const failed = results.filter((r) => r.status === 'failed').length
console.log(`${results.length} chapter(s): ${results.filter((r) => r.status === 'ok').length} narrated, ${results.filter((r) => r.status === 'partial').length} partial, ${results.filter((r) => r.status === 'pending').length} pending, ${failed} failed.`)
if (failed) process.exit(1)
