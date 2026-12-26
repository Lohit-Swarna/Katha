# Katha (कथा)

A free web app where Maa reads real books chapter by chapter, or listens to them narrated, in Hindi.
It is a family project: no ads, payments, accounts, tracking or AI at runtime. Anyone with the link can use it.

**Live:** https://lohit-swarna.github.io/Katha/ (staging: https://lohit-swarna.github.io/Katha/staging/).
GitHub Pages addresses follow the repository's name, capital letters included, and the deploy works this out by itself.

**Works now (phase 1):** the Chapter screen (text with the current sentence highlighted, tap a sentence to play
from there, the page follows the voice with "अभी की पंक्ति पर लौटें", a bottom player with 15-second skips, speed
and a sleep timer), Phone voice for chapters without recorded audio, the import, estimate, credits, narrate and
verify scripts, and deployment to GitHub Pages. **Not yet:** the full Home, Book and Settings screens, saved
progress, installing on the home screen, offline listening and downloads (phases 2 and 3). Until the first book's
rights are approved, the site shows a "coming soon" page.

## Run it

Needs Node 22.22 or later, pnpm 10 and ffmpeg.

```sh
pnpm install
pnpm dev          # http://localhost:5173/katha/
pnpm test         # unit tests (ElevenLabs is always a stand-in)
pnpm build && pnpm serve   # the real site, served the way GitHub Pages serves it
```

Browser tests use a test book narrated by a stand-in voice:

```sh
node tests/fixture-site.ts .e2e-content
KATHA_CONTENT_DIR=$PWD/.e2e-content pnpm build
pnpm exec playwright install chromium && pnpm e2e
```

## How a book gets in

```
content/drafts/<book>.book.json        a rights record waiting for your check (not published)
content/books/<book>/book.json          title, author, rights, voice, chapter order
content/books/<book>/chapters/01.json   paragraphs of sentences with stable IDs, and the chapter companion
content/books/<book>/timings/01.json    when each sentence is spoken
content/books/<book>/audio/<hash>.mp3   the narration, published as the site's own files
content/books/<book>/pronunciation.json written form -> spoken form
content/books/<book>/corrections.json   wording fixes, logged in corrections.md for review
```

1. **Check the rights.** In India a published work is free 60 years after the start of the year after the author's
   death. A translation, foreword, modern edition or illustration has its own copyright. Record author, death year,
   translator, source and licence in the draft.
2. **Import a chapter** from Hindi Wikisource or from a text file you have (never typed from memory):
   `pnpm import-book nirmala --chapter 1 --wikisource` or `pnpm import-book nirmala --chapter 1 --file ch1.txt`.
   Only page numbers, headers and broken lines are cleaned. Any wording fix goes in `corrections.json` and is
   listed in `corrections.md`. Importing again keeps every sentence's ID.
3. **Approve it.** Read the text and `corrections.md`, then set `"rightsChecked": true` in `book.json`. Until then
   the build fails on purpose, so do not commit the book.
4. **Write the chapter companions** (a short recap before, one idea and one question after, in simple Hindi, based
   only on that chapter). They start with `"approved": false` and appear only once you set `true`.

## Narration (on your computer only)

Put your key in `.env.local` (copy `.env.example`). It is git-ignored; never commit it or give it a `VITE_` name.

```sh
pnpm credits                         # your real balance and renewal date (free)
pnpm estimate nirmala                # characters, minutes, free months needed, or the one-time price
pnpm voices                          # voices your account can use through the API, with free previews
pnpm narrate nirmala --sample        # only if no voice is chosen: 150 characters in up to 3 voices
pnpm narrate nirmala --try "मोटेराम ने कहा।"   # check names and hard words before a chapter
pnpm narrate nirmala --chapter 1     # as much as this month's credits allow; run again next month to continue
pnpm narrate nirmala --all           # every chapter in order; asks you to type how many credits it will use
pnpm verify nirmala                  # narrated chapters must pass; chapters without audio are listed as pending
```

- **Free plan:** 10,000 credits a month. Library voices cannot be used through the API on the free plan, so choose
  one of ElevenLabs' default voices. Free-plan audio must credit elevenlabs.io in its title (the scripts do this)
  and may not be used commercially.
- **Change the voice:** put the new ID in `voice.voiceId` in `book.json` and narrate again. Old pieces stay cached.
- **Fix a mispronounced word:** add `"written": "spoken"` to `pronunciation.json`, check it with `--try`, then
  narrate the chapter again. Only the pieces containing the word are sent again; Maa's text does not change.
- **Back up `.cache/`.** It holds every paid piece. Without it, re-narrating costs credits again.
- The money budget in `katha.config.ts` is $0. The scripts refuse on a paid plan unless you raise it.

## Publish

Commit and push to `main`. GitHub Actions runs lint, type checks, unit and browser tests, builds production and
staging, checks the size against the 1 GB GitHub Pages limit (with a warning at 70%), deploys, and then loads the
live pages in a browser. A push to a `staging` branch updates `/katha/staging/`.

## Licences

- **Code:** [AGPL-3.0-only](LICENSE).
- **Book texts and audio** have their own terms, listed for each book in its `book.json` and on the app's About page.
- **Narration** is made with [ElevenLabs](https://elevenlabs.io) (elevenlabs.io).

Reasons for each choice are in [`docs/decisions`](docs/decisions).
