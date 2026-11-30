import { normalise } from '../engine/normalise'
import type { Member } from './directory'

const positions = [
  ['ek', 'first', 'पहला', 'पहली', 'pehla'],
  ['do', 'second', 'दूसरा', 'दूसरी', 'dusra', 'doosra'],
  ['teen', 'third', 'तीसरा', 'तीसरी', 'teesra'],
  ['chaar', 'fourth', 'चौथा'],
  ['paanch', 'fifth', 'पाँचवाँ'],
  ['chhe', 'sixth'],
  ['saat', 'seventh'],
  ['aath', 'eighth'],
  ['nau', 'ninth'],
  ['das', 'tenth'],
]
const nameKey = (value: string) =>
  value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .trim()
    .replace(/[.,!?।]/gu, '')
    .replace(/\s+/gu, ' ')
/** Resolve against exactly the list the elder heard. Ambiguous names require another choice. */
export function spokenRecipient(text: string, members: Member[]): Member | null {
  const key = nameKey(text).replace(/ (?:को|ko)$/u, '')
  const matching = members.filter((m) =>
    [nameKey(m.name), nameKey(m.relation), nameKey(m.name).split(' ')[0]].includes(key),
  )
  if (matching.length) return matching.length === 1 ? matching[0] : null
  const index = normalise(key).replace(/^(?:number|option|नंबर|नम्बर|विकल्प) /u, '')
  const position = /^\d+$/.test(index)
    ? Number(index) - 1
    : positions.findIndex((words) => words.includes(index))
  return members[position] ?? null
}
