// Draws every page ahead of time into dist/, so each address (and a refresh of it) works on GitHub Pages.
// Adds a strict content security policy, and the chapter's text as JSON for the page to pick up.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ChapterData } from '../src/lib/content/site.ts'
import { chapterData } from './content-plugin.ts'

const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const server = (await import(pathToFileURL(path.join(root, '.ssr/entry-server.js')).href)) as {
  pages: () => string[]
  render: (page: string, chapter: ChapterData | null) => { html: string; title: string }
  notFound: () => { html: string; title: string }
}

// The site talks to nobody but itself. Audio and chapters are its own files.
export const csp =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; " +
  "connect-src 'self'; media-src 'self' blob:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const template = readFileSync(path.join(dist, 'index.html'), 'utf8').replace('<!--csp-->', `<meta http-equiv="Content-Security-Policy" content="${csp}" />`)

function page(body: { html: string; title: string }, data: ChapterData | null): string {
  // "<" is escaped so no text in a chapter can close the script element.
  const json = data ? `<script type="application/json" id="chapter-data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>` : ''
  return template
    .replace(/<title>.*?<\/title>/, `<title>${escape(body.title)}</title>`)
    .replace('<!--app-->', body.html)
    .replace('<!--data-->', json)
    .replace('<!--head-->', process.env.DEPLOY_ENV === 'staging' ? '<meta name="robots" content="noindex" />' : '')
}

const written: string[] = []
for (const p of server.pages()) {
  const m = /^book\/([^/]+)\/(\d+)\/$/.exec(p)
  const data = m ? chapterData(m[1]!, m[2]!) : null
  const file = path.join(dist, p, 'index.html')
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, page(server.render(p, data), data))
  written.push(p)
}
writeFileSync(path.join(dist, '404.html'), page(server.notFound(), null))
writeFileSync(path.join(dist, 'pages.json'), `${JSON.stringify(written)}\n`)
console.log(`Prerendered ${written.length} page(s) and 404.html.`)
