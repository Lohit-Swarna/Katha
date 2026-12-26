/**
 * Hindi sentence splitting.
 * A sentence ends at a danda (।), double danda (॥), question mark or exclamation mark.
 * Closing quotation marks and brackets that follow the mark stay with that sentence.
 * A full stop does not end a sentence, because Hindi uses it in abbreviations (डॉ.).
 */
const TERMINATORS = new Set(["।", "॥", "?", "!", "？", "！"]);
const CLOSERS = new Set(['"', "'", "”", "’", "»", ")", "]", "}", "›"]);

export function normaliseSpace(text: string): string {
  return text
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

export function splitSentences(paragraph: string): string[] {
  const text = normaliseSpace(paragraph);
  const chars = Array.from(text);
  const out: string[] = [];
  let start = 0;
  let i = 0;
  while (i < chars.length) {
    if (TERMINATORS.has(chars[i]!)) {
      let end = i + 1;
      // absorb runs like "?!" or "।।" and any closing quotes/brackets right after the mark
      while (end < chars.length && (TERMINATORS.has(chars[end]!) || CLOSERS.has(chars[end]!))) end++;
      const sentence = chars.slice(start, end).join("").trim();
      if (sentence) out.push(sentence);
      start = end;
      i = end;
      continue;
    }
    i++;
  }
  const rest = chars.slice(start).join("").trim();
  if (rest) {
    // A trailing fragment made only of quotes/brackets belongs to the previous sentence.
    if (out.length > 0 && Array.from(rest).every((c) => CLOSERS.has(c) || c === " ")) {
      out[out.length - 1] = out[out.length - 1] + rest.replace(/ /g, "");
    } else {
      out.push(rest);
    }
  }
  return out;
}
