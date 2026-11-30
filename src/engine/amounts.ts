import { normalise } from './normalise'

const values: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  chaar: 4,
  paanch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  bees: 20,
  tees: 30,
  chalis: 40,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
}
const units: Record<string, number> = { hazaar: 1000, k: 1000, lakh: 100000, crore: 10000000 }

const currencyWords = new Set([
  'rupees',
  'rupee',
  'rs',
  'inr',
  'rupaye',
  'rupay',
  'रुपये',
  'रुपए',
  'रुपया',
])
const isNumberWord = (word: string) =>
  /^\d+(\.\d+)?k?$/.test(word) ||
  Object.hasOwn(values, word) ||
  Object.hasOwn(units, word) ||
  word === 'sau'

/** Keep estimates, ranges and unfamiliar number words verbatim on the helpline card. */
export function reportAmount(input: string): number | null {
  const words = normalise(input).split(' ')
  return words.every(
    (word) => isNumberWord(word) || currencyWords.has(word) || ['and', 'और'].includes(word),
  )
    ? parseAmount(input)
    : null
}

/** Prefer a currency-marked or scaled amount over an unrelated number in the story. */
export function paymentAmount(input: string): number | null {
  const words = normalise(input.replace(/₹/gu, ' rs ')).split(' ')
  for (let i = 0; i < words.length; i++) {
    if (!isNumberWord(words[i])) continue
    let end = i + 1
    while (end < words.length && isNumberWord(words[end])) end++
    const phrase = words.slice(i, end)
    const suffixCurrency = currencyWords.has(words[end]) && !isNumberWord(words[end + 1] ?? '')
    if (
      currencyWords.has(words[i - 1]) ||
      suffixCurrency ||
      phrase.some((w) => Object.hasOwn(units, w) || /^\d+(\.\d+)?k$/.test(w))
    )
      return parseAmount(phrase.join(' '))
    i = end - 1
  }
  const stated = normalise(input).match(
    /(?:^| )(?:pay|send|bhejna|भेजना|भेजने|भेजूँगा) (\d{1,9})(?: |$)/u,
  )
  return stated ? Number(stated[1]) : reportAmount(input)
}

/** Returns the first amount, stopping before adjacent narrative such as a time or UTR. */
export function parseAmount(input: string): number | null {
  const words = normalise(input)
    .replace(/(\d)k\b/g, '$1 k')
    .split(' ')
  let total = 0,
    group = 0,
    started = false
  for (const word of words) {
    if (/^\d+(\.\d+)?$/.test(word) || Object.hasOwn(values, word)) {
      group += values[word] ?? Number(word)
    } else if (word === 'sau') {
      group = (group || 1) * 100
    } else if (Object.hasOwn(units, word)) {
      total += (group || 1) * units[word]
      group = 0
    } else if (started) {
      if (word === 'and' || word === 'और') continue
      break
    } else continue
    started = true
  }
  return started && Number.isFinite(total + group) ? total + group : null
}
