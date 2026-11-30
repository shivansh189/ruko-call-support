import { expect, it } from 'vitest'
import { hi } from '../src/i18n/hi'
import { en } from '../src/i18n/en'
import { assess } from '../src/engine/score'
import { moneyAlreadySent } from '../src/engine/signals'
import cases from '../eval/scripts.json'
const roman = [
  'Mujhe CBI se call aaya, giraftari ka warrant hai, video call par rehne ko kaha, paise bhejo',
  'Bank se phone aaya, OTP maang rahe hain',
  'Bete ka naya number, accident hua, paise bhejo, papa ko mat batana',
  'Koi bol raha tha bijli ka bill baki hai',
  'Bank ne mere khud ke transaction ka OTP bheja',
  'Paise chale gaye',
]
it.each([0, 1, 2, 3, 4, 5])('preserves bilingual sample verdict and loss route %i', (i) => {
  const reference = assess(hi.sampleTexts[i])
  for (const text of [roman[i], en.sampleTexts[i]]) {
    const actual = assess(text)
    expect([actual.level, actual.type]).toEqual([reference.level, reference.type])
    expect(moneyAlreadySent(text)).toBe(moneyAlreadySent(hi.sampleTexts[i]))
  }
})
it('uses 40 distinct labelled scripts in a reproducible stratified split', () => {
  expect(new Set(cases.map((x) => x.script)).size).toBe(40)
  expect(cases.filter((x) => x.scam)).toHaveLength(25)
  expect(cases.filter((x) => x.split === 'held-out')).toHaveLength(12)
})
it('keeps translations complete', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(hi).sort())
  expect(Object.keys(en.reasons)).toEqual(Object.keys(hi.reasons))
})
