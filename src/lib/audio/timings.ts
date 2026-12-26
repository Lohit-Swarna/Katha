import type { Timing } from "../content/schema.ts";

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/**
 * Maps each position of `text` to an index in the alignment's character list.
 * Normally they match one to one; if the service changed a character, matching resumes at the next agreement.
 */
export function mapTextToAlignment(text: string, alignment: Alignment): number[] {
  const chars = alignment.characters;
  const map: number[] = new Array(text.length).fill(-1);
  if (chars.join("") === text && chars.every((c) => c.length === 1)) {
    for (let i = 0; i < text.length; i++) map[i] = i;
    return map;
  }
  // Expand multi-char entries so positions line up with text code units.
  const flat: Array<{ ch: string; idx: number }> = [];
  chars.forEach((c, idx) => {
    for (const ch of c) flat.push({ ch, idx });
  });
  let j = 0;
  for (let i = 0; i < text.length; i++) {
    let k = j;
    const window = Math.min(flat.length, j + 50);
    while (k < window && flat[k]!.ch !== text[i]) k++;
    if (k < window) {
      map[i] = flat[k]!.idx;
      j = k + 1;
    }
  }
  return map;
}

/** Start/end (seconds, relative to the piece) for each [start, end) range of the piece's speech text. */
export function rangeTimes(
  text: string,
  ranges: Array<[number, number]>,
  alignment: Alignment,
): Array<{ start: number; end: number } | null> {
  const map = mapTextToAlignment(text, alignment);
  return ranges.map(([a, b]) => {
    let first = -1;
    let last = -1;
    for (let i = a; i < b; i++) {
      if (/\s/.test(text[i]!) || map[i] === -1) continue;
      if (first === -1) first = map[i]!;
      last = map[i]!;
    }
    if (first === -1 || last === -1) return null;
    return {
      start: alignment.character_start_times_seconds[first]!,
      end: alignment.character_end_times_seconds[last]!,
    };
  });
}

/**
 * Builds chapter timings from pieces. Each piece is shifted by the MEASURED length of all audio
 * before it (decoded sample count), not by its last character's time, because trailing silence
 * would otherwise make the highlight drift further with every piece.
 */
export function combinePieceTimings(
  pieces: Array<{ sentenceIds: string[]; times: Array<{ start: number; end: number } | null>; measuredDurationSec: number }>,
  totalDurationMs: number,
): { timings: Timing[]; missing: string[] } {
  const timings: Timing[] = [];
  const missing: string[] = [];
  let offset = 0;
  for (const p of pieces) {
    p.sentenceIds.forEach((id, k) => {
      const t = p.times[k];
      if (!t) {
        missing.push(id);
        return;
      }
      timings.push({ sentenceId: id, startMs: Math.round((offset + t.start) * 1000), endMs: Math.round((offset + t.end) * 1000) });
    });
    offset += p.measuredDurationSec;
  }
  // Keep times in order and inside the file: a start never precedes the previous end.
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i]!;
    if (i > 0) t.startMs = Math.max(t.startMs, timings[i - 1]!.endMs);
    t.endMs = Math.min(Math.max(t.endMs, t.startMs), totalDurationMs);
    t.startMs = Math.min(t.startMs, t.endMs);
  }
  return { timings, missing };
}

/** Index of the sentence playing at `ms`: the last one that has started. -1 before the first. */
export function sentenceIndexAt(timings: Timing[], ms: number): number {
  let lo = 0;
  let hi = timings.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timings[mid]!.startMs <= ms) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}
