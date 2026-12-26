import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { sentenceIndexAt } from '../lib/audio/timings.ts'
import { audioUrl, type ChapterData, type ChapterSummary, type SiteBook } from '../lib/content/site.ts'
import { ArrowDownIcon, BackIcon, ChevronLeftIcon, ForwardIcon, MoreIcon, PauseIcon, PlayIcon } from '../icons.tsx'
import { resumeMs } from '../lib/progress/progress.ts'
import { getProgress, progressReady, saveProgress } from '../progress-store.ts'
import { useSettings } from '../settings.ts'
import { player, positionMs, seekBy, seekTo, usePlayer } from '../player/audio-player.ts'
import { phoneVoice, useHasHindiVoice } from '../player/phone-voice.ts'
import { useT } from '../strings.ts'

type Mode = 'audio' | 'phone'
type Sleep = { kind: 'off' } | { kind: 'minutes'; minutes: number; until: number } | { kind: 'end' }

const SPEEDS = [0.8, 0.9, 1, 1.15] as const

interface Props { book: SiteBook; summary: ChapterSummary; data: ChapterData }

export function ChapterView({ book, summary, data }: Props) {
  const t = useT()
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
  const settings = useSettings()
  const navigate = useNavigate()
  const location = useLocation()
  const autoplayHere = (location.state as { autoplay?: boolean } | null)?.autoplay === true
  /** Where the recorded voice starts again, once: five seconds before where she stopped last time. */
  const resumeAt = useRef<number | null>(null)
  /** The top line on screen while she reads; used when nothing is playing. */
  const topLine = useRef(-1)
  /** Set once she has scrolled or played, so merely opening a chapter does not move her saved place. */
  const touched = useRef(false)
  const lastSpoken = useRef(-1)
  const [restored, setRestored] = useState(false)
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

  // Her place: what is being read aloud, or else the top line on screen.
  const save = useCallback((finished = false) => {
    if (!touched.current && !finished) return
    const i = current >= 0 && (busy || topLine.current < 0) ? current : Math.max(0, topLine.current)
    const s = sentences[i]
    if (!s) return
    const listeningNow = activeMode === 'audio' && ours && p.currentMs > 0
    saveProgress({
      slug: book.slug, file: summary.file, sentenceId: s.id,
      fraction: finished ? 1 : i / sentences.length,
      positionMs: listeningNow && !finished ? positionMs() : null,
      finished,
    })
  }, [current, busy, sentences, activeMode, ours, p.currentMs, book.slug, summary.file])
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save }, [save])

  // Opening a chapter goes back to where she was, unless she finished it.
  useEffect(() => {
    let live = true
    void progressReady().then(() => {
      if (!live) return
      const rec = getProgress(book.slug, summary.file)
      if (rec && !rec.finished) {
        const i = indexById.get(rec.sentenceId) ?? -1
        if (i >= 0) {
          setCurrent(i)
          topLine.current = i
          resumeAt.current = resumeMs(rec)
          document.querySelector(`[data-sid="${rec.sentenceId}"]`)?.scrollIntoView({ block: 'center' })
        }
      }
      setRestored(true)
    })
    return () => { live = false }
  }, [book.slug, summary.file, indexById])

  // Saves every 5 seconds while playing, when playing stops, when the phone hides the page, and on leaving.
  useEffect(() => {
    if (!busy) { saveRef.current(); return }
    touched.current = true
    const id = window.setInterval(() => saveRef.current(), 5_000)
    return () => window.clearInterval(id)
  }, [busy])
  useEffect(() => {
    const hide = () => saveRef.current()
    const vis = () => { if (document.visibilityState === 'hidden') hide() }
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', vis)
    return () => { window.removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', vis); hide() }
  }, [])

  // While she reads, the top line on screen is her place. Only scrolling she did herself counts,
  // not the page following the voice or returning to her place.
  const endMark = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (!restored) return
    let timer = 0
    let lastInput = 0
    const input = () => { lastInput = Date.now() }
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (Date.now() - lastInput > 2_000) return
        const spans = document.querySelectorAll<HTMLElement>('[data-sid]')
        for (const el of spans) {
          if (el.getBoundingClientRect().bottom > 96) {
            const i = indexById.get(el.dataset.sid ?? '') ?? -1
            if (i >= 0 && i !== topLine.current) { topLine.current = i; touched.current = true }
            break
          }
        }
        if (busy) return
        // Reading down to the end of the text finishes the chapter.
        const end = endMark.current?.getBoundingClientRect()
        if (end && touched.current && end.top < window.innerHeight) saveRef.current(true)
        else saveRef.current()
      }, 600)
    }
    const opts = { passive: true } as const
    for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) window.addEventListener(e, input, opts)
    window.addEventListener('scroll', onScroll, opts)
    return () => {
      for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const) window.removeEventListener(e, input)
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(timer)
    }
  }, [restored, indexById, busy])

  const loadAudio = useCallback(() => {
    if (!src) return
    player.load(src, { title: `${summary.title} · ${book.title} (elevenlabs.io)`, artist: book.author, album: t.appName })
  }, [src, summary.title, book.title, book.author, t.appName])

  const finishedListening = useRef(() => {})
  const startPhone = useCallback((from: number, speed = rate) => {
    player.pause()
    setMode('phone')
    setPhoneOn(true)
    setFollowing(true)
    touched.current = true
    phoneVoice.speak(sentences.map((s) => s.text), Math.max(0, from), speed, (i) => { lastSpoken.current = i; setCurrent(i) }, () => {
      setPhoneOn(false)
      if (lastSpoken.current === sentences.length - 1) finishedListening.current()
    })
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
    resumeAt.current = null
    const tm = timingById.get(s.id)
    setCurrent(i)
    if (tm && canAudio && (activeMode === 'audio' || !canPhone)) void playAudioAt(tm.startMs)
    else if (canPhone) startPhone(i)
  }

  const togglePlay = () => {
    if (busy) { player.pause(); phoneVoice.stop(); setPhoneOn(false); return }
    if (activeMode === 'audio') {
      const from = ours ? null : resumeAt.current ?? (current >= 0 ? (timingById.get(sentences[current]!.id)?.startMs ?? 0) : 0)
      resumeAt.current = null
      void playAudioAt(from)
    }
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

  // The end of listening: mark the chapter finished, then go on only if she switched that on in Settings.
  useEffect(() => {
    finishedListening.current = () => {
      saveRef.current(true)
      if (settings.autoplay && next && sleep.kind !== 'end') {
        void navigate(`/book/${book.slug}/${next.file}/`, { state: { autoplay: true } })
      }
      if (sleep.kind === 'end') setSleep({ kind: 'off' })
    }
  }, [settings.autoplay, next, sleep.kind, navigate, book.slug])
  const endedNow = ours && p.ended
  useEffect(() => {
    if (endedNow && summary.audio?.complete) finishedListening.current()
  }, [endedNow, summary.audio])

  // Arriving here by autoplay starts the voice once her place is known.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!autoplayHere || !restored || autoStarted.current) return
    const id = window.setTimeout(() => {
      autoStarted.current = true
      if (activeMode === 'audio' && canAudio) void playAudioAt(0)
      else if (canPhone) startPhone(0)
    }, 0)
    return () => window.clearTimeout(id)
  }, [autoplayHere, restored, activeMode, canAudio, canPhone, playAudioAt, startPhone])

  return (
    <div>
      <header className="mx-auto max-w-2xl">
        <Link to={`/book/${book.slug}/`} className="tap -ml-2 gap-1 pr-3 text-lg text-quiet hover:text-ink"><ChevronLeftIcon />{t.chapter.contents}</Link>
        <p lang={book.language} className="mt-3 text-lg text-quiet">{book.title}<span aria-hidden="true" className="mx-2">·</span>{book.author}</p>
        <h1 lang={book.language} className="mt-1 font-ui text-[2.2rem] leading-tight font-semibold">{summary.title}</h1>
      </header>

      {companion?.before && (
        <aside className="mx-auto mt-6 max-w-2xl" aria-label={t.chapter.lastTime}>
          <div className="rounded-[28px] bg-soft p-5 text-lg leading-relaxed">
            <p className="font-semibold">{t.chapter.lastTime}</p>
            <p className="mt-1">{companion.before}</p>
            <p className="mt-2 text-base text-quiet">{t.chapter.companionNote}</p>
          </div>
        </aside>
      )}

      <article lang={book.language} className="book-text mx-auto mt-8 max-w-2xl">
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
                      className={`cursor-pointer rounded-md box-decoration-clone px-0.5 -mx-0.5 transition-colors duration-200 ${i === current ? 'bg-mark' : ''}`}
                      aria-current={i === current ? 'true' : undefined}
                    >{s.text}</span>{k < para.sentences.length - 1 ? ' ' : ''}
                  </span>
                )
              })}
            </p>
          )
        })}
      </article>

      <section className="mx-auto mt-10 max-w-2xl" aria-label={t.chapter.end}>
        <p ref={endMark} className="text-center text-lg text-quiet">— {t.chapter.end} —</p>
        {companion && (
          <div className="mt-6 rounded-[28px] bg-soft p-6 text-lg leading-relaxed">
            <h2 className="font-semibold">{t.chapter.companionLabel}</h2>
            <p className="mt-1 text-base text-quiet">{t.chapter.companionNote}</p>
            <p className="mt-4">{companion.after}</p>
            <p className="mt-4 font-semibold">{t.chapter.question}</p>
            <p className="mt-1">{companion.question}</p>
          </div>
        )}
        <nav className="mt-8 flex flex-wrap gap-4">
          {next && <Link to={`/book/${book.slug}/${next.file}/`} className="button-main">{t.chapter.next}</Link>}
          {prev && <Link to={`/book/${book.slug}/${prev.file}/`} className="button">{t.chapter.previous}</Link>}
        </nav>
      </section>

      {!following && busy && (
        <button type="button" onClick={backToLine} className="button-main fixed inset-x-0 bottom-44 z-20 mx-auto w-max shadow-float">
          <ArrowDownIcon /> {t.chapter.backToLine}
        </button>
      )}

      <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 lg:left-[17rem]" role="region" aria-label={t.player.voiceChoice}>
        <div className="panel mx-auto max-w-2xl border border-line px-3 py-2.5">
          {!canAudio && !canPhone && <p className="px-2 py-1 text-lg">{t.chapter.noAudio}</p>}
          {activeMode === 'phone' && canPhone && <p className="px-2 pb-2 text-lg text-quiet">{t.player.phoneVoice}. {t.player.phoneVoiceNote}</p>}
          {p.error && ours && <p className="pb-2 text-lg" role="alert">{t.chapter.audioError}</p>}
          {audioEndedEarly && (
            <div className="pb-2 text-lg" role="status">
              <p>{t.chapter.partialAudio}</p>
              {canPhone && lastTimed + 1 < sentences.length && (
                <button type="button" className="button mt-2" onClick={() => startPhone(lastTimed + 1)}>{t.chapter.continueWithPhone}</button>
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
          <button className="button-main w-full" type="button" onClick={() => sheet.current?.close()}>{t.player.close}</button>
        </div>
      </dialog>
    </div>
  )
}
