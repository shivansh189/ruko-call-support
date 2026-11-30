import type { Fault } from '../flow/machine'
export interface RecognitionCallbacks {
  ready: () => void
  interim: (s: string) => void
  answer: (s: string, confidence?: number) => void
  silence: () => void
  fault: (f: Fault) => void
  tap: () => void
}
interface ResultEvent {
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string; confidence?: number } }>
}
interface Recognizer {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart?: (() => void) | null
  onresult: ((e: ResultEvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  abort(): void
}
type Constructor = new () => Recognizer
export function browserRecognizer(): Constructor | undefined {
  const w = window as Window & {
    SpeechRecognition?: Constructor
    webkitSpeechRecognition?: Constructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
export function listen(
  Ctor: Constructor | undefined,
  lang: string,
  cb: RecognitionCallbacks,
  manual = false,
): () => void {
  if (!navigator.onLine) {
    cb.fault('offline')
    return () => {}
  }
  if (!Ctor) {
    cb.fault('unavailable')
    return () => {}
  }
  const rec = new Ctor()
  rec.lang = lang
  rec.continuous = false
  rec.interimResults = true
  let active = true
  const finish = (action: () => void) => {
    if (active) {
      active = false
      action()
    }
  }
  rec.onstart = () => {
    if (active) cb.ready()
  }
  rec.onresult = (event) => {
    const result = event.results[event.results.length - 1]
    if (!active || !result) return
    const { transcript, confidence } = result[0]
    if (result.isFinal) finish(() => cb.answer(transcript, confidence))
    else cb.interim(transcript)
  }
  rec.onend = () => finish(cb.silence)
  rec.onerror = ({ error }) =>
    finish(() => {
      if (error === 'no-speech') cb.silence()
      else if (error === 'aborted' || (error === 'not-allowed' && !manual)) cb.tap()
      else {
        const faults: Record<string, Fault> = {
          'not-allowed': 'blocked',
          'service-not-allowed': 'blocked',
          'audio-capture': 'microphone',
          'language-not-supported': 'unsupportedLang',
          network: 'offline',
        }
        cb.fault(faults[error] ?? 'other')
      }
    })
  try {
    rec.start()
  } catch {
    finish(manual ? () => cb.fault('blocked') : cb.tap)
  }
  return () => {
    active = false
    rec.onstart = null
    rec.onend = null
    rec.onresult = null
    rec.onerror = null
    try {
      rec.abort()
    } catch {
      /* already ended */
    }
  }
}
