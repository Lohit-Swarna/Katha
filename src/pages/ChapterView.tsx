import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { sentenceIndexAt } from '../lib/audio/timings.ts'
import { audioUrl, type ChapterData, type ChapterSummary, type SiteBook } from '../lib/content/site.ts'
import { ArrowDownIcon, BackIcon, ForwardIcon, MoreIcon, PauseIcon, PlayIcon } from '../icons.tsx'
import { player, positionMs, seekBy, seekTo, usePlayer } from '../player/audio-player.ts'
import { phoneVoice, useHasHindiVoice } from '../player/phone-voice.ts'
import { t } from '../strings.ts'

type Mode = 'audio' | 'phone'
type Sleep = { kind: 'off' } | { kind: 'minutes'; minutes: number; until: number } | { kind: 'end' }

const SPEEDS = [0.8, 0.9, 1, 1.15] as const

interface Props { book: SiteBook; summary: ChapterSummary; data: ChapterData }

export function ChapterView({ book, summary, data }: Props) {
  const paragraphStarts = useMemo(() => {
    const starts: number[] = []
    let n = 0
    for (const para of data.chapter.paragraphs) { starts.push(n); n += para.sentences.length }
    return starts
  }, [data])
  const sentences = useMemo(
    () => data.chapter.paragraphs.flatMap((p, pIndex) => p.sentences.map((s) => ({ ...s, pIndex }))),
    [data],
  )
  const timings = useMemo(() => data.timings ?? [], [data])
  const indexById = useMemo(() => new Map(sentences.map((s, i) => [s.id, i])), [sentences])
  const timingById = useMemo(() => new Map(timings.map((tm) => [tm.sentenceId, tm])), [timings])
  const src = summary.audio ? audioUrl(import.meta.env.BASE_URL, book.slug, summary.audio.file) : null

  const hasHindi = useHasHindiVoice()
  const p = usePlayer()
  const [mode, setMode] = useState<Mode>(src ? 'audio' : 'phone')
  const [current, setCurrent] = useState(-1)
  const [following, setFollowing] = useState(true)
  const [phoneOn, setPhoneOn] = useState(false)
  const [rate, setRate] = useState(1)
  const [sleep, setSleep] = useState<Sleep>({ kind: 'off' })
  const sheet = useRef<HTMLDialogElement>(null)
  const ours = src !== null && p.src === src
  const audioPlaying = ours && p.playing
  const busy = audioPlaying || phoneOn
  const canAudio = src !== null
  const canPhone = hasHindi
  const activeMode: Mode = mode === 'audio' && canAudio ? 'audio' : 'phone'

  // Highlight follows the recorded voice, checked every frame while it plays.
  useEffect(() => {
    if (!audioPlaying) return
    let frame = 0
    const tick = () => {
      const k = sentenceIndexAt(timings, positionMs())
      const id = k >= 0 ? timings[k]!.sentenceId : null
      setCurrent(id ? (indexById.get(id) ?? -1) : -1)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [audioPlaying, timings, indexById])

  // Leaving the chapter stops its sound.
  useEffect(() => () => { phoneVoice.stop(); player.pause() }, [])

  // The page follows the voice until she scrolls away herself.
  useEffect(() => {
    if (!following || current < 0) return
    const el = document.querySelector(`[data-sid="${sentences[current]?.id}"]`)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
  }, [current, following, sentences])
  useEffect(() => {
    if (!busy) return
    const stop = () => setFollowing(false)
    const keys = (e: KeyboardEvent) => { if (['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(e.key) && e.target === document.body) stop() }
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchmove', stop, { passive: true })
    window.addEventListener('keydown', keys)
    return () => { window.removeEventListener('wheel', stop); window.removeEventListener('touchmove', stop); window.removeEventListener('keydown', keys) }
  }, [busy])

  // Sleep timer.
  useEffect(() => {
    if (sleep.kind !== 'minutes') return
    const id = window.setTimeout(() => { player.pause(); phoneVoice.stop(); setPhoneOn(false); setSleep({ kind: 'off' }) }, Math.max(0, sleep.until - Date.now()))
    return () => window.clearTimeout(id)
  }, [sleep])

  const loadAudio = useCallback(() => {
    if (!src) return
    player.load(src, { title: `${summary.title} · ${book.title} (elevenlabs.io)`, artist: book.author, album: t.appName })
  }, [src, summary.title, book.title, book.author])

  const startPhone = useCallback((from: number, speed = rate) => {
    player.pause()
    setMode('phone')
    setPhoneOn(true)
    setFollowing(true)
    phoneVoice.speak(sentences.map((s) => s.text), Math.max(0, from), speed, (i) => setCurrent(i), () => setPhoneOn(false))
  }, [rate, sentences])

  const playAudioAt = useCallback(async (ms: number | null) => {
    phoneVoice.stop()
    setPhoneOn(false)
    setMode('audio')
    loadAudio()
    if (ms !== null) seekTo(ms)
    player.setRate(rate)
    setFollowing(true)
    await player.play()
  }, [loadAudio, rate])

  const tapSentence = (i: number) => {
    const s = sentences[i]!
    const tm = timingById.get(s.id)
    setCurrent(i)
    if (tm && canAudio && (activeMode === 'audio' || !canPhone)) void playAudioAt(tm.startMs)
    else if (canPhone) startPhone(i)
  }

  const togglePlay = () => {
    if (busy) { player.pause(); phoneVoice.stop(); setPhoneOn(false); return }
    if (activeMode === 'audio') void playAudioAt(ours ? null : (current >= 0 ? (timingById.get(sentences[current]!.id)?.startMs ?? 0) : 0))
    else startPhone(current >= 0 ? current : 0)
  }

  const changeRate = (r: number) => {
    setRate(r)
    player.setRate(r)
    if (phoneOn) startPhone(current, r)
  }

  const backToLine = () => {
    setFollowing(true)
    document.querySelector(`[data-sid="${sentences[current]?.id}"]`)?.scrollIntoView({ block: 'center' })
  }

  const audioEndedEarly = ours && p.ended && summary.audio && !summary.audio.complete
  const lastTimed = timings.length ? (indexById.get(timings[timings.length - 1]!.sentenceId) ?? -1) : -1
  const next = book.chapters.find((c) => c.number === summary.number + 1)
  const prev = book.chapters.find((c) => c.number === summary.number - 1)
  const companion = data.chapter.companion

  return (
    <div className="pb-56">
      <main id="main">
      <header className="mx-auto max-w-2xl px-5 pt-6">
        <Link to={`/book/${book.slug}/`} className="inline-flex min-h-14 items-center text-lg text-quiet underline underline-offset-4">{t.chapter.contents}</Link>
        <p className="mt-2 text-lg text-quiet">{book.title} · {book.author}</p>
        <h1 className="mt-1 font-ui text-3xl font-semibold leading-snug">{summary.title}</h1>
      </header>

      {companion?.before && (
        <aside className="mx-auto mt-6 max-w-2xl px-5" aria-label={t.chapter.lastTime}>
          <div className="rounded-[28px] bg-soft p-5 text-lg leading-relaxed">
            <p className="font-semibold">{t.chapter.lastTime}</p>
            <p className="mt-1">{companion.before}</p>
            <p className="mt-2 text-base text-quiet">{t.chapter.companionNote}</p>
          </div>
        </aside>
      )}

      <article lang="hi" className="mx-auto mt-6 max-w-2xl px-5 font-book text-book leading-[1.8]">
        {data.chapter.paragraphs.map((para, pi) => {
          const start = paragraphStarts[pi]!
          return (
            <p key={para.id} className="mb-6">
              {para.sentences.map((s, k) => {
                const i = start + k
                return (
                  <span key={s.id}>
                    <span
                      data-sid={s.id}
                      onClick={() => tapSentence(i)}
                      className={`cursor-pointer rounded-md transition-colors duration-150 ${i === current ? 'bg-mark' : ''}`}
                      aria-current={i === current ? 'true' : undefined}
                    >{s.text}</span>{k < para.sentences.length - 1 ? ' ' : ''}
                  </span>
                )
              })}
            </p>
          )
        })}
      </article>

      <section className="mx-auto mt-10 max-w-2xl px-5" aria-label={t.chapter.end}>
        <p className="text-center text-lg text-quiet">— {t.chapter.end} —</p>
        {companion && (
          <div className="mt-6 rounded-[28px] bg-sheet p-6 text-lg leading-relaxed shadow-soft">
            <h2 className="font-semibold">{t.chapter.companionLabel}</h2>
            <p className="mt-1 text-base text-quiet">{t.chapter.companionNote}</p>
            <p className="mt-4">{companion.after}</p>
            <p className="mt-4 font-semibold">{t.chapter.question}</p>
            <p className="mt-1">{companion.question}</p>
          </div>
        )}
        <nav className="mt-8 flex flex-wrap gap-4">
          {next && <Link to={`/book/${book.slug}/${next.file}/`} className="btn-primary">{t.chapter.next}</Link>}
          {prev && <Link to={`/book/${book.slug}/${prev.file}/`} className="btn-quiet">{t.chapter.previous}</Link>}
        </nav>
      </section>
      </main>

      {!following && busy && (
        <button type="button" onClick={backToLine} className="btn-primary fixed inset-x-0 bottom-40 mx-auto w-max">
          <ArrowDownIcon /> {t.chapter.backToLine}
        </button>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-sheet/100 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]" role="region" aria-label={t.player.voiceChoice}>
        <div className="mx-auto max-w-2xl">
          {!canAudio && !canPhone && <p className="pb-2 text-lg">{t.chapter.noAudio}</p>}
          {activeMode === 'phone' && canPhone && <p className="pb-2 text-lg text-quiet">{t.player.phoneVoice}. {t.player.phoneVoiceNote}</p>}
          {p.error && ours && <p className="pb-2 text-lg" role="alert">{t.chapter.audioError}</p>}
          {audioEndedEarly && (
            <div className="pb-2 text-lg" role="status">
              <p>{t.chapter.partialAudio}</p>
              {canPhone && lastTimed + 1 < sentences.length && (
                <button type="button" className="btn-quiet mt-2" onClick={() => startPhone(lastTimed + 1)}>{t.chapter.continueWithPhone}</button>
              )}
            </div>
          )}
          {sleep.kind !== 'off' && (
            <p className="pb-2 text-lg text-quiet">{sleep.kind === 'end' ? t.player.sleepAtEnd : t.player.sleepOn(sleep.minutes)}</p>
          )}
          {(canAudio || canPhone) && (
            <div className="flex items-center justify-between gap-2">
              {activeMode === 'audio' ? (
                <button type="button" className="ctrl" onClick={() => { loadAudio(); seekBy(-15_000) }}><BackIcon /><span>{t.player.backShort}</span><span className="sr-only">{t.player.back15}</span></button>
              ) : (
                <button type="button" className="ctrl" onClick={() => startPhone(Math.max(0, current - 1))}><BackIcon /><span>{t.player.prevSentence}</span></button>
              )}
              <button type="button" className="play" onClick={togglePlay} aria-label={busy ? t.player.pause : t.player.play}>
                {busy ? <PauseIcon /> : <PlayIcon />}
              </button>
              {activeMode === 'audio' ? (
                <button type="button" className="ctrl" onClick={() => { loadAudio(); seekBy(15_000) }}><ForwardIcon /><span>{t.player.forwardShort}</span><span className="sr-only">{t.player.forward15}</span></button>
              ) : (
                <button type="button" className="ctrl" onClick={() => startPhone(Math.min(sentences.length - 1, current + 1))}><ForwardIcon /><span>{t.player.nextSentence}</span></button>
              )}
              <button type="button" className="ctrl" onClick={() => sheet.current?.showModal()}><MoreIcon /><span>{t.player.more}</span></button>
            </div>
          )}
        </div>
      </div>

      <dialog ref={sheet} className="sheet" aria-label={t.player.more}>
        <div className="space-y-6 p-6">
          {canAudio && canPhone && (
            <fieldset>
              <legend className="text-xl font-semibold">{t.player.voiceChoice}</legend>
              <div className="mt-3 flex flex-wrap gap-3">
                {(['audio', 'phone'] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={activeMode === m} className="chip" onClick={() => { player.pause(); phoneVoice.stop(); setPhoneOn(false); setMode(m) }}>
                    {m === 'audio' ? t.player.recordedVoice : t.player.phoneVoice}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend className="text-xl font-semibold">{t.player.speed}</legend>
            <div className="mt-3 flex flex-wrap gap-3">
              {SPEEDS.map((r) => (
                <button key={r} type="button" aria-pressed={rate === r} className="chip" onClick={() => changeRate(r)}>{r.toLocaleString('hi-IN')}×</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-xl font-semibold">{t.player.sleep}</legend>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" aria-pressed={sleep.kind === 'off'} className="chip" onClick={() => setSleep({ kind: 'off' })}>{t.player.sleepOff}</button>
              {[15, 30].map((m) => (
                <button key={m} type="button" aria-pressed={sleep.kind === 'minutes' && sleep.minutes === m} className="chip" onClick={() => setSleep({ kind: 'minutes', minutes: m, until: Date.now() + m * 60_000 })}>
                  {m === 15 ? t.player.sleep15 : t.player.sleep30}
                </button>
              ))}
              <button type="button" aria-pressed={sleep.kind === 'end'} className="chip" onClick={() => setSleep({ kind: 'end' })}>{t.player.sleepChapterEnd}</button>
            </div>
          </fieldset>
          {canAudio && <p className="text-lg text-quiet">{t.player.attribution}</p>}
          <button className="btn-primary w-full" type="button" onClick={() => sheet.current?.close()}>{t.player.close}</button>
        </div>
      </dialog>
    </div>
  )
}
