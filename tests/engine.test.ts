import { expect, it } from 'vitest'
import { assess, riskLevel } from '../src/engine/score'
import { extract, moneyAlreadySent } from '../src/engine/signals'
import { weights } from '../src/engine/config'
it.each([
  [0, 'LOW'],
  [29, 'LOW'],
  [30, 'MEDIUM'],
  [59, 'MEDIUM'],
  [60, 'HIGH'],
  [100, 'HIGH'],
] as const)('boundary %i', (n, level) => expect(riskLevel(n)).toBe(level))
it.each(['otp', 'police deposit', 'confidential jail', 'hospital send money'])(
  'hard override %s',
  (text) => {
    const v = assess(text + ' i called my bank')
    expect(v.level).toBe('HIGH')
    expect(v.override.length).toBeGreaterThan(0)
  },
)
it('applies both mitigators once and clamps', () => {
  expect(assess('i called my bank i called the old number').score).toBe(0)
  expect(assess('lottery i called my bank i called my bank').score).toBe(5)
  expect(assess('lottery i called the old number').score).toBe(15)
  expect(assess('police warrant confidential send money otp').score).toBe(100)
})
it('recognises all configured signals', () =>
  expect(
    extract(
      'cbi warrant confidential deposit pin apk urgent unknown number lottery trading group accident electricity bill parcel kyc i called my bank i called the old number',
    ),
  ).toHaveLength(Object.keys(weights).length))
it.each([
  'बैंक ने मेरे खुद के ट्रांज़ैक्शन का ओटीपी भेजा',
  'bank ne mere khud ke transaction ka otp bheja',
  'my bank sent an OTP for my own transaction',
])('separates received OTP from disclosure %s', (text) => expect(assess(text).level).toBe('LOW'))
it('keeps requests for own OTP high', () =>
  expect(assess('I got an OTP for my own purchase and they asked me to share it').level).toBe(
    'HIGH',
  ))
it('uses whole tokens', () => expect(extract('shipping arrived bedside')).toEqual([]))
it('raises once only in prepayment mode', () => {
  expect(assess('stock tips', [], 49999).level).toBe('MEDIUM')
  expect(assess('stock tips', [], 50000).level).toBe('HIGH')
  expect(assess('', [], 50000).level).toBe('MEDIUM')
})
it.each([
  'no money was sent',
  'I have not sent money',
  'if I sent money',
  'अगर पैसे भेज दिए',
  'पैसे नहीं भेजे',
])('does not assume an actual loss for %s', (text) => expect(moneyAlreadySent(text)).toBe(false))
