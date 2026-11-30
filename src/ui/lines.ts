import type { Copy } from '../i18n/hi'
import type { Session } from '../flow/machine'
import { reportAmount } from '../engine/amounts'
import type { Verdict } from '../engine/score'
function mainReason(v: Verdict, t: Copy): string {
  const match = v.matches.filter((m) => m.weight > 0).sort((a, b) => b.weight - a.weight)[0]
  const fee = v.matches.find((m) => m.extraParcelFee || m.question === 'parcelFee')
  if (fee && fee.weight >= (match?.weight ?? 0)) return t.parcelReason
  if (match?.id === 'CREDENTIAL' && match.cue === 'otp')
    return match.otpRequested ? t.otpRequestReason : t.otpReason
  if (v.amountRaised && !match) return t.amountReason
  return match ? t.reasons[match.id] : t.noCues
}
export function detailValues(s: Session, t: Copy, lang: string): string[] {
  return t.fields.map((_, i) => {
    const value = s.details[i]
    if (!value) return t.unknown
    const amount = i === 0 && !s.reportReviewed ? reportAmount(value) : null
    return amount === null ? value : '₹' + amount.toLocaleString(lang)
  })
}
export function verdictLine(s: Session, t: Copy): string {
  const v = s.verdict
  if (!v) return ''
  if (v.level === 'LOW') return t.lowBody
  const reason = mainReason(v, t)
  if (v.level === 'MEDIUM') return t.reasonMedium.replace('{reason}', () => reason)
  return v.type === 'DIGITAL_ARREST'
    ? t.arrestBody
    : t.reasonHigh.replace('{pattern}', () => t.patterns[v.type]).replace('{reason}', () => reason)
}
export function reportFields(s: Session, t: Copy, lang: string) {
  return detailValues(s, t, lang).flatMap((value, i) =>
    s.reportNote && !s.details[i] ? [] : [{ label: t.fields[i], value }],
  )
}
export function reportText(s: Session, t: Copy, lang: string): string {
  return [
    ...(s.sample ? [t.sample] : []),
    t.readout,
    ...(s.reportNote ? [t.noteLabel + ': ' + s.reportNote] : []),
    ...reportFields(s, t, lang).map(({ label, value }) => label + ': ' + value),
  ].join('\n')
}
export function lineFor(s: Session, t: Copy, lang: string): string {
  if (s.callCard) return t.helplineText
  if (s.stage === 'ERROR') return s.fault ? t.faults[s.fault] : t.faults.other
  if (s.pending !== null) return t.confirmDetail.replace('{detail}', s.pending)
  switch (s.stage) {
    case 'GREET':
    case 'LISTEN':
      return s.mode === 'before' ? t.beforePrompt : t.greeting
    case 'ASK':
      return t[s.verdict!.unanswered[0]]
    case 'VERDICT':
      return verdictLine(s, t)
    case 'FAMILY_OFFER':
      return t.offer
    case 'FAMILY_PICK': {
      const choices = s.members.map((m, i) => i + 1 + ' ' + m.name).join(', ')
      return (
        (s.directoryChanged ? t.changedDirectory + ' ' : '') +
        t.pickMember.replace('{choices}', () => choices)
      )
    }
    case 'FAMILY_CONFIRM':
      return (
        (s.directoryChanged ? t.changedDirectory + ' ' : '') +
        t.confirm
          .replace('{name}', () => s.recipient!.name)
          .replace('{last4}', () => s.recipient!.number.slice(-4).split('').join(' '))
      )
    case 'MONEY_SENT':
      return t.lossPrompt
    case 'GOLDEN_HOUR':
      return t.prompts[s.details.length]
    case 'DONE':
      if (s.mode === 'loss') return reportText(s, t, lang)
      return s.outcome === 'draft' ? t.draft : s.outcome === 'noContact' ? t.noContact : t.done
    default:
      return ''
  }
}
export function familyMessage(s: Session, t: Copy, time: Date, lang: string): string {
  const v = s.verdict!
  // A short paraphrase avoids copying free-form identifiers, cards or codes to storage.
  return [
    s.sample ? t.sample + ' · ' + t.familySummary : t.familySummary,
    t.levels[v.level] + ' · ' + t.patterns[v.type],
    t.reported + ' — ' + mainReason(v, t),
    t.when + ' — ' + time.toLocaleString(lang),
    t.checkIn,
  ].join('\n')
}
