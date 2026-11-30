import { useEffect, useRef, useState } from 'react'
import {
  expectsAnswer,
  hasAnswerButtons,
  type Event,
  type Fault,
  type Session,
} from '../flow/machine'
import { browserRecognizer, listen } from './recognition'
import { selectSpeaker } from './speech'

export type VoiceStatus = 'idle' | 'speaking' | 'starting' | 'listening' | 'tap'

export function useVoice(
  s: Session,
  lang: string,
  line: string,
  retryLine: string,
  suspended: boolean,
  dispatch: (e: Event, turn: Session) => void,
) {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [interim, setInterim] = useState('')
  const [silent, setSilent] = useState(false)
  const [choiceFault, setChoiceFault] = useState<Fault | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const handler = useRef(dispatch)
  handler.current = dispatch
  const manualStart = useRef<(() => void) | null>(null)
  const reportPlayback = useRef<((stopReading: boolean) => void) | null>(null)
  const sampleMicEnabled = useRef(false)

  useEffect(() => {
    let alive = true
    let attempted = false
    let stop = () => {}
    setStatus('idle')
    setInterim('')
    setSilent(false)
    setChoiceFault(null)
    if (!s.sample) sampleMicEnabled.current = false
    if (suspended || s.paused || s.stage === 'HOME' || s.stage === 'REPORT_EDIT') {
      setAnnouncement('')
      return
    }
    const send = (e: Event) => {
      if (alive) handler.current(e, s)
    }
    if (s.stage === 'TRIAGE') {
      send({ type: 'NEXT' })
      return
    }
    const automatic = ['GREET', 'VERDICT', 'MONEY_SENT'].includes(s.stage) && !s.callCard
    const input = !s.callCard && expectsAnswer(s)
    const spoken = s.retries && input ? retryLine + ' ' + line : line
    setAnnouncement(spoken)

    function startMic(manual: boolean) {
      if (!alive || !input || (attempted && !manual)) return
      attempted = true
      stop()
      setInterim('')
      setChoiceFault(null)
      setStatus('starting')
      stop = listen(
        browserRecognizer(),
        lang,
        {
          ready: () => {
            if (s.sample) sampleMicEnabled.current = true
            setStatus('listening')
          },
          interim: setInterim,
          answer: (text, confidence) => send({ type: 'ANSWER', text, confidence }),
          silence: () => send({ type: 'SILENCE' }),
          tap: () => setStatus('tap'),
          fault: (fault) => {
            if (hasAnswerButtons(s)) {
              setChoiceFault(fault)
              setStatus('tap')
            } else send({ type: 'ERROR', fault })
          },
        },
        manual,
      )
    }

    if (input && !s.dictation) manualStart.current = () => startMic(true)
    async function afterPrompt() {
      if (!alive || attempted) return
      if (automatic) {
        send({ type: 'NEXT' })
        return
      }
      if (!input || s.keyboard || s.dictation) {
        setStatus('idle')
        return
      }
      // A scripted introduction is usable without requesting microphone access.
      // If permission already exists, its choices listen like a live conversation.
      if (s.sample && !sampleMicEnabled.current) {
        let granted = false
        if (navigator.onLine && browserRecognizer()) {
          try {
            const permission = await navigator.permissions.query({
              name: 'microphone' as PermissionName,
            })
            granted = permission.state === 'granted'
          } catch {
            /* Browsers without microphone permission queries use the tap control. */
          }
        }
        if (!alive || attempted) return
        if (!granted) {
          setStatus('tap')
          return
        }
      }
      startMic(false)
    }

    const greetingJustFinished =
      !s.pending && !s.retries && s.stage === 'LISTEN' && !s.revision && !s.callCard
    function speak() {
      stop()
      setSilent(false)
      setStatus('speaking')
      stop = selectSpeaker().say(
        spoken,
        lang,
        s.slow ? 0.75 : 0.9,
        () => queueMicrotask(afterPrompt),
        () => {
          if (alive) setSilent(true)
        },
      )
    }
    if (s.stage === 'DONE' && s.mode === 'loss' && !s.callCard) {
      reportPlayback.current = (stopReading) => {
        if (stopReading) {
          stop()
          setStatus('idle')
        } else speak()
      }
    }
    if (s.dictation) {
      void afterPrompt()
    } else if ((s.sample && !s.revision) || greetingJustFinished) {
      void afterPrompt()
    } else if (line) speak()
    return () => {
      alive = false
      manualStart.current = null
      reportPlayback.current = null
      stop()
    }
  }, [s, lang, line, retryLine, suspended])

  return {
    status,
    interim,
    silent,
    choiceFault,
    announcement,
    startMic: () => manualStart.current?.(),
    toggleReport: () => reportPlayback.current?.(status === 'speaking'),
  }
}
