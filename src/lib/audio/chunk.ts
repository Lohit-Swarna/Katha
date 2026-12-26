import type { Paragraph } from "../content/schema.ts";

export interface Piece {
  /** Sentences in this piece, in order, with the paragraph they belong to. */
  sentences: Array<{ id: string; text: string; paragraphId: string }>;
  /** Text sent for this piece (before pronunciation replacement): paragraphs joined by "\n\n", sentences by " ". */
  text: string;
}

/** Joins sentences into the text of one piece and returns each sentence's [start, end) offset in it. */
export function layoutPiece(sentences: Piece["sentences"]): { text: string; ranges: Array<[number, number]> } {
  let text = "";
  const ranges: Array<[number, number]> = [];
  let prevPara: string | null = null;
  for (const s of sentences) {
    if (text !== "") text += s.paragraphId === prevPara ? " " : "\n\n";
    const start = text.length;
    text += s.text;
    ranges.push([start, text.length]);
    prevPara = s.paragraphId;
  }
  return { text, ranges };
}

/**
 * Splits a chapter into pieces of at most `limit` characters. Cuts at paragraph breaks;
 * a paragraph longer than the limit is cut between sentences. Never cuts inside a sentence.
 */
export function splitIntoPieces(paragraphs: Paragraph[], limit: number): Piece[] {
  const pieces: Piece[] = [];
  let current: Piece["sentences"] = [];
  const size = (ss: Piece["sentences"]) => layoutPiece(ss).text.length;
  const push = () => {
    if (current.length) pieces.push({ sentences: current, text: layoutPiece(current).text });
    current = [];
  };
  for (const p of paragraphs) {
    const para = p.sentences.map((s) => ({ id: s.id, text: s.text, paragraphId: p.id }));
    if (size([...current, ...para]) <= limit) {
      current.push(...para);
      continue;
    }
    push();
    if (size(para) <= limit) {
      current = para;
      continue;
    }
    for (const s of para) {
      if (s.text.length > limit) throw new Error(`Sentence ${s.id} is longer than ${limit} characters and cannot be narrated in one piece.`);
      if (size([...current, s]) > limit) push();
      current.push(s);
    }
  }
  push();
  return pieces;
}
