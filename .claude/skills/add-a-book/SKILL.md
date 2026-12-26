---
name: add-a-book
description: Add a public-domain book to Katha, from the rights check and import to narration and publishing. Use when the owner asks to add, import or narrate a book or chapter.
---

# Add a book to Katha

Follow these steps in order. Stop and ask the owner wherever a step says so.

1. **Rights.** Find the author's death year and the edition. India: public domain from 1 January of the 61st year
   after the death year. A translation, modern edition, foreword or illustration has its own copyright. Write the
   record in `content/drafts/<book>.book.json` with `"rightsChecked": false`. Tell the owner what you found and
   where. Never set `rightsChecked` yourself.
2. **Import.** `pnpm import-book <book> --chapter N --wikisource` (needs `wikisourceTitle` in the record), or
   `--file <path>` with a file the owner gives you. If the source cannot be reached, stop and ask for the file.
   Never type or reconstruct book text from memory, not even a missing line.
3. **Check the text.** Compare with the source. Put scanning-error fixes in `content/books/<book>/corrections.json`
   (`chapter`, `find`, `replace`, `reason`) and import again; they are logged in `corrections.md`.
4. **Approval.** Ask the owner to read the text and corrections and set `rightsChecked: true`. Until then the build
   fails, and the book must not be committed.
5. **Companions.** For each chapter, draft `companion` in simple spoken Hindi from that chapter only: `before`
   (two-sentence recap, null for chapter 1, no spoilers) and `after` (one idea in 2-3 sentences) plus `question`.
   No preaching and no medical, legal or money advice. Save with `"approved": false`; the owner approves.
6. **Narration** happens on the owner's computer, never here. Tell them the commands from the README:
   `pnpm estimate`, `pnpm credits`, `pnpm voices`, then `narrate --try` for names, then `narrate --chapter N`.
   Every paid step asks them to confirm. Do not spend credits or money yourself.
7. **Verify and publish.** `pnpm verify <book>` must pass for narrated chapters (others show as pending). Run lint,
   type checks, tests and the build, then commit and push to `main`; the deploy workflow tests and publishes.
