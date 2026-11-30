import { describe, expect, it } from 'vitest'
import { normalise } from '../src/engine/normalise'
import { parseAmount } from '../src/engine/amounts'
describe('speech normalisation', () => {
  it.each(['पुलिस, वारंट। पैसे भेजो!', 'police warrant paise bhejo', 'police warrant send money'])(
    'normalises %s',
    (text) => expect(normalise(text)).toBe('police warrant paise bhejo'),
  )
  it('preserves unknown words and normalises digits and slash', () =>
    expect(normalise('रीना १२/२०')).toBe('रीना 12 by 20'))
  it.each(['जी हाँ', 'yes', 'हो'])('parses affirmation %s', (text) =>
    expect(normalise(text)).toBe('haan'),
  )
  it('keeps unknown distinct from no', () => expect(normalise('पता नहीं')).toBe('pata nahi'))
  it.each([
    ['पचास हज़ार', 50000],
    ['50 hazaar', 50000],
    ['50k', 50000],
    ['दो लाख', 200000],
    ['1.5 lakh', 150000],
    ['ek crore', 10000000],
    ['five thousand', 5000],
    ['₹1,25,000', 125000],
    ['one lakh twenty five thousand', 125000],
    ['याद नहीं', null],
  ] as const)('parses %s', (text, result) => expect(parseAmount(text)).toBe(result))
})
