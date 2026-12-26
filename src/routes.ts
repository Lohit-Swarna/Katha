import type { SiteBook } from './lib/content/site.ts'

/** Every page that is drawn ahead of time, as a path under the site's base without a leading slash. */
export function sitePages(books: SiteBook[]): string[] {
  return ['', 'about/', 'settings/', ...books.flatMap((b) => [`book/${b.slug}/`, ...b.chapters.map((c) => `book/${b.slug}/${c.file}/`)])]
}
