import { expect, it } from 'vitest'
import { fresh, step, type Session, type Event } from '../src/flow/machine'
const next = (s: Session) => step(s, { type: 'NEXT' })
const savedFamily = [
  {
    id: 'member-1',
    createdAt: 1,
    name: 'Test contact',
    number: '+919000000001',
    relation: 'Family',
  },
]
const say = (s: Session, text: string, guardian = true) =>
  step(s, { type: 'ANSWER', text, members: guardian ? savedFamily : [] })
const listening = () => next(step(fresh(), { type: 'START', mode: 'call' }))
const triage = (text: string) => next(say(listening(), text))
it.each([
  ['मुझे सीबीआई से कॉल आया, गिरफ़्तारी का वारंट है, वीडियो कॉल पर रहने को कहा, पैसे भेजो', 'DIGITAL_ARREST'],
  ['बैंक से फ़ोन आया, ओटीपी माँग रहे हैं', 'OTP_KYC'],
  ['बेटे का नया नंबर, एक्सीडेंट हुआ, पैसे भेजो, पापा को मत बताना', 'FAMILY_EMERGENCY'],
])('immediate high verdict %s', (text, type) => {
  const s = triage(text)
  expect(s.stage).toBe('VERDICT')
  expect(s.verdict).toMatchObject({ level: 'HIGH', type })
  expect(s.answered).toEqual([])
})
it.each([
  ['कोई बोल रहा था बिजली का बिल बाकी है', 'MEDIUM'],
  ['बैंक ने मेरे खुद के ट्रांज़ैक्शन का ओटीपी भेजा', 'LOW'],
])('caps neutral follow-ups for %s', (text, level) => {
  let s = triage(text)
  for (let i = 0; i < 3; i++) s = next(say(s, 'पता नहीं'))
  expect(s.stage).toBe('VERDICT')
  expect(s.answered).toHaveLength(3)
  expect(s.verdict?.level).toBe(level)
})
it('rescores confirmed answers and skips questions already resolved', () => {
  let s = triage('warrant')
  s = next(say(s, 'yes'))
  expect(s.verdict?.unanswered).toEqual(['askMoney', 'secret'])
  s = next(say(s, 'yes'))
  expect(s.stage).toBe('VERDICT')
})
it('requires a separate specific confirmation and a guardian', () => {
  const offer = next(triage('otp'))
  expect(say(offer, 'no').stage).toBe('DONE')
  expect(say(offer, 'yes', false).outcome).toBe('noContact')
  const confirm = say(offer, 'हाँ')
  expect(confirm.stage).toBe('FAMILY_CONFIRM')
  expect(say(confirm, 'हाँ').stage).toBe('FAMILY_CONFIRM')
  expect(say(confirm, 'हाँ भेजो').outcome).toBe('draft')
  expect(say(confirm, 'no').outcome).toBe('finished')
})
it.each(['yes', 'यस', 'येस', 'हाँ जी', 'जी हाँ', 'हाँ बता दो'])(
  'understands a spoken family offer response: %s',
  (reply) => {
    expect(say(next(triage('otp')), reply).stage).toBe('FAMILY_CONFIRM')
  },
)
it.each(['no', 'नो', 'जी नहीं', 'नहीं जी', 'no thanks'])('declines by voice: %s', (reply) => {
  const result = say(next(triage('otp')), reply)
  expect(result).toMatchObject({ stage: 'DONE', outcome: 'finished' })
})
it('can listen again after a keyboard answer or silence fallback', () => {
  const offer = next(triage('OTP'))
  const fallback = step(step(offer, { type: 'SILENCE' }), { type: 'SILENCE' })
  expect(fallback.keyboard).toBe(true)
  expect(say(fallback, 'हाँ')).toMatchObject({ stage: 'FAMILY_CONFIRM', keyboard: false })
})
it('reads back an unscored final option before acting', () => {
  const offer = next(triage('OTP'))
  const pending = step(offer, { type: 'ANSWER', text: 'यस', confidence: 0, members: savedFamily })
  expect(pending).toMatchObject({ stage: 'FAMILY_OFFER', pending: 'यस' })
  const confirm = step(pending, {
    type: 'ANSWER',
    text: 'yes',
    confidence: 0,
    members: savedFamily,
  })
  expect(confirm).toMatchObject({ stage: 'FAMILY_CONFIRM', outcome: 'finished', pending: null })
  expect(say(confirm, 'yes').outcome).toBe('finished')
  expect(say(confirm, 'हाँ भेज दो').outcome).toBe('draft')
  expect(step(offer, { type: 'ANSWER', text: 'हाँ', confidence: 0.3 }).retries).toBe(1)
})
it('collects five details after money was sent even from a family prompt', () => {
  const loss = say(next(triage('OTP')), 'पैसे चले गए')
  expect(loss.stage).toBe('MONEY_SENT')
  let s = next(loss)
  for (const text of ['पचास हज़ार', 'कल', 'UPI', 'नंबर 123', 'पता नहीं']) s = say(s, text)
  expect(s.stage).toBe('DONE')
  expect(s.details).toEqual(['पचास हज़ार', 'कल', 'UPI', 'नंबर 123', ''])
  expect(step(s, { type: 'HOME' })).toEqual(fresh())
})
it('handles confidence, silence, and recovery', () => {
  let s = step(listening(), { type: 'ANSWER', text: 'otp', confidence: 0.59 })
  expect(s.retries).toBe(1)
  s = step(s, { type: 'SILENCE' })
  expect(s.keyboard).toBe(true)
  s = step(s, { type: 'ERROR', fault: 'blocked' })
  expect(s.fault).toBe('blocked')
  expect(step(s, { type: 'KEYBOARD' }).stage).toBe('LISTEN')
  s = step(s, { type: 'RESUME' })
  expect(s.keyboard).toBe(false)
  const pending = step(s, { type: 'ANSWER', text: 'otp', confidence: 0.85 })
  expect(pending.pending).toBe('otp')
  expect(say(pending, 'no').pending).toBeNull()
  expect(next(say(pending, 'yes')).verdict?.level).toBe('HIGH')
})
it('routes global commands and prepayment', () => {
  let s = listening()
  s = say(s, 'रुकिए')
  expect(s.paused).toBe(true)
  s = say(s, 'फिर से बोलिए')
  expect(s.paused).toBe(false)
  s = say(s, 'धीरे बोलिए')
  expect(s.slow).toBe(true)
  s = say(s, '1930')
  expect(s.callCard).toBe(true)
  s = step(s, { type: 'CLOSE_CALL' })
  expect(say(s, 'शुरू से').stage).toBe('GREET')
  s = next(say(s, 'पैसे भेजने से पहले'))
  s = next(say(s, 'trading group 50k'))
  expect(s.verdict?.level).toBe('HIGH')
})
it('loads sample into the same triage and explicit emergency entry', () => {
  expect(next(step(fresh(), { type: 'SAMPLE', text: 'OTP' })).verdict?.level).toBe('HIGH')
  expect(step(fresh(), { type: 'START', mode: 'loss' }).stage).toBe('MONEY_SENT')
  for (const e of ['NEXT', 'REPEAT', 'STOP', 'RESUME'] as Event['type'][])
    expect(step(fresh(), { type: e } as Event)).toBeDefined()
})
