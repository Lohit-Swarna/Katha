import { Link, useParams } from 'react-router'
import type { SiteBook } from '../lib/content/site.ts'
import { t } from '../strings.ts'
import { Page } from './Layout.tsx'
import { NotFound } from './NotFound.tsx'

export function BookPage({ books }: { books: SiteBook[] }) {
  const { slug } = useParams()
  const book = books.find((b) => b.slug === slug)
  if (!book) return <NotFound />
  return (
    <Page>
      <div className="mx-auto max-w-2xl px-5 pt-6">
        <h1 className="font-book text-4xl">{book.title}</h1>
        <p className="mt-1 text-xl text-quiet">{book.author}</p>
        {book.description && <p className="mt-4 text-xl leading-relaxed">{book.description}</p>}
        <h2 className="mt-8 text-2xl font-semibold">{t.home.chapters}</h2>
        <ol className="mt-4 space-y-3">
          {book.chapters.map((c) => (
            <li key={c.file}>
              <Link to={`/book/${book.slug}/${c.file}/`} className="flex min-h-14 items-center rounded-[20px] bg-sheet px-5 py-3 text-xl shadow-soft">{c.title}</Link>
            </li>
          ))}
        </ol>
      </div>
    </Page>
  )
}
