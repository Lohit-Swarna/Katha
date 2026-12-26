import fs from 'node:fs'
import { audioPath, chapterTextHash, loadBookUnchecked, loadChapter, loadTimings } from './content.ts'
import { mp3Ms } from './ffmpeg.ts'

export interface VerifyResult { chapter: string; status: 'ok' | 'pending' | 'partial' | 'failed'; problems: string[]; note?: string }

/**
 * Chapters with no audio yet are pending, not failures. A chapter narrated part-way is partial: the timed part must be sound.
 * Fails on missing audio, timings that overlap or run backwards, timed-range sentences without timings,
 * a last timing more than 1 s past the end of the file, or audio made from older text.
 */
export function verifyBook(slug: string, only?: string[]): VerifyResult[] {
  const book = loadBookUnchecked(slug)
  return (only ?? book.chapters).map((file) => {
    const problems: string[] = []
    const ch = loadChapter(slug, file)
    const tf = loadTimings(slug, file)
    if (!tf) return { chapter: file, status: 'pending', problems }
    const audio = audioPath(slug, tf.audioFile)
    if (!fs.existsSync(audio)) problems.push(`audio file ${tf.audioFile} is missing`)
    if (tf.textHash !== chapterTextHash(ch)) problems.push('the audio was made from older text; narrate this chapter again')
    const ids = ch.paragraphs.flatMap((p) => p.sentences.map((s) => s.id))
    const order = new Map(ids.map((id, i) => [id, i]))
    const unknown = tf.timings.filter((x) => !order.has(x.sentenceId))
    if (unknown.length) problems.push(`${unknown.length} timing(s) for sentences no longer in the text`)
    const lastIndex = tf.timings.reduce((m, x) => Math.max(m, order.get(x.sentenceId) ?? -1), -1)
    const covered = tf.complete ? ids : ids.slice(0, lastIndex + 1)
    const timed = new Set(tf.timings.map((x) => x.sentenceId))
    const untimed = covered.filter((id) => !timed.has(id))
    if (untimed.length) problems.push(`${untimed.length} sentence(s) without timings: ${untimed.slice(0, 8).join(', ')}`)
    tf.timings.forEach((x, i) => {
      if (x.endMs < x.startMs) problems.push(`timing for ${x.sentenceId} runs backwards`)
      const prev = tf.timings[i - 1]
      if (prev) {
        if (x.startMs < prev.endMs) problems.push(`timings for ${prev.sentenceId} and ${x.sentenceId} overlap`)
        if ((order.get(x.sentenceId) ?? 0) < (order.get(prev.sentenceId) ?? 0)) problems.push(`timings out of reading order at ${x.sentenceId}`)
      }
    })
    if (fs.existsSync(audio)) {
      const real = mp3Ms(audio)
      const last = tf.timings[tf.timings.length - 1]
      if (last && last.endMs > real + 1000) problems.push(`last timing ends ${((last.endMs - real) / 1000).toFixed(2)} s after the audio ends`)
      if (Math.abs(real - tf.durationMs) > 250) problems.push(`audio is ${real} ms long but the timings file says ${tf.durationMs} ms`)
    }
    if (problems.length) return { chapter: file, status: 'failed', problems }
    if (!tf.complete) return { chapter: file, status: 'partial', problems, note: `${covered.length} of ${ids.length} sentences narrated; the rest is pending` }
    return { chapter: file, status: 'ok', problems }
  })
}
