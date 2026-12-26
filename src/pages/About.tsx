import type { SiteBook } from '../lib/content/site.ts'
import { useT } from '../strings.ts'
import { Page } from './Layout.tsx'

export const SOURCE_URL = 'https://github.com/Lohit-Swarna/katha'

export function About({ books }: { books: SiteBook[] }) {
  const t = useT()
  const recorded = books.some((b) => b.chapters.some((c) => c.audio))
  return (
    <Page>
      <div className="mx-auto max-w-2xl text-xl leading-relaxed">
        <h1 className="font-ui text-[2.4rem] leading-tight font-semibold">{t.about.title}</h1>
        <div className="mt-6 space-y-4">
          <p>{t.about.free}</p>
          <p>{t.about.privacy}</p>
          <p>{t.about.phoneVoice}</p>
          {recorded && <p>{t.about.voice}</p>}
          <p>{t.about.code} <a href={SOURCE_URL} className="link">{t.about.codeLink}</a></p>
          {books.length > 0 && <p>{t.about.books}</p>}
        </div>
        <div className="mt-6 space-y-4">
          {books.map((b) => (
            <section key={b.slug} className="rounded-[28px] bg-soft p-6">
              <h2 className="text-[1.75rem]">{b.title}</h2>
              <p className="text-quiet">{b.rights.author} ({b.rights.authorDeathYear})</p>
              <p className="mt-3 text-lg">{t.about.licence}: {b.rights.licence}</p>
              <p className="mt-2 text-lg break-words">{t.about.source}: {b.rights.source}</p>
            </section>
          ))}
        </div>
      </div>
    </Page>
  )
}
