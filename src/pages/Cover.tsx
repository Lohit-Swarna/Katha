// A typographic cover drawn for each book: a tint picked from its name, a rising sun, and the title.
// Decorative, because the title is always written beside it.
import type { SiteBook } from '../lib/content/site.ts'

function hue(slug: string): number {
  let h = 0
  for (const ch of slug) h = (h * 31 + ch.codePointAt(0)!) % 997
  return h % 7
}

export function Cover({ book, className = '' }: { book: SiteBook; className?: string }) {
  const size = Math.min(30, Math.floor(190 / Math.max(4, [...book.title].length)))
  return (
    <svg viewBox="0 0 120 160" className={`hue-${hue(book.slug)} block h-auto ${className}`} aria-hidden="true" focusable="false">
      <rect className="cover-bg" width="120" height="160" rx="12" />
      <g className="cover-art" strokeWidth="1.6" strokeLinecap="round">
        <path d="M22 104a38 38 0 0 1 76 0" />
        <path d="M34 104a26 26 0 0 1 52 0" />
        <path d="M14 112h92M26 120h68M40 128h40" />
      </g>
      <circle className="cover-dot" cx="60" cy="104" r="12" />
      <text className="cover-ink font-book" x="60" y="44" textAnchor="middle" fontSize={size}>{book.title}</text>
      <text className="cover-ink font-ui" x="60" y="146" textAnchor="middle" fontSize="10" opacity="0.8">{book.author}</text>
    </svg>
  )
}
