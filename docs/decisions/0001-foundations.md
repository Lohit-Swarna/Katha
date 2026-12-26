# 1. Foundations

2026-12-26. Accepted.

- **Built like Prologue.** Vite 8, React 19.3, React Router 8.5, Tailwind CSS 4.3, TypeScript 6.0.3 in strict mode, pnpm 10.28, Node 22.22, Vitest, Playwright with axe, ESLint, and Prologue's pinned GitHub Actions. One package, not a monorepo: Katha is small.
- **Every page is drawn ahead of time** (`scripts/prerender.ts`), so opening or refreshing any address works on GitHub Pages. Unknown addresses get `404.html`, which leads home. A chapter's text is in its page as JSON, so it shows before any script runs.
- **The site talks to nobody but itself.** A strict content security policy (`default-src 'none'`, scripts, styles, fonts and audio from the site only). No analytics, accounts or trackers. No AI at runtime.
- **Shared address.** All of the owner's Pages sites share one browser origin, so everything Katha stores will be named `katha:…`, its service worker will be limited to `/katha/`, and it never clears another site's storage.
- **Staging** is built from the `staging` branch (or `main`) into `/katha/staging/`, marked `noindex`, beside production, as Prologue does. When storage arrives, staging uses `katha:staging:…` keys.
- **A book cannot be published until its rights are checked.** The build fails on any book in `content/books/` whose `rights.rightsChecked` is not `true`. Only the owner sets it. Unapproved rights records wait in `content/drafts/`.
- **Book text and audio are not code.** The code is AGPL-3.0-only. Each book and its narration has its own terms, recorded in its `book.json` and shown on the About page.
- **Fonts:** Tiro Devanagari Hindi for book text and Anek Devanagari (weight-only variable font, as in Prologue) for the interface, both self-hosted.
- **Sizes for Maa:** book text 22 px with line height 1.8, nothing under 18 px, touch targets at least 56 px and 72 px for play/pause. These win over Prologue's smaller sizes.
- **Lint rule changed from Prologue:** `no-non-null-assertion` is off. With `noUncheckedIndexedAccess`, loops over arrays whose length was just checked need `!`, and rewriting them would hide the logic.
- **Direct commits to `main`** for now, at the owner's request (26 Dec 2026), instead of a branch and pull request per phase.
