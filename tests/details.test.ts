import { expect, it } from 'vitest'
import { paymentAmount, reportAmount } from '../src/engine/amounts'
import { moneyAlreadySent } from '../src/engine/signals'
import { fresh, step } from '../src/flow/machine'
it('distinguishes a phone number from a payment amount', () => {
  expect(paymentAmount('Pay 9000000001 Rs 5000')).toBe(5000)
  expect(paymentAmount('unknown number 9000000001')).toBeNull()
  expect(paymentAmount('call at 7 for a trading group fifty thousand')).toBe(50000)
})
it('preserves uncertain or unfamiliar amounts on the read-out card', () => {
  expect(reportAmount('between five and seven thousand')).toBeNull()
  expect(reportAmount('साढ़े तीन लाख')).toBeNull()
  expect(reportAmount('पचास हज़ार रुपये')).toBe(50000)
})
it.each(['I transferred 5000 to them', 'I already sent ₹10,000', 'मैंने पचास हजार रुपये भेज दिए'])(
  'recognises a completed loss with intervening words %s',
  (text) => expect(moneyAlreadySent(text)).toBe(true),
)
it('records the actual yes response with the question as evidence', () => {
  const uncertain = step(step(fresh(), { type: 'SAMPLE', text: 'warrant' }), { type: 'NEXT' })
  const rescored = step(step(uncertain, { type: 'ANSWER', text: 'जी हाँ' }), { type: 'NEXT' })
  expect(rescored.verdict?.matches.find((m) => m.id === 'AUTHORITY')).toMatchObject({
    cue: 'जी हाँ',
    question: 'who',
  })
})
