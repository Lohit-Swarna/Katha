import { useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { ChevronRightIcon, HeadphonesIcon, BookIcon } from '../icons.tsx'
import type { SiteBook } from '../lib/content/site.ts'
import { bookFraction, pickContinue } from '../lib/progress/progress.ts'
import { useProgress } from '../progress-store.ts'
import { t as hindi, useT, type Strings } from '../strings.ts'
import { Cover } from './Cover.tsx'
import { Page } from './Layout.tsx'
import { ProgressBar } from './Progress.tsx'

function greetingFor(t: Strings, hour: number): string {
  if (hour >= 5 && hour < 12) return t.greeting.morning
  if (hour >= 12 && hour < 17) return t.greeting.afternoon
  if (hour >= 17 && hour < 21) return t.greeting.evening
  return t.greeting.night
}

const noChange = () => () => {}

export function Home({ books }: { books: SiteBook[] }) {
  const t = useT()
  // The page is drawn ahead of time, so the greeting by time of day is set once it opens on her phone.
  const greeting = useSyncExternalStore(noChange, () => greetingFor(t, new Date().getHours()), () => hindi.greeting.default)
  const { records, ready } = useProgress()
  const next = ready ? pickContinue(books, records) : null
  const listening = next?.record?.positionMs != null

  return (
    <Page>
      <div className="mx-auto max-w-4xl">
        <h1 className="font-ui text-[2.4rem] leading-tight font-semibold tracking-[-0.01em]">{greeting}</h1>
        <p className="mt-1 text-xl text-quiet">{t.home.subtitle}</p>

        {books.length === 0 ? (
          <section className="mt-8 rounded-[28px] bg-soft p-7">
            <h2 className="font-ui text-2xl font-semibold">{t.home.comingSoonTitle}</h2>
            <p className="mt-3 text-xl leading-relaxed">{t.home.comingSoonBody}</p>
          </section>
        ) : (
          <>
            {/* Until her saved place is read from the phone, the card keeps its size so nothing jumps. */}
            <section aria-labelledby="continue" className="mt-8 min-h-[13rem]">
              {next ? (
                <Link to={`/book/${next.book.slug}/${next.chapter.file}/`} data-testid="continue"
                  className="group flex items-center gap-4 rounded-[28px] bg-soft p-4 sm:gap-5 sm:pr-5 transition-colors duration-150 hover:bg-mark sm:p-5">
                  <Cover book={next.book} className="w-24 shrink-0 rounded-[14px] shadow-float sm:w-32" />
                  <span className="flex min-w-0 flex-1 flex-col justify-center">
                    <span id="continue" className="text-lg text-quiet">
                      {next.firstTime ? t.home.startLabel : next.record ? t.home.continueLabel : t.home.nextLabel}
                    </span>
                    <span lang={next.book.language} className="mt-0.5 block font-book text-[1.75rem] leading-snug">{next.book.title}</span>
                    <span lang={next.book.language} className="block text-xl">{next.chapter.title}</span>
                    {next.record && <ProgressBar fraction={next.record.fraction} className="mt-3 max-w-xs" />}
                    <span className="button-main mt-4 w-full px-4 whitespace-nowrap sm:w-auto sm:self-start sm:px-7">
                      {listening ? <HeadphonesIcon /> : <BookIcon />}
                      {next.record ? (listening ? t.home.listen : t.home.read) : t.home.start}
                    </span>
                  </span>
                </Link>
              ) : ready ? (
                <p className="rounded-[28px] bg-soft p-7 text-xl">{t.home.allDone}</p>
              ) : null}
            </section>

            <section className="mt-10" aria-labelledby="shelf">
              <h2 id="shelf" className="font-ui text-2xl font-semibold">{t.home.shelf}</h2>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
                {books.map((b) => {
                  const done = Math.round(bookFraction(b, records) * 100)
                  return (
                    <li key={b.slug}>
                      <Link to={`/book/${b.slug}/`} className="group block rounded-[20px] p-1 transition-colors duration-150 hover:bg-soft">
                        <Cover book={b} className="w-full rounded-[16px] shadow-float transition-transform duration-200 group-hover:-translate-y-0.5" />
                        <span className="mt-3 flex items-center justify-between gap-2 px-1">
                          <span className="min-w-0">
                            <span lang={b.language} className="block truncate font-book text-2xl">{b.title}</span>
                            <span className="block truncate text-lg text-quiet">{b.author}<span aria-hidden="true" className="mx-2">·</span>{t.home.chapterCount(b.chapters.length)}</span>
                          </span>
                          <ChevronRightIcon />
                        </span>
                        {done > 0 && <span className="mt-1 block px-1 text-lg text-quiet">{t.home.done(done)}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          </>
        )}
      </div>
    </Page>
  )
}
