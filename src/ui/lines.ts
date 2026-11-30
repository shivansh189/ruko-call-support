import type { Copy } from '../i18n/hi'
import type { Session } from '../flow/machine'
import { reportAmount } from '../engine/amounts'
export function detailValues(s: Session, t: Copy, lang: string): string[] {
  return t.fields.map((_, i) => {
    const value = s.details[i]
    if (!value) return t.unknown
    const amount = i === 0 ? reportAmount(value) : null
    return amount === null ? value : '₹' + amount.toLocaleString(lang)
  })
}
export function verdictLine(s: Session, t: Copy): string {
  const v = s.verdict
  if (!v) return ''
  if (v.level === 'LOW') return t.lowBody
  if (v.level === 'MEDIUM') return t.mediumBody
  return v.type === 'DIGITAL_ARREST'
    ? t.arrestBody
    : t.highBody.replace('{pattern}', t.patterns[v.type])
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
    case 'FAMILY_CONFIRM':
      return t.confirm
    case 'MONEY_SENT':
      return t.lossPrompt
    case 'GOLDEN_HOUR':
      return t.prompts[s.details.length]
    case 'DONE':
      if (s.mode === 'loss')
        return [
          t.readout,
          ...detailValues(s, t, lang).map((value, i) => t.fields[i] + ' ' + value),
        ].join(lang.startsWith('hi') ? '। ' : '. ')
      return s.outcome === 'draft' ? t.draft : s.outcome === 'noContact' ? t.noContact : t.done
    default:
      return ''
  }
}
export function familyMessage(s: Session, t: Copy, time: Date, lang: string): string {
  const v = s.verdict!
  // A short paraphrase avoids copying free-form identifiers, cards or codes to storage.
  const significant = v.matches.filter((m) => m.weight > 0).sort((a, b) => b.weight - a.weight)[0]
  return [
    s.sample ? t.sample + ' · ' + t.familySummary : t.familySummary,
    t.levels[v.level] + ' · ' + t.patterns[v.type],
    t.reported + ' — ' + (significant ? t.reasons[significant.id] : t.noCues),
    t.when + ' — ' + time.toLocaleString(lang),
    t.checkIn,
  ].join('\n')
}
