import { useCallback, useEffect, useRef, useState } from 'react'
import type { Event, Session } from '../flow/machine'
import { browserRecognizer, listen } from './recognition'
import { selectSpeaker } from './speech'
export type VoiceStatus = 'idle' | 'speaking' | 'listening' | 'tap'
export function useVoice(
  s: Session,
  lang: string,
  line: string,
  retryLine: string,
  suspended: boolean,
  dispatch: (e: Event) => void,
) {
  const [status, setStatus] = useState<VoiceStatus>('idle'),
    [interim, setInterim] = useState(''),
    [silent, setSilent] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const handler = useRef(dispatch)
  handler.current = dispatch
  const cleanup = useRef<() => void>(() => {})
  const startMic = useCallback(
    (manual: boolean) => {
      cleanup.current()
      setStatus('listening')
      cleanup.current = listen(
        browserRecognizer(),
        lang,
        {
          interim: setInterim,
          answer: (text, confidence) => handler.current({ type: 'ANSWER', text, confidence }),
          silence: () => handler.current({ type: 'SILENCE' }),
          fault: (fault) => handler.current({ type: 'ERROR', fault }),
          tap: () => setStatus('tap'),
        },
        manual,
      )
    },
    [lang],
  )
  useEffect(() => {
    let alive = true
    cleanup.current()
    cleanup.current = () => {}
    setStatus('idle')
    setInterim('')
    setSilent(false)
    if (suspended || s.paused || s.stage === 'HOME') {
      setAnnouncement('')
      return
    }
    const send = (e: Event) => {
      if (alive) handler.current(e)
    }
    if (s.stage === 'TRIAGE') {
      send({ type: 'NEXT' })
      return
    }
    const automatic = ['GREET', 'VERDICT', 'MONEY_SENT'].includes(s.stage) && !s.callCard
    const input = ['LISTEN', 'ASK', 'FAMILY_OFFER', 'FAMILY_CONFIRM', 'GOLDEN_HOUR'].includes(
      s.stage,
    )
    const spoken = s.retries && input ? retryLine + ' ' + line : line
    setAnnouncement(spoken)
    const after = () => {
      if (!alive) return
      if (automatic) {
        send({ type: 'NEXT' })
        return
      }
      if (input && !s.keyboard && !s.sample && !s.callCard) startMic(false)
      else setStatus('idle')
    }
    // A sample is a silent, tap-through path unless the user requests a spoken replay.
    if (
      (s.sample && !s.revision) ||
      (!s.pending && !s.retries && s.stage === 'LISTEN' && !s.revision && !s.callCard)
    ) {
      after()
    } else if (line) {
      setStatus('speaking')
      // Defer synchronous adapter failures until cancellation ownership is installed.
      cleanup.current = selectSpeaker().say(
        spoken,
        lang,
        s.slow ? 0.75 : 0.9,
        () => queueMicrotask(after),
        () => {
          if (alive) setSilent(true)
        },
      )
    }
    return () => {
      alive = false
      cleanup.current()
      cleanup.current = () => {}
    }
  }, [s, lang, line, retryLine, suspended, startMic])
  return { status, interim, silent, announcement, startMic: () => startMic(true) }
}
