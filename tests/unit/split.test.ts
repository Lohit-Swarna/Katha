import { describe, expect, it } from 'vitest'
import { splitSentences } from '../../src/lib/text/split.ts'

describe('Hindi sentence splitting', () => {
  it('splits on the danda, question mark and exclamation mark', () => {
    expect(splitSentences('वह घर गया। क्या तुम आओगे? कितना सुंदर है! अंत')).toEqual(['वह घर गया।', 'क्या तुम आओगे?', 'कितना सुंदर है!', 'अंत'])
  })
  it('keeps closing quotation marks with their sentence', () => {
    expect(splitSentences('उसने कहा, "मैं आऊँगी।" फिर वह चली गई।')).toEqual(['उसने कहा, "मैं आऊँगी।"', 'फिर वह चली गई।'])
    expect(splitSentences('“क्या सच?” उसने पूछा।')).toEqual(['“क्या सच?”', 'उसने पूछा।'])
    expect(splitSentences("'ठीक है!' बस।")).toEqual(["'ठीक है!'", 'बस।'])
  })
  it('does not split on a full stop, which Hindi uses in abbreviations', () => {
    expect(splitSentences('डॉ. वर्मा आए। ठीक है।')).toEqual(['डॉ. वर्मा आए।', 'ठीक है।'])
  })
  it('treats runs of marks and the double danda as one end', () => {
    expect(splitSentences('सच?! हाँ।। ॥ अंत॥')).toEqual(['सच?!', 'हाँ।।', '॥', 'अंत॥'])
  })
  it('joins broken lines and extra spaces', () => {
    expect(splitSentences('एक  लंबा\nवाक्य।\n  दूसरा।')).toEqual(['एक लंबा वाक्य।', 'दूसरा।'])
  })
  it('keeps every character of the original text', () => {
    const text = 'वह बोली—"नहीं!" और फिर चुप हो गई। कोई कुछ न बोला?'
    expect(splitSentences(text).join(' ')).toBe(text)
  })
})
