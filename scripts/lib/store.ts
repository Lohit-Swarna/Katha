import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import type { Alignment } from '../../src/lib/audio/timings.ts'
import { contentRoot } from './content.ts'

const repo = path.resolve(import.meta.dirname, '../..')

/** Paid pieces, kept so a rerun costs nothing. Git-ignored: back it up on your computer. */
export const cacheDir = (): string => path.resolve(process.env.KATHA_CACHE_DIR ?? path.join(repo, '.cache', 'tts'))

export interface CachedPiece { audioBase64: string; alignment: Alignment; requestId: string | null; credits: number; createdAt: string }

export function readCache(key: string): CachedPiece | null {
  const f = path.join(cacheDir(), `${key}.json`)
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as CachedPiece) : null
}
export function writeCache(key: string, piece: CachedPiece): void {
  fs.mkdirSync(cacheDir(), { recursive: true })
  const f = path.join(cacheDir(), `${key}.json`)
  fs.writeFileSync(`${f}.tmp`, JSON.stringify(piece))
  fs.renameSync(`${f}.tmp`, f)
}

export interface LedgerEntry {
  at: string
  book: string
  chapter: string
  kind: 'sample' | 'try' | 'chapter'
  characters: number
  credits: number
  costUsd: number
  cacheKey: string
}

/** What has been used, committed with the content so it is never forgotten. Holds no secrets. */
export const ledgerPath = (): string => path.join(contentRoot(), 'usage-ledger.json')
export function readLedger(): LedgerEntry[] {
  const f = ledgerPath()
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as LedgerEntry[]) : []
}
export function appendLedger(e: LedgerEntry): void {
  const all = [...readLedger(), e]
  fs.mkdirSync(path.dirname(ledgerPath()), { recursive: true })
  fs.writeFileSync(ledgerPath(), `${JSON.stringify(all, null, 2)}\n`)
}

export type Confirm = (question: string, expected: string) => Promise<boolean>

/** The person must type `expected` exactly. */
export const terminalConfirm: Confirm = async (question, expected) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await rl.question(`${question}\nType ${expected} to go ahead, or anything else to stop: `)
    return answer.trim() === expected
  } finally {
    rl.close()
  }
}
