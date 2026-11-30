import { hasPhrase, normalise } from './normalise'
import { weights, type Question, type Signal } from './config'

const cues: Record<Signal, string[]> = {
  AUTHORITY: ['cbi', 'police', 'ed', 'customs', 'trai', 'court', 'cyber crime', 'narcotics'],
  THREAT: [
    'arrest',
    'arrested',
    'warrant',
    'fir',
    'case',
    'jail',
    'khata band',
    'sim band',
    'blocked',
    'frozen',
  ],
  ISOLATION: [
    'digital arrest',
    'kisi ko mat batana',
    'call mat katna',
    'stay on video',
    'dont tell anyone',
    'do not tell anyone',
    'dont hang up',
    'stay on the video call',
    'confidential',
  ],
  MONEY_REQUEST: [
    'paise bhejo',
    'transfer',
    'deposit',
    'safe account',
    'verification amount',
    'gift card',
    'crypto',
    'wire money',
    'pay a fee',
    'pay the fee',
    'send me money',
  ],
  CREDENTIAL: ['otp', 'pin', 'cvv', 'password', 'one time password'],
  REMOTE_ACCESS: ['anydesk', 'teamviewer', 'install app', 'apk', 'screen share', 'share my screen'],
  URGENCY: ['abhi', 'within an hour', 'today only', 'last chance', 'urgent', 'urgently'],
  UNSOLICITED: ['unknown number', 'they called me', 'whatsapp video call'],
  INVESTMENT: [
    'guaranteed returns',
    'trading group',
    'stock tips',
    'daily profit',
    'ipo allotment',
    'double money',
  ],
  PRIZE: ['lottery', 'prize', 'you won', 'lucky draw', 'kbc', 'claim fee'],
  FAMILY_EMERGENCY: [
    'accident',
    'hospital',
    'arrested',
    'police ne pakda',
    'new number',
    'dont tell dad',
  ],
  UTILITY: ['electricity bill', 'gas bill', 'disconnected tonight', 'call this number'],
  PARCEL: ['parcel', 'customs', 'drugs found', 'fedex'],
  KYC: ['kyc', 'update', 'khata band', 'link', 'account will be blocked'],
  USER_INITIATED: ['i called my bank'],
  VERIFIED_FAMILY: ['i called the old number'],
}
export interface Match {
  id: Signal
  cue: string
  weight: number
  question?: Question
}

// Receipt of a self-initiated OTP is a narrow exception. An explicit sharing request wins.
function ownOtpReceipt(text: string): boolean {
  const receipt = /\b(received|sent|got|aaya|bheja|mila)\b|भेजा|आया|मिला/u
  const solicitation =
    /\b(share|tell|asked|ask|asking|give|read out|batao|maang|mang|bataiye|bataye|bataane)\b|मांग|माँग|बताओ|बताइए|बताने|बोलो|साझा/u
  return hasPhrase(text, 'own transaction') && receipt.test(text) && !solicitation.test(text)
}

export function extract(input: string): Match[] {
  const text = normalise(input)
  const matches: Match[] = []
  for (const id of Object.keys(cues) as Signal[]) {
    const cue = cues[id].find((candidate) => hasPhrase(text, candidate))
    if (!cue) continue
    if (
      id === 'CREDENTIAL' &&
      cue === 'otp' &&
      ownOtpReceipt(text) &&
      !['pin', 'password', 'cvv'].some((other) => hasPhrase(text, other))
    )
      continue
    matches.push({ id, cue, weight: weights[id] })
  }
  return matches
}

export function moneyAlreadySent(input: string): boolean {
  // Preserve order around a negated or hypothetical statement.
  const text = normalise(input)
  const withoutHypotheticals = text
    .replace(/\b(?:if|agar|suppose|before)\s+(?:i\s+)?money sent\b/g, '')
    .replace(/अगर\s+money sent/gu, '')
    .replace(/\bmoney sent\s+(?:nahi|nhi)\b/g, '')
  if (hasPhrase(withoutHypotheticals, 'money sent')) return true
  // Completed payments can include an amount between the verb and the word for money.
  return withoutHypotheticals.split(/(?: लेकिन | but )/u).some((clause) => {
    if (/(?:\b(?:if|before|agar|not|never|nahi)\b|अगर|पहले)/u.test(clause)) return false
    return (
      /\bi (?:have |already )*(?:paid|transferred|sent) (?:rs |inr |rupees )?\d|\bi (?:have |already )*transferred (?:the |my )?money\b/u.test(
        clause,
      ) ||
      /(?:रुपये|रुपए|रकम|पैसे|rupees|rupaye|paise) (?:transfer )?(?:कर दिए|कर दिये|भेज दिए|भेज दी|bhej diye|kar diye)/u.test(
        clause,
      )
    )
  })
}
