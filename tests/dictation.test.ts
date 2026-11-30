import { expect, it } from 'vitest'
import { fresh, step } from '../src/flow/machine'
import { reviewNote } from '../src/flow/report'
import { en } from '../src/i18n/en'
import { hi } from '../src/i18n/hi'
import { detailValues, lineFor, reportText } from '../src/ui/lines'

const start = () => step(fresh(), { type: 'START', mode: 'call', dictation: true })

it('keeps free speech verbatim and reads only explicit bilingual headings', () => {
  const result = reviewNote(
    'उन्होंने फ़ोन किया।\nरकम: ५,०००–७,०००\nTime： 09:05\nMethod: UPI\nTransaction ID: 0007-Ab',
    [],
    hi.fields,
  )
  expect(result).toEqual({
    details: ['५,०००–७,०००', '09:05', 'UPI', '', '0007-Ab'],
    note: 'उन्होंने फ़ोन किया।',
    conflict: false,
  })
  const ambiguous = 'Amount: ₹700. Time: 09:05'
  expect(reviewNote(ambiguous, [], en.fields).note).toBe(ambiguous)
})

it('keeps both conflicting values for review, including an earlier guided answer', () => {
  const text = 'रकम: 500\nTime: today\nसमय: yesterday\nMethod: UPI\nRecipient:'
  const result = reviewNote(text, ['450'], en.fields)
  expect(result.details).toEqual(['', '', 'UPI', '', ''])
  expect(result.conflict).toBe(true)
  expect(result.note).toBe('Amount: 450\nरकम: 500\nTime: today\nसमय: yesterday')
})

it('does not turn a note mentioning consent or a voice command into an action', () => {
  const editor = step(start(), { type: 'START_REPORT', text: 'Yes, send it' })
  const card = step(editor, {
    type: 'SAVE_REPORT',
    note: 'Yes, send it',
    details: ['5–7', '', '', '', '001-23'],
  })
  expect(card).toMatchObject({ stage: 'DONE', outcome: 'finished', recipient: null })
  expect(detailValues(card, hi, 'hi-IN')).toEqual([
    '5–7',
    hi.unknown,
    hi.unknown,
    hi.unknown,
    '001-23',
  ])
  expect(lineFor(card, en, 'en-IN')).toBe(reportText(card, en, 'en-IN'))
  expect(reportText(card, en, 'en-IN')).toContain('What happened: Yes, send it')
  const reopened = step(card, { type: 'EDIT_REPORT' })
  expect(step(reopened, { type: 'CANCEL_REPORT' }).details).toEqual(card.details)
  expect(step(reopened, { type: 'HOME' })).toEqual(fresh())
})

it('carries a dictated loss story into review and clears it on restart', () => {
  const text = 'I already sent money. They said it was a delivery fee.'
  const editor = step(start(), { type: 'ANSWER', text })
  expect(editor).toMatchObject({
    stage: 'REPORT_EDIT',
    mode: 'loss',
    dictation: true,
    reportNote: text,
  })
  const guided = step(editor, { type: 'CANCEL_REPORT' })
  expect(guided.stage).toBe('GOLDEN_HOUR')
  expect(step(guided, { type: 'RESTART' })).toMatchObject({
    stage: 'LISTEN',
    dictation: true,
    reportNote: '',
  })
  expect(step(guided, { type: 'USE_VOICE' }).dictation).toBe(false)
})
