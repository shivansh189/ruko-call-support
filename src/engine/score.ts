import { type Level, type Pattern, type Question, type Signal, thresholds, weights } from './config'
import { extract, type Match } from './signals'

export interface Verdict {
  level: Level
  score: number
  type: Pattern
  matches: Match[]
  unanswered: Question[]
  override: Signal[]
  amountRaised: boolean
}
export const riskLevel = (score: number): Level =>
  score >= thresholds.high ? 'HIGH' : score >= thresholds.medium ? 'MEDIUM' : 'LOW'

export function scoreMatches(
  matches: Match[],
  answered: Question[] = [],
  amount: number | null = null,
): Verdict {
  const ids = new Set(matches.map((m) => m.id))
  const has = (id: Signal) => ids.has(id)
  // A delivery is context. Give it risk weight only when the story also reports a concrete demand or threat.
  if (
    has('PARCEL') &&
    (has('MONEY_REQUEST') ||
      has('THREAT') ||
      has('CREDENTIAL') ||
      has('REMOTE_ACCESS') ||
      has('ISOLATION'))
  ) {
    matches = matches.map((m) => (m.id === 'PARCEL' ? { ...m, weight: weights.PARCEL } : m))
  }
  const overrides: Signal[][] = [
    ['CREDENTIAL'],
    ['AUTHORITY', 'MONEY_REQUEST'],
    ['ISOLATION', 'THREAT'],
    ['FAMILY_EMERGENCY', 'MONEY_REQUEST'],
  ]
  const override = overrides.find((group) => group.every(has)) ?? []
  const score = Math.max(
    0,
    Math.min(
      100,
      matches.reduce((sum, m) => sum + m.weight, 0),
    ),
  )
  let level: Level = override.length ? 'HIGH' : riskLevel(score)
  const amountRaised = amount !== null && amount >= thresholds.prepayment && level !== 'HIGH'
  if (amountRaised) level = level === 'LOW' ? 'MEDIUM' : 'HIGH'
  const patterns: [Pattern, boolean][] = [
    [
      'DIGITAL_ARREST',
      has('AUTHORITY') && has('THREAT') && (has('ISOLATION') || has('MONEY_REQUEST')),
    ],
    [
      'FAMILY_EMERGENCY',
      has('FAMILY_EMERGENCY') && (has('MONEY_REQUEST') || has('ISOLATION') || !has('THREAT')),
    ],
    ['PRIZE', has('PRIZE')],
    ['INVESTMENT', has('INVESTMENT')],
    ['PARCEL', matches.some((m) => m.id === 'PARCEL' && m.weight > 0)],
    ['UTILITY', has('UTILITY')],
    ['REMOTE_ACCESS', has('REMOTE_ACCESS')],
    ['OTP_KYC', has('CREDENTIAL') || has('KYC')],
    ['FAMILY_EMERGENCY', has('FAMILY_EMERGENCY')],
  ]
  const known: Record<Question, boolean> = {
    who: has('AUTHORITY'),
    askMoney: has('MONEY_REQUEST'),
    secret: has('ISOLATION'),
    parcelFee: has('MONEY_REQUEST'),
  }
  let candidates: Question[] = ['who', 'askMoney', 'secret']
  if (has('PARCEL')) {
    const otherConcerns = matches.some((m) => m.weight > 0)
    candidates = otherConcerns ? ['parcelFee', 'who', 'secret'] : ['parcelFee']
  }
  const unanswered = candidates
    .filter((q) => !known[q] && !answered.includes(q))
    .slice(0, Math.max(0, 3 - answered.length))
  return {
    level,
    score,
    type: patterns.find(([, yes]) => yes)?.[0] ?? 'UNKNOWN',
    matches,
    unanswered,
    override,
    amountRaised,
  }
}

export const assess = (text: string, answered: Question[] = [], amount: number | null = null) =>
  scoreMatches(extract(text), answered, amount)
