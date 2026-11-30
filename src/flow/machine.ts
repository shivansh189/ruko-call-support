import { normalise, hasPhrase } from '../engine/normalise'
import { paymentAmount } from '../engine/amounts'
import { extract, moneyAlreadySent, type Match } from '../engine/signals'
import { scoreMatches, type Verdict } from '../engine/score'
import { weights, type Question, type Signal } from '../engine/config'
import { sameMember, type Member } from '../family/directory'
import { spokenRecipient } from '../family/recipient'

export type Stage =
  | 'HOME'
  | 'GREET'
  | 'LISTEN'
  | 'TRIAGE'
  | 'ASK'
  | 'VERDICT'
  | 'FAMILY_OFFER'
  | 'FAMILY_PICK'
  | 'FAMILY_CONFIRM'
  | 'MONEY_SENT'
  | 'GOLDEN_HOUR'
  | 'REPORT_EDIT'
  | 'DONE'
  | 'ERROR'
export type Fault =
  'blocked' | 'offline' | 'unsupportedLang' | 'unavailable' | 'microphone' | 'other'
export type Mode = 'call' | 'loss' | 'before'
export interface Session {
  stage: Stage
  mode: Mode
  story: string
  evidence: string
  confirmed: Match[]
  answered: Question[]
  verdict: Verdict | null
  details: string[]
  reportNote: string
  reportReviewed: boolean
  dictation: boolean
  retries: number
  keyboard: boolean
  pending: string | null
  fault: Fault | null
  resume: Stage
  paused: boolean
  slow: boolean
  revision: number
  callCard: boolean
  sample: boolean
  outcome: 'finished' | 'draft' | 'noContact'
  members: Member[]
  recipient: Member | null
  directoryChanged: boolean
  amount: number | null
}
export const fresh = (): Session => ({
  stage: 'HOME',
  mode: 'call',
  story: '',
  evidence: '',
  confirmed: [],
  answered: [],
  verdict: null,
  details: [],
  reportNote: '',
  reportReviewed: false,
  dictation: false,
  retries: 0,
  keyboard: false,
  pending: null,
  fault: null,
  resume: 'LISTEN',
  paused: false,
  slow: false,
  revision: 0,
  callCard: false,
  sample: false,
  outcome: 'finished',
  members: [],
  recipient: null,
  directoryChanged: false,
  amount: null,
})
export type Event =
  | { type: 'START'; mode: Mode; dictation?: boolean }
  | { type: 'START_REPORT'; text: string }
  | { type: 'EDIT_REPORT' }
  | { type: 'CANCEL_REPORT' }
  | { type: 'SAVE_REPORT'; details: string[]; note: string }
  | { type: 'USE_VOICE' }
  | { type: 'NEXT' }
  | { type: 'ANSWER'; text: string; confidence?: number; members?: Member[] }
  | { type: 'PICK_MEMBER'; id: string; members?: Member[] }
  | {
      type:
        | 'SILENCE'
        | 'KEYBOARD'
        | 'RESUME'
        | 'HOME'
        | 'CLOSE_CALL'
        | 'REPEAT'
        | 'STOP'
        | 'SLOW'
        | 'RESTART'
        | 'CALL'
    }
  | { type: 'ERROR'; fault: Fault }
  | { type: 'SAMPLE'; text: string }
const questionSignal: Record<Question, Signal> = {
  who: 'AUTHORITY',
  askMoney: 'MONEY_REQUEST',
  secret: 'ISOLATION',
  parcelFee: 'MONEY_REQUEST',
}

export function expectsAnswer(s: Session): boolean {
  return ['LISTEN', 'ASK', 'FAMILY_OFFER', 'FAMILY_PICK', 'FAMILY_CONFIRM', 'GOLDEN_HOUR'].includes(
    s.stage,
  )
}
export function hasAnswerButtons(s: Session): boolean {
  return (
    s.pending !== null ||
    ['ASK', 'FAMILY_OFFER', 'FAMILY_PICK', 'FAMILY_CONFIRM', 'GOLDEN_HOUR'].includes(s.stage)
  )
}

function familyRoute(s: Session, members: Member[], directoryChanged = false): Session {
  const base = {
    ...s,
    members,
    recipient: null,
    pending: null,
    retries: 0,
    keyboard: false,
    directoryChanged,
  }
  if (!members.length) return { ...base, stage: 'DONE', outcome: 'noContact' }
  if (members.length === 1) return { ...base, stage: 'FAMILY_CONFIRM', recipient: members[0] }
  return { ...base, stage: 'FAMILY_PICK' }
}
function chooseMember(s: Session, shown: Member | undefined | null, latest: Member[]): Session {
  if (!shown) return retry(s)
  const chosen = latest.find((m) => sameMember(m, shown))
  return chosen
    ? {
        ...s,
        stage: 'FAMILY_CONFIRM',
        recipient: chosen,
        members: latest,
        directoryChanged: false,
        retries: 0,
        keyboard: false,
      }
    : familyRoute(s, latest, true)
}
function startLoss(s: Session, text: string): Session {
  return {
    ...fresh(),
    mode: 'loss',
    stage: s.dictation ? 'REPORT_EDIT' : 'MONEY_SENT',
    resume: 'GOLDEN_HOUR',
    reportNote: s.dictation ? text : '',
    dictation: s.dictation,
    sample: s.sample,
    slow: s.slow,
  }
}
function answer(s: Session, text: string, members: Member[]): Session {
  const n = normalise(text)
  if (s.stage !== 'GOLDEN_HOUR' && s.stage !== 'MONEY_SENT' && moneyAlreadySent(text))
    return startLoss(s, text)
  if (s.stage === 'LISTEN' && hasPhrase(n, 'before payment') && s.mode !== 'before')
    return { ...s, mode: 'before', stage: 'GREET' }
  switch (s.stage) {
    case 'LISTEN':
      return {
        ...s,
        stage: 'TRIAGE',
        story: text,
        evidence: text,
        amount: s.mode === 'before' ? paymentAmount(text) : null,
      }
    case 'ASK': {
      const q = s.verdict?.unanswered[0]
      if (!q) return { ...s, stage: 'VERDICT' }
      const id = questionSignal[q]
      const confirmed =
        n === 'haan'
          ? [...s.confirmed, { id, cue: text, weight: weights[id], question: q }]
          : s.confirmed
      const words = ['haan', 'nahi', 'pata nahi'].includes(n) ? '' : text
      return {
        ...s,
        stage: 'TRIAGE',
        answered: [...s.answered, q],
        confirmed,
        evidence: [s.evidence, words].filter(Boolean).join('. '),
      }
    }
    case 'FAMILY_OFFER':
      if (['haan', 'haan send it', 'haan tell them'].includes(n)) return familyRoute(s, members)
      return ['nahi', 'pata nahi', 'nahi leave it'].includes(n) ? { ...s, stage: 'DONE' } : retry(s)
    case 'FAMILY_PICK':
      if (n === 'nahi' || n === 'cancel' || n === 'रद्द') return { ...s, stage: 'DONE' }
      return chooseMember(s, spokenRecipient(text, s.members), members)
    case 'FAMILY_CONFIRM':
      if (n === 'haan send it' || n === 'haan send') {
        if (!s.recipient || !members.some((m) => sameMember(m, s.recipient!)))
          return familyRoute(s, members, true)
        return { ...s, stage: 'DONE', outcome: 'draft' }
      }
      if (n === 'haan') return { ...s, retries: 0, revision: s.revision + 1 }
      return n === 'nahi' ? { ...s, stage: 'DONE' } : retry(s)
    case 'GOLDEN_HOUR': {
      const details = [...s.details, n === 'pata nahi' ? '' : text]
      return { ...s, details, stage: details.length === 5 ? 'DONE' : 'GOLDEN_HOUR' }
    }
    default:
      return s
  }
}
function retry(s: Session): Session {
  const retries = s.retries + 1
  return { ...s, retries, keyboard: s.keyboard || retries >= 2, revision: s.revision + 1 }
}
export function step(s: Session, e: Event): Session {
  switch (e.type) {
    case 'HOME':
      return fresh()
    case 'START':
      return {
        ...fresh(),
        mode: e.mode,
        dictation: !!e.dictation,
        stage: e.mode === 'loss' ? 'MONEY_SENT' : e.dictation ? 'LISTEN' : 'GREET',
      }
    case 'USE_VOICE':
      return { ...s, dictation: false, keyboard: false, paused: false, retries: 0 }
    case 'START_REPORT':
      return s.dictation && s.stage === 'LISTEN' ? startLoss(s, e.text.trim()) : s
    case 'EDIT_REPORT':
      if (s.mode !== 'loss' || !['MONEY_SENT', 'GOLDEN_HOUR', 'DONE', 'ERROR'].includes(s.stage))
        return s
      return { ...s, stage: 'REPORT_EDIT', resume: s.stage === 'ERROR' ? s.resume : s.stage }
    case 'CANCEL_REPORT':
      return s.stage === 'REPORT_EDIT' ? { ...s, stage: s.resume } : s
    case 'SAVE_REPORT':
      if (s.stage !== 'REPORT_EDIT' || e.details.length !== 5) return s
      return {
        ...s,
        stage: 'DONE',
        details: e.details.map((value) => value.trim()),
        reportNote: e.note.trim(),
        reportReviewed: true,
        pending: null,
        paused: false,
        retries: 0,
        fault: null,
      }
    case 'SAMPLE':
      return answer({ ...fresh(), stage: 'LISTEN', sample: true }, e.text, [])
    case 'PICK_MEMBER':
      return s.stage === 'FAMILY_PICK' && !s.pending
        ? chooseMember(
            s,
            s.members.find((m) => m.id === e.id),
            e.members ?? [],
          )
        : s
    case 'NEXT':
      if (s.stage === 'GREET') return { ...s, stage: 'LISTEN' }
      if (s.stage === 'MONEY_SENT') return { ...s, stage: 'GOLDEN_HOUR' }
      if (s.stage === 'VERDICT') return { ...s, stage: 'FAMILY_OFFER' }
      if (s.stage === 'TRIAGE') {
        const matches = extract(s.evidence)
        for (const affirmation of s.confirmed) {
          if (!matches.some((m) => m.id === affirmation.id)) matches.push(affirmation)
        }
        const verdict = scoreMatches(matches, s.answered, s.amount)
        return {
          ...s,
          verdict,
          stage: verdict.level === 'HIGH' || !verdict.unanswered.length ? 'VERDICT' : 'ASK',
        }
      }
      return s
    case 'SILENCE':
      return retry(s)
    case 'KEYBOARD':
      return {
        ...s,
        stage: s.stage === 'ERROR' ? s.resume : s.stage,
        keyboard: true,
        paused: false,
        fault: null,
      }
    case 'ERROR':
      return {
        ...s,
        resume: s.stage === 'ERROR' ? s.resume : s.stage,
        stage: 'ERROR',
        fault: e.fault,
      }
    case 'RESUME':
      return {
        ...s,
        stage: s.stage === 'ERROR' ? s.resume : s.stage,
        paused: false,
        keyboard: false,
        retries: 0,
        fault: null,
        revision: s.revision + 1,
      }
    case 'CALL':
      return { ...s, callCard: true }
    case 'CLOSE_CALL':
      return { ...s, callCard: false, revision: s.revision + 1 }
    case 'STOP':
      return { ...s, paused: true }
    case 'REPEAT':
      return { ...s, paused: false, revision: s.revision + 1 }
    case 'SLOW':
      return { ...s, slow: true, paused: false, revision: s.revision + 1 }
    case 'RESTART':
      return {
        ...fresh(),
        stage: s.dictation ? 'LISTEN' : 'GREET',
        dictation: s.dictation,
        slow: s.slow,
      }
    case 'ANSWER': {
      const n = normalise(e.text)
      // Some mobile recognizers return zero for a final one-word choice. Read it
      // back before acting. A second, exact yes/no can confirm that read-back.
      const unscoredChoice =
        e.confidence === 0 &&
        hasAnswerButtons(s) &&
        (['haan', 'nahi', 'pata nahi', 'haan send it'].includes(n) ||
          (s.stage === 'FAMILY_PICK' && !!spokenRecipient(e.text, s.members)))
      if (!n || (!unscoredChoice && e.confidence !== undefined && e.confidence < 0.6))
        return retry(s)
      const commands: Record<string, 'REPEAT' | 'STOP' | 'SLOW' | 'RESTART' | 'CALL'> = {
        repeat: 'REPEAT',
        stop: 'STOP',
        slower: 'SLOW',
        restart: 'RESTART',
        '1930': 'CALL',
      }
      if (Object.hasOwn(commands, n)) return step(s, { type: commands[n] })
      if (
        s.pending !== null &&
        moneyAlreadySent(e.text) &&
        !['MONEY_SENT', 'GOLDEN_HOUR'].includes(s.stage)
      )
        return answer({ ...s, pending: null }, e.text, e.members ?? [])
      if (s.pending !== null) {
        if (n === 'nahi')
          return { ...s, pending: null, retries: 0, keyboard: false, revision: s.revision + 1 }
        if (n !== 'haan') return retry(s)
        return answer(
          { ...s, pending: null, retries: 0, keyboard: false },
          s.pending,
          e.members ?? [],
        )
      }
      if (e.confidence !== undefined && e.confidence <= 0.85)
        return { ...s, pending: e.text, retries: 0, keyboard: false }
      return answer({ ...s, retries: 0, keyboard: false }, e.text, e.members ?? [])
    }
  }
}
