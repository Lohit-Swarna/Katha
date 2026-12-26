import { books as raw } from 'virtual:katha-content'
import type { SiteBook } from './lib/content/site.ts'

/** The shelf, validated at build time by scripts/content-plugin.ts. */
export const books = raw as SiteBook[]
