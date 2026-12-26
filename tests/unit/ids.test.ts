import { describe, expect, it } from 'vitest'
import { assignIds } from '../../src/lib/text/ids.ts'

const first = [['क।', 'ख।'], ['ग।', 'घ।', 'ङ।']]

describe('stable sentence IDs', () => {
  it('numbers a fresh chapter in order', () => {
    const r = assignIds(null, first)
    expect(r.paragraphs.map((p) => p.id)).toEqual(['p001', 'p002'])
    expect(r.paragraphs.flatMap((p) => p.sentences.map((s) => s.id))).toEqual(['s0001', 's0002', 's0003', 's0004', 's0005'])
    expect(r.nextIds).toEqual({ sentence: 6, paragraph: 3 })
  })
  it('keeps IDs when the same text is imported again', () => {
    const a = assignIds(null, first)
    const b = assignIds(a, first)
    expect(b).toEqual(a)
  })
  it('keeps the ID of a corrected sentence and gives a new sentence a new ID', () => {
    const a = assignIds(null, first)
    const b = assignIds(a, [['क।', 'ख!'], ['नया।', 'ग।', 'घ।', 'ङ।']])
    const ids = b.paragraphs.flatMap((p) => p.sentences.map((s) => [s.id, s.text]))
    expect(ids).toEqual([['s0001', 'क।'], ['s0002', 'ख!'], ['s0006', 'नया।'], ['s0003', 'ग।'], ['s0004', 'घ।'], ['s0005', 'ङ।']])
    expect(b.paragraphs.map((p) => p.id)).toEqual(['p001', 'p002'])
  })
  it('never reuses an ID that was dropped', () => {
    const a = assignIds(null, first)
    const b = assignIds(a, [['क।'], ['ग।', 'घ।', 'ङ।']])
    const c = assignIds(b, [['क।', 'नया।'], ['ग।', 'घ।', 'ङ।']])
    expect(c.paragraphs[0]!.sentences.map((s) => s.id)).toEqual(['s0001', 's0006'])
  })
})
