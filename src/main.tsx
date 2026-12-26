import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App.tsx'
import type { ChapterData } from './lib/content/site.ts'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
const json = document.getElementById('chapter-data')?.textContent
const initial = json ? (JSON.parse(json) as ChapterData) : null
const app = (
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App initialChapter={initial} />
    </BrowserRouter>
  </StrictMode>
)
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
