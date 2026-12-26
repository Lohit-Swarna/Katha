// GitHub Pages publishes at most 1 GB. Warns at 70% and fails past the limit.
import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const LIMIT = 1024 ** 3
const WARN = 0.7
const dir = path.resolve(process.cwd(), process.argv[2] ?? 'dist')
const size = (p: string): number => (statSync(p).isDirectory() ? readdirSync(p).reduce((s, f) => s + size(path.join(p, f)), 0) : statSync(p).size)
const total = size(dir)
const audio = (() => { try { return size(path.join(dir, 'audio')) } catch { return 0 } })()
const mb = (n: number) => `${(n / 1024 ** 2).toFixed(1)} MB`
console.log(`Site: ${mb(total)} of the 1 GB GitHub Pages limit (${((total / LIMIT) * 100).toFixed(1)}%). Audio: ${mb(audio)}.`)
if (total > LIMIT) { console.error('Over the GitHub Pages limit.'); process.exit(1) }
if (total > LIMIT * WARN) console.warn(`::warning::The site is over ${WARN * 100}% of the GitHub Pages size limit. Plan where the audio goes next.`)
