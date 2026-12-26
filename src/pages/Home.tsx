import { useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import type { SiteBook } from '../lib/content/site.ts'
import { t } from '../strings.ts'
import { Page } from './Layout.tsx'

function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) return t.greeting.morning
  if (hour >= 12 && hour < 17) return t.greeting.afternoon
  if (hour >= 17 && hour < 21) return t.greeting.evening
  return t.greeting.night
}

const noChange = () => () => {}

export function Home({ books }: { books: SiteBook[] }) {
  // The page is drawn ahead of time, so the greeting by time of day is set once it opens on her phone.
  const greeting = useSyncExternalStore(noChange, () => greetingFor(new Date().getHours()), () => t.greeting.default)
  return (
    <Page>
      <div className="mx-auto max-w-2xl px-5 pt-6">
        <h1 className="font-ui text-4xl font-semibold">{greeting}</h1>
        {books.length === 0 ? (
          <section className="mt-8 rounded-[28px] bg-sheet p-6 shadow-soft">
            <h2 className="text-2xl font-semibold">{t.home.comingSoonTitle}</h2>
            <p className="mt-3 text-xl leading-relaxed">{t.home.comingSoonBody}</p>
          </section>
        ) : (
          <section className="mt-8" aria-labelledby="shelf">
            <h2 id="shelf" className="text-2xl font-semibold">{t.home.shelf}</h2>
            <ul className="mt-4 space-y-4">
              {books.map((b) => (
                <li key={b.slug}>
                  <Link to={`/book/${b.slug}/`} className="block rounded-[28px] bg-sheet p-6 shadow-soft">
                    <span className="block font-book text-3xl">{b.title}</span>
                    <span className="mt-1 block text-xl text-quiet">{b.author}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Page>
  )
}
