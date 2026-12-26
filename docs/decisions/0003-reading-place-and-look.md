# 0003: Her place, settings and the look

Date: 26 December 2026

## Look
- Same frame as Prologue: a floating side panel beside one large sheet on wide screens, and a floating
  bar at the bottom on phones. On a chapter the player takes the bar's place.
- Day and night colours come from one set of `light-dark()` tokens in `src/styles.css`. Settings can
  follow the phone or force day or night; `public/boot.js` applies the choice before the first paint.
- Covers are drawn in SVG from the book's name, so no image files and no inline styles (the content
  security policy forbids those). Progress bars are SVG for the same reason.

## Her place
- Saved in IndexedDB as `katha:progress` (`katha:staging:progress` on staging), one record per chapter.
- Saved every 5 seconds while a voice plays, when it stops, when the phone hides the page, and on leaving.
  While reading, the top line on screen is her place, but only after she scrolls herself.
- Listening resumes 5 seconds before where she stopped. Reading resumes at the saved sentence.
- A chapter is finished when the voice reaches its end, or when she scrolls to its end while reading.
- Home offers the chapter she touched last, or the next one if she finished it. On her first visit it
  offers the first chapter of the first book.

## Settings
- Text size in four steps (22, 25, 28, 32px), theme, and the next chapter starting by itself.
- Kept in localStorage, because boot.js must read theme and size before the page paints.
- The next chapter starts by itself only when she switches it on. The sleep timer "end of chapter" wins.

## Menu language
- Settings offers Hindi, English and Telugu for the app's own words (`src/strings.ts`). Hindi is the default
  and the language of the pages drawn ahead of time; boot.js sets `<html lang>` before the first paint.
- Books are never translated. Their text, titles and descriptions keep the language the author wrote in,
  marked with `lang` from book.json (`language` is now any language code, not only "hi").
- Telugu menus use Anek Telugu, the Telugu face of the same family, self-hosted like the others.
