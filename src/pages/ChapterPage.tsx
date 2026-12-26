import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { chapterDataPath, type ChapterData, type SiteBook } from '../lib/content/site.ts'
import { useT } from '../strings.ts'
import { ChapterView } from './ChapterView.tsx'
import { Page } from './Layout.tsx'
import { NotFound } from './NotFound.tsx'

export function ChapterPage({ books, initial }: { books: SiteBook[]; initial: ChapterData | null }) {
  const t = useT()
  const { slug, chapter } = useParams()
  const book = books.find((b) => b.slug === slug)
  const summary = book?.chapters.find((c) => c.file === chapter)
  const matches = (d: ChapterData | null) => d !== null && d.slug === slug && d.file === chapter
  const [data, setData] = useState<ChapterData | null>(matches(initial) ? initial : null)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const failed = failedKey === `${slug}/${chapter}`

  useEffect(() => {
    if (!book || !summary || (data && data.slug === slug && data.file === chapter)) return
    let live = true
    fetch(`${import.meta.env.BASE_URL}${chapterDataPath(book.slug, summary.file)}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<ChapterData> })
      .then((d) => { if (live) setData(d) })
      .catch(() => { if (live) setFailedKey(`${slug}/${chapter}`) })
    return () => { live = false }
  }, [book, summary, data, slug, chapter])

  if (!book || !summary) return <NotFound />
  if (!data || data.slug !== slug || data.file !== chapter) {
    return (
      <Page player>
        <p className="mx-auto max-w-2xl pt-10 text-xl" role={failed ? 'alert' : 'status'}>{failed ? t.chapter.audioError : summary.title}</p>
      </Page>
    )
  }
  return <Page player><ChapterView key={`${slug}/${chapter}`} book={book} summary={summary} data={data} /></Page>
}
