# Katha

A free Hindi reading and listening app for Maa. Read README.md and docs/decisions first.

## Commands

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (all must pass before a push)
- Browser tests: `node tests/fixture-site.ts .e2e-content && KATHA_CONTENT_DIR=$PWD/.e2e-content pnpm build && pnpm e2e`
- Narration (owner's computer only, needs `.env.local`): `pnpm credits | estimate | voices | narrate | verify <book>`

## Content rules (these matter more than any feature)

- Only books we may legally use. India: author's life plus 60 years from the next calendar year. Translations,
  modern editions, forewords and illustrations have their own copyright.
- Never write book text from memory. Import it from a file the owner supplies or a named source such as Hindi
  Wikisource. If the source is unreachable, stop and ask for the file.
- Keep the author's words. Clean only scanning errors, page numbers, headers and broken lines. Every wording fix
  goes in `corrections.json` and is logged in `corrections.md`.
- Every book records author, death year, translator, source, licence and `rightsChecked`. Only the owner sets
  `rightsChecked: true`. Never commit book text whose `rightsChecked` is not true.
- Chapter companions: simple, warm, spoken Hindi, from that chapter only, no spoilers, no preaching, no medical,
  legal or money advice. Save with `approved: false`.
- Never commit personal recordings (`note.mp3`), keys or `.env.local`.

## Money

- Never call ElevenLabs in tests; use `tests/fake-tts.ts`. Ask the owner before any call that uses credits or money,
  before deploying publicly and before deleting content. The budget is $0; never enable usage billing.

## Design rules

- Book text 22 px (up to 32), line height 1.8, nothing under 18 px. Touch targets 56 px, play/pause 72 px.
- Contrast 7:1 for reading text, 4.5:1 for the rest. Every icon has a visible Hindi word, except play/pause.
- No gesture-only actions, hidden menus or disappearing messages. Works at 200% zoom, with TalkBack and reduced motion.
- A well-made Hindi paperback: off-white page, near-black ink, one deep accent. No gradients, glass, glow or emoji.
- All interface text lives in `src/strings.ts`, in everyday Hindi.
- Do not build: coins, payments, ads, streaks, badges, autoplay into another book, feeds, push notifications,
  social features, logins or a chatbot. Storage names start with `katha`; the service worker stays under `/katha/`.
