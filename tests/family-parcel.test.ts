import { expect, it } from 'vitest'
import { fresh, step, type Session } from '../src/flow/machine'
import { spokenRecipient } from '../src/family/recipient'
import { assess } from '../src/engine/score'
import { hi } from '../src/i18n/hi'
import { en } from '../src/i18n/en'
import { lineFor, verdictLine } from '../src/ui/lines'
const a = { id: 'A', createdAt: 1, name: 'Asha', number: '+919000000001', relation: 'Daughter' }
const b = { id: 'B', createdAt: 2, name: 'Ravi', number: '+919000000002', relation: 'Son' }
const offer: Session = { ...fresh(), stage: 'FAMILY_OFFER', verdict: assess('OTP') }
const reply = (s: Session, text: string, members = [a, b]) =>
  step(s, { type: 'ANSWER', text, members })
const choose = () => reply(offer, 'yes')
it.each(['Ravi', 'son', 'नंबर दो', 'दूसरा', 'number 2', '२'])(
  'selects a member from the spoken list using %s',
  (word) => {
    const chosen = reply(choose(), word)
    expect(chosen.recipient).toEqual(b)
    expect(chosen.stage).toBe('FAMILY_CONFIRM')
    expect(lineFor(chosen, en, 'en-IN')).toContain('Ravi')
    expect(lineFor(chosen, hi, 'hi-IN')).toContain('0 0 0 2')
    expect(reply(chosen, 'yes').outcome).toBe('finished')
    expect(reply(chosen, 'yes send it').outcome).toBe('draft')
  },
)
it('never guesses between people with the same name or relationship', () => {
  const members = [a, { ...b, name: 'Asha', relation: 'Daughter' }]
  expect(spokenRecipient('Asha', members)).toBeNull()
  expect(spokenRecipient('Daughter', members)).toBeNull()
  expect(spokenRecipient('पहला', members)).toBe(a)
  expect(spokenRecipient('9000000002', members)).toBeNull()
})
it('reconfirms an edited phone and never substitutes a removed recipient on send', () => {
  const selected = reply(choose(), 'Ravi')
  for (const latest of [[a], [a, { ...b, number: '+919000000009' }], []]) {
    const changed = reply(selected, 'हाँ भेजो', latest)
    expect(changed.outcome).not.toBe('draft')
    expect(changed.directoryChanged).toBe(true)
  }
  const reordered = step(choose(), { type: 'PICK_MEMBER', id: 'B', members: [b, a] })
  expect(reordered.recipient?.id).toBe('B')
})
it('reads back a zero-confidence spoken recipient then asks for separate WhatsApp approval', () => {
  const heard = step(choose(), { type: 'ANSWER', text: 'दो', confidence: 0, members: [a, b] })
  expect(heard.pending).toBe('दो')
  expect(reply(heard, 'हाँ').recipient).toEqual(b)
})
it.each([
  'पैकेट छुड़ाने के लिए शुल्क चुकाने को कहा।',
  'They demanded an extra fee to release my parcel.',
  'Courier ne extra fee pay karne ko kaha.',
])('recognises a release demand: %s', (text) => {
  const v = assess(text)
  expect(v).toMatchObject({ type: 'PARCEL', level: 'HIGH' })
  expect(verdictLine({ ...fresh(), verdict: v }, hi)).toContain(hi.parcelReason)
})
it.each([
  'The courier rang the bell about my parcel and asked where to leave it.',
  'The receipt lists the delivery charge.',
  'No need to pay an extra fee to release this parcel.',
])('asks one focused question for neutral delivery context: %s', (text) => {
  const s = step(step(fresh(), { type: 'SAMPLE', text }), { type: 'NEXT' })
  expect(s.verdict).toMatchObject({ level: 'LOW', unanswered: ['parcelFee'] })
  const no = step(reply(s, 'no'), { type: 'NEXT' })
  expect(no.stage).toBe('VERDICT')
  expect(no.verdict?.level).toBe('LOW')
  const yes = step(reply(s, 'yes'), { type: 'NEXT' })
  expect(yes.verdict).toMatchObject({ level: 'HIGH', type: 'PARCEL' })
  expect(verdictLine(yes, en)).toContain(en.parcelReason)
})
it('explains OTP matches aloud without repeating a code or transcript', () => {
  const requested = {
    ...offer,
    stage: 'VERDICT' as const,
    verdict: assess('बैंक से फ़ोन आया, ओटीपी माँग रहे हैं'),
  }
  expect(lineFor(requested, hi, 'hi-IN')).toContain(hi.otpRequestReason)
  const s = { ...fresh(), stage: 'VERDICT' as const, verdict: assess('bank OTP 654321') }
  expect(lineFor(s, hi, 'hi-IN')).toContain(hi.otpReason)
  expect(lineFor(s, en, 'en-IN')).not.toContain('654321')
})
