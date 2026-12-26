import type { SiteBook } from '../lib/content/site.ts'
import { t } from '../strings.ts'
import { Page } from './Layout.tsx'

export const SOURCE_URL = 'https://github.com/Lohit-Swarna/katha'

export function About({ books }: { books: SiteBook[] }) {
  const recorded = books.some((b) => b.chapters.some((c) => c.audio))
  return (
    <Page>
      <div className="mx-auto max-w-2xl space-y-5 px-5 pt-6 text-xl leading-relaxed">
        <h1 className="font-ui text-4xl font-semibold">{t.about.title}</h1>
        <p>{t.about.free}</p>
        <p>{t.about.privacy}</p>
        <p>{t.about.phoneVoice}</p>
        {recorded && <p>{t.about.voice}</p>}
        <p>
          {t.about.code} <a href={SOURCE_URL} className="underline underline-offset-4">{t.about.codeLink}</a>
        </p>
        {books.length > 0 && <p>{t.about.books}</p>}
        {books.map((b) => (
          <section key={b.slug} className="rounded-[28px] bg-sheet p-6 shadow-soft">
            <h2 className="font-book text-2xl">{b.title}</h2>
            <p className="text-quiet">{b.rights.author} ({b.rights.authorDeathYear})</p>
            <p className="mt-2">{t.about.licence}: {b.rights.licence}</p>
            <p className="break-words">{t.about.source}: {b.rights.source}</p>
          </section>
        ))}
      </div>
    </Page>
  )
}
