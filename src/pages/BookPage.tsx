import { Link, useParams } from 'react-router'
import { BookIcon, CheckIcon, ChevronLeftIcon, HeadphonesIcon } from '../icons.tsx'
import type { SiteBook } from '../lib/content/site.ts'
import { chapterMinutes, chapterStatus, pickContinue, progressKey } from '../lib/progress/progress.ts'
import { useProgress } from '../progress-store.ts'
import { useT } from '../strings.ts'
import { Cover } from './Cover.tsx'
import { Page } from './Layout.tsx'
import { NotFound } from './NotFound.tsx'
import { ProgressBar } from './Progress.tsx'

export function BookPage({ books }: { books: SiteBook[] }) {
  const t = useT()
  const { slug } = useParams()
  const book = books.find((b) => b.slug === slug)
  const { records } = useProgress()
  if (!book) return <NotFound />
  const mine = records.filter((r) => r.slug === book.slug)
  const next = pickContinue([book], mine)
  const started = mine.length > 0

  return (
    <Page>
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="tap -ml-2 gap-1 pr-3 text-lg text-quiet hover:text-ink"><ChevronLeftIcon />{t.nav.home}</Link>
        <div className="mt-3 flex flex-col gap-6 sm:flex-row sm:items-end">
          <Cover book={book} className="w-36 shrink-0 rounded-[18px] shadow-float sm:w-48" />
          <div className="min-w-0">
            <h1 lang={book.language} className="text-[2.6rem] leading-tight">{book.title}</h1>
            <p className="mt-1 text-xl text-quiet">{book.author}<span aria-hidden="true" className="mx-2">·</span>{t.home.chapterCount(book.chapters.length)}</p>
            {book.description && <p lang={book.language} className="mt-3 line-clamp-2 text-xl leading-relaxed">{book.description}</p>}
            {next && (
              <Link to={`/book/${book.slug}/${next.chapter.file}/`} className="button-main mt-5 max-w-full">
                {next.record?.positionMs != null ? <HeadphonesIcon /> : <BookIcon />}
                {started ? t.book.continueChapter(next.chapter.title) : t.book.startBook}
              </Link>
            )}
          </div>
        </div>

        <h2 className="mt-10 font-ui text-2xl font-semibold">{t.home.chapters}</h2>
        <ol className="mt-3 divide-y divide-line">
          {book.chapters.map((c) => {
            const rec = records.find((r) => r.key === progressKey(book.slug, c.file))
            const status = chapterStatus(rec)
            return (
              <li key={c.file}>
                <Link to={`/book/${book.slug}/${c.file}/`} className="flex min-h-[4.5rem] items-center gap-4 rounded-[18px] px-2 py-3 transition-colors duration-150 hover:bg-soft">
                  <span className={`flex size-12 shrink-0 items-center justify-center rounded-full text-xl font-semibold ${status === 'done' ? 'bg-mint text-on-mint' : status === 'reading' ? 'bg-accent text-on-accent' : 'bg-soft text-quiet'}`} aria-hidden="true">
                    {status === 'done' ? <CheckIcon /> : c.number.toLocaleString('hi-IN')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span lang={book.language} className="block text-xl font-medium">{c.title}</span>
                    <span className="block text-lg text-quiet">
                      {t.book.minutes(chapterMinutes(c))}
                      <span aria-hidden="true" className="mx-2">·</span>
                      {status === 'done' ? t.book.statusDone : status === 'reading' ? t.book.statusReading : t.book.statusNew}
                      {c.audio ? <><span aria-hidden="true" className="mx-2">·</span>{t.book.recorded}</> : null}
                    </span>
                    {status === 'reading' && rec && <ProgressBar fraction={rec.fraction} className="mt-2 max-w-48" />}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </Page>
  )
}
