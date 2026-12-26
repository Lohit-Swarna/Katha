import { parse, type HTMLElement } from "node-html-parser";
import { normaliseSpace } from "./split.ts";

/**
 * Cleaning is limited to what the build prompt allows: page numbers, running headers and broken
 * line breaks. It never changes the author's words. Wording fixes go through applyCorrections,
 * which logs each one for review.
 */

const PAGE_NUMBER_LINE = /^[\s\-–—[\](){}|.]*[0-9०-९]{1,4}[\s\-–—[\](){}|.]*$/;

/** Plain text: paragraphs are separated by blank lines; single line breaks inside a paragraph are joined. */
export function cleanPlainText(raw: string, runningHeaders: string[] = []): string[] {
  const headers = new Set(runningHeaders.map((h) => normaliseSpace(h)));
  const lines = raw.normalize("NFC").replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "").split("\n");
  const paragraphs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) {
      const joined = joinLines(current);
      if (joined) paragraphs.push(joined);
    }
    current = [];
  };
  for (const line of lines) {
    const t = line.trim();
    if (t === "") {
      flush();
      continue;
    }
    if (PAGE_NUMBER_LINE.test(t)) continue;
    if (headers.has(normaliseSpace(t))) continue;
    current.push(t);
  }
  flush();
  return paragraphs;
}

/** Joins the lines of one paragraph. A line ending in a hyphen keeps the hyphen and joins without a space. */
function joinLines(lines: string[]): string {
  let out = "";
  for (const l of lines) {
    if (out === "") out = l;
    else if (/[-‐]$/.test(out)) out += l;
    else out += " " + l;
  }
  return normaliseSpace(out);
}

/** Selectors for parts of a Wikisource page that are not the author's text. */
const WIKISOURCE_REMOVE = [
  "script",
  "style",
  "sup.reference",
  ".reference",
  ".references",
  ".mw-editsection",
  ".noprint",
  ".ws-noexport",
  ".ws-header",
  "#headertemplate",
  "#headerContainer",
  ".header_notes",
  ".pagenum",
  ".ws-pagenum",
  "[class*=pagenum]",
  "span.pagenum",
  ".mw-references-wrap",
  ".navbox",
  "table",
];

/**
 * Extracts paragraphs from the rendered HTML of a Hindi Wikisource chapter page
 * (MediaWiki action=parse output). Not yet tested against the live site; see README.
 */
export function extractWikisourceParagraphs(html: string): string[] {
  const root = parse(html, { comment: false });
  for (const sel of WIKISOURCE_REMOVE) for (const el of root.querySelectorAll(sel)) el.remove();
  const container: HTMLElement = root.querySelector(".mw-parser-output") ?? root;
  const paragraphs: string[] = [];
  for (const p of container.querySelectorAll("p, div.poem")) {
    // <br> inside a paragraph is a printed line break, not a new paragraph
    const text = normaliseSpace(p.text.normalize("NFC"));
    if (!text) continue;
    if (PAGE_NUMBER_LINE.test(text)) continue;
    paragraphs.push(text);
  }
  return paragraphs;
}

export interface Correction {
  /** Chapter number the fix applies to. */
  chapter: number;
  /** Exact text as it appears in the source (must match exactly once). */
  find: string;
  replace: string;
  /** Why: e.g. "scan error: र for ऱ". */
  reason: string;
}

export interface CorrectionResult extends Correction {
  status: "applied" | "not-found" | "ambiguous";
}

/** Applies wording fixes to a chapter's paragraphs and reports every one, applied or not. */
export function applyCorrections(
  paragraphs: string[],
  chapter: number,
  corrections: Correction[],
): { paragraphs: string[]; results: CorrectionResult[] } {
  let out = [...paragraphs];
  const results: CorrectionResult[] = [];
  for (const c of corrections.filter((c) => c.chapter === chapter)) {
    const hits = out.reduce((n, p) => n + p.split(c.find).length - 1, 0);
    if (hits === 0) results.push({ ...c, status: "not-found" });
    else if (hits > 1) results.push({ ...c, status: "ambiguous" });
    else {
      out = out.map((p) => (p.includes(c.find) ? p.replace(c.find, c.replace) : p));
      results.push({ ...c, status: "applied" });
    }
  }
  return { paragraphs: out, results };
}
