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
  PARCEL: ['drugs found', 'parcel', 'customs', 'fedex'],
  KYC: ['kyc', 'update', 'khata band', 'link', 'account will be blocked'],
  USER_INITIATED: ['i called my bank'],
  VERIFIED_FAMILY: ['i called the old number'],
}
export interface Match {
  id: Signal
  cue: string
  weight: number
  question?: Question
  extraParcelFee?: boolean
  otpRequested?: boolean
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
  const parcel = cues.PARCEL.some((word) => hasPhrase(text, word))
  const extraFee =
    parcel &&
    input.split(/[।.!?;]|\bbut\b|लेकिन/iu).some((part) => {
      const clause = normalise(part)
      if (!hasPhrase(clause, 'fee')) return false
      // An already-paid, waived or explicitly denied charge is not a new payment demand.
      if (/\b(no|not|never|nahi|already paid|waived|refunded)\b|माफ|पहले ही/u.test(clause))
        return false
      const extra =
        /\b(release|redelivery|clearance|extra|additional|alag se)\b|अलग से|अतिरिक्त|दोबारा/u.test(
          clause,
        )
      const demand =
        /\b(pay|demand|demanded|demands|asked for|maangi|mangi|dena hoga)\b|चुकाने|चुकाना|भरने को|देना होगा|माँग|मांग/u.test(
          clause,
        )
      return extra && demand
    })
  for (const id of Object.keys(cues) as Signal[]) {
    const cue =
      id === 'MONEY_REQUEST' && extraFee
        ? 'fee'
        : cues[id].find(
            (candidate) =>
              hasPhrase(text, candidate) &&
              !(
                parcel &&
                id === 'MONEY_REQUEST' &&
                ['pay a fee', 'pay the fee'].includes(candidate)
              ),
          )
    if (!cue) continue
    if (
      id === 'CREDENTIAL' &&
      cue === 'otp' &&
      ownOtpReceipt(text) &&
      !['pin', 'password', 'cvv'].some((other) => hasPhrase(text, other))
    )
      continue
    const weight = id === 'PARCEL' && cue !== 'drugs found' ? 0 : weights[id]
    matches.push({
      id,
      cue,
      weight,
      ...(id === 'MONEY_REQUEST' && extraFee ? { extraParcelFee: true } : {}),
      ...(id === 'CREDENTIAL' &&
      cue === 'otp' &&
      !/\b(?:not|never|nahi|didnt|dont)\b/u.test(text) &&
      /\b(?:asked|asking|asks) for (?:my |the |your |an )?otp\b|\botp (?:maang|mang)\b|\botp (?:माँग|मांग)/u.test(
        text,
      )
        ? { otpRequested: true }
        : {}),
    })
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
