import { books } from './content.ts'
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App } from './App.tsx'
import type { ChapterData } from './lib/content/site.ts'
import { sitePages } from './routes.ts'
import { t } from './strings.ts'

export const pages = (): string[] => sitePages(books)
export { books }

/** Draws one page ahead of time. `page` is a path under the base, such as "book/nirmala/01/". */
export function render(page: string, chapter: ChapterData | null) {
  const url = import.meta.env.BASE_URL + page
  const html = renderToString(
    <StrictMode>
      <StaticRouter basename={import.meta.env.BASE_URL} location={url}>
        <App initialChapter={chapter} />
      </StaticRouter>
    </StrictMode>,
  )
  const m = /^book\/([^/]+)\/(?:(\d+)\/)?$/.exec(page)
  const book = m ? books.find((b) => b.slug === m[1]) : undefined
  const ch = m?.[2] ? book?.chapters.find((c) => c.file === m[2]) : undefined
  const title = page === '' ? t.appName : page === 'about/' ? `${t.about.title} · ${t.appName}` : page === 'settings/' ? `${t.settings.title} · ${t.appName}` : ch && book ? `${ch.title} · ${book.title} · ${t.appName}` : book ? `${book.title} · ${t.appName}` : t.appName
  return { html, title }
}

export function notFound() {
  return render('this-page-does-not-exist/', null)
}
