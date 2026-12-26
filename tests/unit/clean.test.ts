import { describe, expect, it } from 'vitest'
import { applyCorrections, cleanPlainText, extractWikisourceParagraphs } from '../../src/lib/text/clean.ts'

describe('cleaning', () => {
  it('drops page numbers and running headers and joins broken lines', () => {
    const raw = 'शीर्षक\nपहली पंक्ति\nटूटी हुई।\n\n— १२ —\n\nदूसरा अनुच्छेद।\n[13]\n'
    expect(cleanPlainText(raw, ['शीर्षक'])).toEqual(['पहली पंक्ति टूटी हुई।', 'दूसरा अनुच्छेद।'])
  })
  it('keeps hyphenated words whole across a line break', () => {
    expect(cleanPlainText('धीरे-\nधीरे चला।')).toEqual(['धीरे-धीरे चला।'])
  })
  it('reads Wikisource paragraphs without page numbers, headers or edit links', () => {
    const html = '<div class="mw-parser-output"><div class="ws-header">शीर्ष</div><p><span class="pagenum">[५]</span>पहला वाक्य। दूसरा।</p><p>५</p><p>तीसरा<sup class="reference">[1]</sup> वाक्य।</p></div>'
    expect(extractWikisourceParagraphs(html)).toEqual(['पहला वाक्य। दूसरा।', 'तीसरा वाक्य।'])
  })
  it('applies and logs wording corrections', () => {
    const r = applyCorrections(['उसने कहा।', 'कहा गया।'], 1, [
      { chapter: 1, find: 'उसने', replace: 'उसने भी', reason: 'test' },
      { chapter: 1, find: 'कहा', replace: 'बोला', reason: 'test' },
      { chapter: 2, find: 'x', replace: 'y', reason: 'other chapter' },
    ])
    expect(r.paragraphs[0]).toBe('उसने भी कहा।')
    expect(r.results.map((x) => x.status)).toEqual(['applied', 'ambiguous'])
  })
})
