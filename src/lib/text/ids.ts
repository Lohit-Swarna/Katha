import type { Paragraph } from "../content/schema.ts";

/**
 * Gives sentences and paragraphs IDs that stay stable when a chapter is imported again.
 * Audio timings and Maa's bookmarks refer to sentence IDs, so a re-import must not renumber them.
 *
 * 1. Sentences whose text is unchanged keep their ID (longest common subsequence, in order).
 * 2. Between two kept sentences, changed sentences take the old IDs in the same position
 *    (a scanning fix keeps its ID).
 * 3. Anything left gets a fresh ID that has never been used in this chapter.
 */
export interface NextIds {
  sentence: number;
  paragraph: number;
}

export function formatSentenceId(n: number): string {
  return `s${String(n).padStart(4, "0")}`;
}
export function formatParagraphId(n: number): string {
  return `p${String(n).padStart(3, "0")}`;
}

function lcsPairs(a: string[], b: string[]): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  return pairs;
}

export function assignIds(
  previous: { paragraphs: Paragraph[]; nextIds: NextIds } | null,
  newParagraphs: string[][],
): { paragraphs: Paragraph[]; nextIds: NextIds } {
  const nextIds: NextIds = previous ? { ...previous.nextIds } : { sentence: 1, paragraph: 1 };

  const oldFlat: Array<{ id: string; text: string; paragraphId: string }> = [];
  for (const p of previous?.paragraphs ?? [])
    for (const s of p.sentences) oldFlat.push({ id: s.id, text: s.text, paragraphId: p.id });

  const newFlat: Array<{ text: string; pIndex: number }> = [];
  newParagraphs.forEach((sentences, pIndex) => sentences.forEach((text) => newFlat.push({ text, pIndex })));

  const assigned: Array<string | null> = new Array(newFlat.length).fill(null);
  const oldUsed = new Array<boolean>(oldFlat.length).fill(false);
  const oldOf: Array<number | null> = new Array(newFlat.length).fill(null);

  const anchors = lcsPairs(
    oldFlat.map((s) => s.text),
    newFlat.map((s) => s.text),
  );
  for (const [oi, ni] of anchors) {
    assigned[ni] = oldFlat[oi]!.id;
    oldUsed[oi] = true;
    oldOf[ni] = oi;
  }

  // Pair up changed sentences that sit between the same anchors, in order.
  const bounds: Array<[number, number]> = [[-1, -1], ...anchors, [oldFlat.length, newFlat.length]];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const [o0, n0] = bounds[k]!;
    const [o1, n1] = bounds[k + 1]!;
    const olds: number[] = [];
    for (let o = o0 + 1; o < o1; o++) if (!oldUsed[o]) olds.push(o);
    let c = 0;
    for (let n = n0 + 1; n < n1 && c < olds.length; n++) {
      if (assigned[n] === null) {
        const o = olds[c++]!;
        assigned[n] = oldFlat[o]!.id;
        oldUsed[o] = true;
        oldOf[n] = o;
      }
    }
  }
  for (let n = 0; n < assigned.length; n++) {
    if (assigned[n] === null) assigned[n] = formatSentenceId(nextIds.sentence++);
  }

  // Paragraph IDs follow the old paragraph of their first inherited sentence.
  const usedParagraphIds = new Set<string>();
  const paragraphs: Paragraph[] = newParagraphs.map((_sentences, pIndex) => {
    let pid: string | null = null;
    for (let n = 0; n < newFlat.length; n++) {
      if (newFlat[n]!.pIndex !== pIndex) continue;
      const o = oldOf[n];
      if (o !== null && o !== undefined) {
        const cand = oldFlat[o]!.paragraphId;
        if (!usedParagraphIds.has(cand)) {
          pid = cand;
          break;
        }
      }
    }
    if (pid === null) pid = formatParagraphId(nextIds.paragraph++);
    usedParagraphIds.add(pid);
    return { id: pid, sentences: [] as Array<{ id: string; text: string }> };
  });
  newFlat.forEach((s, n) => paragraphs[s.pIndex]!.sentences.push({ id: assigned[n]!, text: s.text }));
  return { paragraphs, nextIds };
}
