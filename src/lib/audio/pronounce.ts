import type { Pronunciation } from "../content/schema.ts";

const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;

export interface SpeechText {
  /** Text sent to ElevenLabs. */
  speech: string;
  /** For each position 0..original.length, the matching position in `speech`. */
  origToSpeech: number[];
}

/**
 * Replaces written forms with spoken forms (pronunciation.json) for the speech text only.
 * Matches whole words, longest entry first. The map lets timings be carried back to the
 * original sentences, which Maa reads unchanged.
 */
export function toSpeechText(original: string, dict: Pronunciation): SpeechText {
  const keys = Object.keys(dict).sort((a, b) => b.length - a.length);
  const origToSpeech: number[] = new Array(original.length + 1);
  let speech = "";
  let i = 0;
  outer: while (i < original.length) {
    for (const k of keys) {
      if (original.startsWith(k, i)) {
        const before = i > 0 ? original[i - 1]! : "";
        const after = original[i + k.length] ?? "";
        const boundaryOk = !(before && WORD_CHAR.test(before)) && !(after && WORD_CHAR.test(after));
        if (!boundaryOk) continue;
        const start = speech.length;
        speech += dict[k]!;
        for (let j = 0; j < k.length; j++) origToSpeech[i + j] = start;
        i += k.length;
        continue outer;
      }
    }
    origToSpeech[i] = speech.length;
    speech += original[i];
    i++;
  }
  origToSpeech[original.length] = speech.length;
  return { speech, origToSpeech };
}
