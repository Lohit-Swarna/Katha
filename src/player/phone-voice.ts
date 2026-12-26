// "Phone voice": the phone's own Hindi text-to-speech (Web Speech API), one sentence at a time,
// for chapters with no recorded audio yet. Only voices on the phone itself are used, so no text leaves it.
import { useSyncExternalStore } from 'react'

const speech = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null

export function hindiVoice(): SpeechSynthesisVoice | null {
  const hindi = speech?.getVoices().filter((v) => v.localService && /^hi([-_]|$)/i.test(v.lang)) ?? []
  return hindi.find((v) => /IN$/i.test(v.lang)) ?? hindi[0] ?? null
}

let session = 0

export const phoneVoice = {
  /**
   * Reads sentences from `start` onwards. Calls onSentence(i) as each begins and onDone() after the last.
   * Each sentence is its own utterance, because Android does not report word positions reliably.
   */
  speak(sentences: string[], start: number, rate: number, onSentence: (i: number) => void, onDone: () => void) {
    const voice = hindiVoice()
    if (!speech || !voice) { onDone(); return }
    speech.cancel()
    const mine = ++session
    const say = (i: number) => {
      if (mine !== session) return
      if (i >= sentences.length) { onDone(); return }
      const u = new SpeechSynthesisUtterance(sentences[i])
      u.voice = voice
      u.lang = voice.lang
      u.rate = rate
      u.onstart = () => { if (mine === session) onSentence(i) }
      u.onend = () => say(i + 1)
      u.onerror = (e) => { if (mine === session && e.error !== 'interrupted' && e.error !== 'canceled') onDone() }
      speech.speak(u)
    }
    say(start)
  },
  stop() {
    session++
    speech?.cancel()
  },
}

const subscribe = (l: () => void) => {
  speech?.addEventListener?.('voiceschanged', l)
  return () => speech?.removeEventListener?.('voiceschanged', l)
}
/** Whether this phone has a Hindi voice of its own. Voices can take a moment to appear. */
export const useHasHindiVoice = (): boolean => useSyncExternalStore(subscribe, () => hindiVoice() !== null, () => false)
