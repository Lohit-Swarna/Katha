declare module 'virtual:katha-content' {
  /** Typed in src/content.ts. */
  export const books: unknown
}

/** Prefix for every storage key, database and cache name: "katha:" or "katha:staging:". */
declare const __STORAGE_PREFIX__: string
