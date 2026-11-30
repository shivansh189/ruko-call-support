import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  ChevronDown,
  CircleHelp,
  Globe2,
  Hand,
  Headphones,
  Keyboard,
  LockKeyhole,
  Mic,
  Pause,
  PencilLine,
  Phone,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  Volume2,
  WifiOff,
} from 'lucide-react'
import { en } from '../i18n/en'
import { hi } from '../i18n/hi'
import {
  fresh,
  step,
  hasAnswerButtons,
  expectsAnswer,
  type Event,
  type Mode,
} from '../flow/machine'
import { logDraft, whatsappLink } from '../family/storage'
import { readMembers } from '../family/directory'
import { reportFields, familyMessage, lineFor, verdictLine } from './lines'
import { useVoice } from '../voice/useVoice'
import { Home } from './Home'
import { Family } from './Family'
import { Why, Dialog } from './Why'
import { ReportEditor, ReportActions } from './ReportEditor'

export default function App() {
  const [lang, setLang] = useState<'hi-IN' | 'en-IN'>('hi-IN'),
    t = lang === 'hi-IN' ? hi : en
  const [s, setSession] = useState(fresh),
    current = useRef(s)
  const [family, setFamily] = useState(location.pathname.replace(/\/$/, '') === '/family')
  const [online, setOnline] = useState(navigator.onLine),
    [why, setWhy] = useState(false),
    [options, setOptions] = useState(false)
  const [typed, setTyped] = useState(''),
    [draft, setDraft] = useState(''),
    [saveFailed, setSaveFailed] = useState(false)
  const draftTime = useRef(new Date())
  const [directoryFailed, setDirectoryFailed] = useState(false)
  const focusRef = useRef<HTMLHeadingElement>(null)
  const answerRef = useRef<HTMLTextAreaElement>(null)
  const line =
    directoryFailed && s.outcome === 'noContact' ? t.directoryUnavailable : lineFor(s, t, lang)
  const inputStage = expectsAnswer(s)
  const isVerdict =
    !!s.verdict && ['VERDICT', 'FAMILY_OFFER', 'FAMILY_PICK', 'FAMILY_CONFIRM'].includes(s.stage)
  const isReport = s.mode === 'loss' && s.stage === 'DONE'
  const rows = isReport ? reportFields(s, t, lang) : []
  async function dispatch(e: Event) {
    const old = current.current
    if (
      (e.type === 'ANSWER' || e.type === 'PICK_MEMBER') &&
      ['FAMILY_OFFER', 'FAMILY_PICK', 'FAMILY_CONFIRM'].includes(old.stage)
    ) {
      let failed = false
      try {
        e = { ...e, members: await readMembers() }
      } catch {
        e = { ...e, members: [] }
        failed = true
      }
      if (current.current !== old) return
      setDirectoryFailed(failed)
    }
    const next = step(old, e)
    if (
      next.stage === 'FAMILY_CONFIRM' &&
      (old.stage !== next.stage || old.recipient !== next.recipient)
    ) {
      draftTime.current = new Date()
    }
    if (old.outcome !== 'draft' && next.outcome === 'draft' && next.recipient) {
      const msg = familyMessage(next, t, draftTime.current, lang),
        url = whatsappLink(next.recipient, msg)
      setDraft(url)
      try {
        logDraft(localStorage, {
          id: crypto.randomUUID(),
          time: draftTime.current.toISOString(),
          text: msg,
          recipient: next.recipient.name,
        })
      } catch {
        setSaveFailed(true)
      }
      try {
        window.open(url, '_blank', 'noopener,noreferrer')
      } catch {
        /* The approved link remains on screen. */
      }
    }
    if (e.type === 'HOME' || e.type === 'RESTART' || e.type === 'START' || e.type === 'SAMPLE') {
      setDraft('')
      setDirectoryFailed(false)
      setSaveFailed(false)
      setWhy(false)
      setOptions(false)
    }
    if (
      [
        'ANSWER',
        'HOME',
        'SAMPLE',
        'RESTART',
        'START_REPORT',
        'SAVE_REPORT',
        'PICK_MEMBER',
      ].includes(e.type)
    )
      setTyped('')
    current.current = next
    setSession(next)
  }
  const voice = useVoice(s, lang, line, t.retry, family || why || options, (event, turn) => {
    // A tap can advance the session just before the old recognizer emits its final result.
    if (current.current === turn) dispatch(event)
  })
  function navigate(toFamily: boolean) {
    dispatch({ type: 'HOME' })
    setFamily(toFamily)
    const path = toFamily ? '/family' : '/'
    if (location.pathname !== path) history.pushState(null, '', path)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const pop = () => {
      dispatch({ type: 'HOME' })
      setFamily(location.pathname.replace(/\/$/, '') === '/family')
    }
    const network = () => setOnline(navigator.onLine)
    window.addEventListener('popstate', pop)
    window.addEventListener('online', network)
    window.addEventListener('offline', network)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('online', network)
      window.removeEventListener('offline', network)
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  useEffect(() => {
    if (s.stage === 'REPORT_EDIT') return
    if (s.dictation && answerRef.current) {
      answerRef.current.focus()
      return
    }
    focusRef.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [s.stage, s.dictation, s.details.length, s.answered.length, family])
  const say = (text: string) => dispatch({ type: 'ANSWER', text })
  const answerButton = (text: string, cls = 'secondary') => (
    <button key={text} className={cls} onClick={() => say(text)}>
      {text}
    </button>
  )
  const callLink = (className: string) => (
    <a className={className} href="tel:1930" aria-label={t.hotline}>
      <Phone size={21} />
      <span>{t.hotline}</span>
    </a>
  )
  const level = s.verdict?.level
  const badge = level && (
    <span className={'risk ' + level}>
      <ShieldAlert size={20} />
      {t.levels[level]}
    </span>
  )
  const heading =
    s.stage === 'ERROR'
      ? t.retryMic
      : isReport
        ? t.report
        : isVerdict
          ? t.result
          : s.mode === 'loss'
            ? t.lossSection
            : s.stage === 'DONE'
              ? t.finish
              : s.mode === 'before'
                ? t.before
                : t.brandDesc
  const choice = s.pending !== null || s.stage === 'ASK' || s.stage === 'FAMILY_OFFER'
  const start = (mode: Mode, dictation = false) => dispatch({ type: 'START', mode, dictation })
  return (
    <div className="app-shell">
      <header>
        <div className="header-inner">
          <button className="brand" aria-label={t.home} onClick={() => navigate(false)}>
            <span className="brand-icon">
              <Hand size={29} strokeWidth={2.2} />
            </span>
            <span>{t.brand}</span>
          </button>
          <nav>
            <button className="family-link" onClick={() => navigate(true)} aria-label={t.family}>
              <Users />
              <span>{t.family}</span>
            </button>
            <button
              className="language"
              lang={lang === 'hi-IN' ? 'en' : 'hi'}
              aria-label={t.changeLang}
              onClick={() => setLang(lang === 'hi-IN' ? 'en-IN' : 'hi-IN')}
            >
              <Globe2 size={20} />
              {t.lang}
            </button>
            {callLink('header-call')}
          </nav>
        </div>
      </header>
      {!online && (
        <div className="offline" role="status">
          <WifiOff />
          {t.offline}
        </div>
      )}
      {family ? (
        <Family t={t} lang={lang} back={() => navigate(false)} />
      ) : s.stage === 'HOME' ? (
        <Home
          t={t}
          start={start}
          sample={(text) => dispatch({ type: 'SAMPLE', text })}
          family={() => navigate(true)}
        />
      ) : (
        <main className="flow-page">
          <div className="flow-top">
            <button className="back-link" onClick={() => navigate(false)}>
              <ArrowLeft />
              {t.home}
            </button>
            {s.sample && (
              <span className="sample-label">
                <Headphones size={19} />
                {t.sample}
              </span>
            )}
            {!s.dictation && s.stage !== 'REPORT_EDIT' && (
              <button
                className="icon-button"
                aria-label={t.controls}
                onClick={() => setOptions(true)}
              >
                <AudioLines />
              </button>
            )}
          </div>
          <section className="surface conversation">
            <div className="flow-label">
              <span className="tile-icon mint">
                {s.mode === 'loss' ? <Phone /> : isVerdict ? <ShieldCheck /> : <Mic />}
              </span>
              <h1 ref={focusRef} tabIndex={-1}>
                {heading}
              </h1>
            </div>
            {s.stage === 'REPORT_EDIT' ? (
              <ReportEditor
                s={s}
                t={t}
                cancel={() => dispatch({ type: 'CANCEL_REPORT' })}
                save={(details, note) => dispatch({ type: 'SAVE_REPORT', details, note })}
              />
            ) : s.stage === 'TRIAGE' ? (
              <p>{t.triaging}</p>
            ) : (
              <>
                {isReport ? (
                  <>
                    <p className="report-lead">{t.readout}</p>
                    {s.reportNote && (
                      <div className="report-note">
                        <h2>{t.noteLabel}</h2>
                        <p>{s.reportNote}</p>
                      </div>
                    )}
                    {rows.length > 0 && (
                      <dl className="report">
                        {rows.map(({ label, value }) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <p className="explain">{t.unfiled}</p>
                    {callLink('primary')}
                    <a
                      className="text-action"
                      href="https://cybercrime.gov.in/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t.portal}
                      <ArrowRight />
                    </a>
                    <ReportActions
                      key={lang}
                      s={s}
                      t={t}
                      lang={lang}
                      edit={() => dispatch({ type: 'EDIT_REPORT' })}
                    />
                  </>
                ) : (
                  <>
                    {isVerdict && (
                      <div className="result-bar">
                        {badge}
                        <button className="why" onClick={() => setWhy(true)}>
                          <CircleHelp size={19} />
                          {t.why}
                        </button>
                      </div>
                    )}
                    {isVerdict && s.stage === 'FAMILY_OFFER' && !s.pending && (
                      <p className="verdict-summary">{verdictLine(s, t)}</p>
                    )}
                    {s.stage === 'GOLDEN_HOUR' && (
                      <div className="step-track">
                        <span>
                          {t.question} {s.details.length + 1}/5
                        </span>
                        <progress value={s.details.length + 1} max="5" />
                      </div>
                    )}
                    {s.stage === 'ASK' && (
                      <span className="step-count">
                        {t.question} {s.answered.length + 1}/3
                      </span>
                    )}
                    <p className="question-line" id="current-question">
                      {line}
                    </p>
                    {s.stage === 'FAMILY_CONFIRM' && (
                      <>
                        <p className="recipient-address">
                          <Users size={20} />
                          {s.recipient?.name} · <bdi dir="ltr">{s.recipient?.number}</bdi>
                        </p>
                        <details>
                          <summary>{t.familyDraftLabel}</summary>
                          <p className="draft-preview">
                            {familyMessage(s, t, draftTime.current, lang)}
                          </p>
                        </details>
                        <p className="explain">{t.familyHint}</p>
                      </>
                    )}
                    {s.retries > 0 && inputStage && <p className="notice">{t.retry}</p>}
                    {voice.interim && (
                      <p className="interim" aria-live="polite">
                        {voice.interim}
                      </p>
                    )}
                    {inputStage && !s.paused && (
                      <>
                        {s.stage === 'FAMILY_PICK' && !s.pending && (
                          <div className="recipient-list">
                            {s.members.map((m, i) => (
                              <button
                                className="secondary"
                                key={m.id}
                                onClick={() => void dispatch({ type: 'PICK_MEMBER', id: m.id })}
                              >
                                <span>{i + 1}.</span>
                                <strong>{m.name}</strong>
                                <span>
                                  {m.relation} · {m.number.slice(-4)}
                                </span>
                              </button>
                            ))}
                            <button className="text-action" onClick={() => say(t.no)}>
                              {t.cancel}
                            </button>
                          </div>
                        )}
                        {choice && (
                          <div className="choices">
                            {answerButton(t.yes, 'primary')}
                            {answerButton(t.no)}
                            {s.stage === 'ASK' && !s.pending && answerButton(t.unknown)}
                          </div>
                        )}
                        {s.stage === 'FAMILY_CONFIRM' && !s.pending && (
                          <div className="choices">
                            {answerButton(t.send, 'primary')}
                            {answerButton(t.no)}
                          </div>
                        )}
                        {s.stage === 'GOLDEN_HOUR' && !s.pending && (
                          <div className="choices">
                            {s.sample &&
                              t.sampleAnswers[s.details.length] !== t.unknown &&
                              answerButton(t.sampleAnswers[s.details.length], 'primary')}
                            {answerButton(t.unknown)}
                          </div>
                        )}
                        {s.dictation || s.keyboard || (s.sample && s.stage === 'LISTEN') ? (
                          <form
                            className="answer-form"
                            onSubmit={(e) => {
                              e.preventDefault()
                              if (typed.trim()) say(typed.trim())
                            }}
                          >
                            <label>
                              {s.dictation ? t.keyboardLabel : t.textMode}
                              <textarea
                                ref={answerRef}
                                aria-describedby={
                                  s.dictation
                                    ? 'current-question dictation-hint'
                                    : 'current-question'
                                }
                                autoComplete="off"
                                value={typed}
                                rows={2}
                                maxLength={1600}
                                placeholder={t.keyboardPlaceholder}
                                onChange={(e) => setTyped(e.target.value)}
                              />
                            </label>
                            {s.dictation && (
                              <p className="input-hint" id="dictation-hint">
                                {t.dictationHint}
                              </p>
                            )}
                            <button className="primary" disabled={!typed.trim()}>
                              {t.submit}
                              <ArrowRight />
                            </button>
                          </form>
                        ) : null}
                        {voice.choiceFault && (
                          <p className="notice" role="status">
                            {t.faults[voice.choiceFault]}
                          </p>
                        )}
                        <div className="response-tools">
                          {s.dictation ? (
                            <button
                              className="text-action"
                              onClick={() => dispatch({ type: 'USE_VOICE' })}
                            >
                              <Mic />
                              {t.useVoice}
                            </button>
                          ) : (
                            <>
                              {voice.status === 'listening' ? (
                                <span className="listening" role="status">
                                  <AudioLines />
                                  {choice
                                    ? t.listenChoice
                                    : s.stage === 'FAMILY_CONFIRM'
                                      ? t.listenSend
                                      : s.stage === 'FAMILY_PICK'
                                        ? t.listenMember
                                        : t.listen}
                                </span>
                              ) : (
                                <>
                                  {voice.status === 'starting' && (
                                    <span role="status">{t.micStarting}</span>
                                  )}
                                  {(s.keyboard ||
                                    hasAnswerButtons(s) ||
                                    voice.status === 'tap' ||
                                    voice.status === 'starting') && (
                                    <button
                                      className={voice.status === 'tap' ? 'primary' : 'text-action'}
                                      onClick={voice.startMic}
                                    >
                                      <Mic />
                                      {t.manual}
                                    </button>
                                  )}
                                </>
                              )}
                              {!s.keyboard && !s.sample && (
                                <button
                                  className="text-action"
                                  onClick={() => dispatch({ type: 'KEYBOARD' })}
                                >
                                  <Keyboard />
                                  {t.useText}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    )}
                    {s.paused && (
                      <button className="primary" onClick={() => dispatch({ type: 'RESUME' })}>
                        <Play />
                        {t.continue}
                      </button>
                    )}
                    {s.stage === 'ERROR' && (
                      <div className="choices">
                        <button className="primary" onClick={() => dispatch({ type: 'KEYBOARD' })}>
                          <Keyboard />
                          {t.useText}
                        </button>
                        <button className="secondary" onClick={() => dispatch({ type: 'RESUME' })}>
                          {t.retryMic}
                        </button>
                      </div>
                    )}
                    {((s.mode === 'loss' &&
                      ['GOLDEN_HOUR', 'MONEY_SENT', 'ERROR'].includes(s.stage)) ||
                      (s.dictation && s.stage === 'LISTEN')) && (
                      <button
                        className="text-action"
                        onClick={() =>
                          s.stage === 'LISTEN'
                            ? dispatch({ type: 'START_REPORT', text: typed })
                            : dispatch({ type: 'EDIT_REPORT' })
                        }
                      >
                        <PencilLine />
                        {t.oneStatement}
                      </button>
                    )}
                    {s.stage === 'DONE' && (
                      <>
                        {s.outcome === 'draft' && draft && (
                          <a className="primary" href={draft} target="_blank" rel="noreferrer">
                            {t.openDraft}
                            <ArrowRight />
                          </a>
                        )}
                        {s.outcome === 'noContact' && (
                          <button className="primary" onClick={() => navigate(true)}>
                            {t.setupAction}
                          </button>
                        )}
                        {saveFailed && <p role="status">{t.storageError}</p>}
                        <button className="text-action" onClick={() => navigate(false)}>
                          {t.homeAgain}
                          <ArrowRight />
                        </button>
                      </>
                    )}
                    {voice.silent && !s.sample && <p role="status">{t.noVoice}</p>}
                    {voice.status === 'speaking' && (
                      <div className="voice-status">
                        <Volume2 size={19} />
                        {t.speaking}
                        <button onClick={() => dispatch({ type: 'STOP' })} aria-label={t.stop}>
                          <Pause size={20} />
                        </button>
                        {['GREET', 'MONEY_SENT', 'VERDICT'].includes(s.stage) && (
                          <button onClick={() => dispatch({ type: 'NEXT' })}>{t.continue}</button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </section>
          {isReport && (
            <button
              className="back-link"
              onClick={() => (s.paused ? dispatch({ type: 'REPEAT' }) : voice.toggleReport())}
            >
              {voice.status === 'speaking' ? <Pause /> : <Volume2 />}
              {voice.status === 'speaking' ? t.stop : t.readStatement}
            </button>
          )}
          {isReport && voice.silent && <p role="status">{t.noVoice}</p>}
        </main>
      )}
      <footer>
        <div className="footer-inner">
          <span>
            <Shield size={20} />
            {t.disclaimer}
          </span>
          <details>
            <summary>
              <LockKeyhole size={18} />
              {t.privacy}
              <ChevronDown size={16} />
            </summary>
            <p>{t.browserVoice}</p>
          </details>
        </div>
      </footer>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {voice.announcement}
      </div>
      {why && s.verdict && <Why s={s} t={t} close={() => setWhy(false)} />}
      {options && (
        <Dialog title={t.controls} closeLabel={t.hide} close={() => setOptions(false)}>
          <div className="control-list">
            {(
              [
                ['REPEAT', t.again, Volume2],
                ['SLOW', t.slow, AudioLines],
                ['STOP', t.stop, Pause],
                ['RESTART', t.restart, RotateCcw],
              ] as const
            ).map(([action, label, Icon]) => (
              <button
                key={action}
                onClick={() => {
                  setOptions(false)
                  dispatch({ type: action })
                }}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {s.callCard && (
        <Dialog
          title={t.hotline}
          closeLabel={t.hide}
          close={() => dispatch({ type: 'CLOSE_CALL' })}
        >
          <p>{t.helplineText}</p>
          {callLink('primary')}
        </Dialog>
      )}
    </div>
  )
}
