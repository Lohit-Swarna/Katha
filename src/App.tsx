import { books } from './content.ts'
import { Route, Routes } from 'react-router'
import type { ChapterData } from './lib/content/site.ts'
import { About } from './pages/About.tsx'
import { BookPage } from './pages/BookPage.tsx'
import { ChapterPage } from './pages/ChapterPage.tsx'
import { Home } from './pages/Home.tsx'
import { NotFound } from './pages/NotFound.tsx'
import { Settings } from './pages/Settings.tsx'

export function App({ initialChapter }: { initialChapter: ChapterData | null }) {
  return (
    <Routes>
      <Route path="/" element={<Home books={books} />} />
      <Route path="/about/" element={<About books={books} />} />
      <Route path="/settings/" element={<Settings />} />
      <Route path="/book/:slug/" element={<BookPage books={books} />} />
      <Route path="/book/:slug/:chapter/" element={<ChapterPage books={books} initial={initialChapter} />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
