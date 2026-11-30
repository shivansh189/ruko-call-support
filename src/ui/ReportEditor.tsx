import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ClipboardCopy, List, Pencil } from 'lucide-react'
import type { Copy } from '../i18n/hi'
import type { Session } from '../flow/machine'
import { reviewNote } from '../flow/report'
import { reportText } from './lines'

export function ReportEditor({
  s,
  t,
  cancel,
  save,
}: {
  s: Session
  t: Copy
  cancel: () => void
  save: (details: string[], note: string) => void
}) {
  const [review, setReview] = useState(s.resume === 'DONE')
  const [note, setNote] = useState(s.reportNote)
  const [details, setDetails] = useState(() => t.fields.map((_, i) => s.details[i] ?? ''))
  const [conflict, setConflict] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const firstDetail = useRef<HTMLInputElement>(null)
  const headingsInNote = note
    .split('\n')
    .map((line) => line.split(/[:：]/u, 1)[0].trim().toLowerCase())
  const missingHeadings = t.fields.filter((label) => !headingsInNote.includes(label.toLowerCase()))
  useEffect(() => {
    if (review) firstDetail.current?.focus()
    else field.current?.focus()
  }, [review])

  function insertHeadings() {
    const prefix = note.trimEnd() ? note.trimEnd() + '\n' : ''
    setNote(prefix + missingHeadings.map((label) => label + ': ').join('\n'))
    requestAnimationFrame(() => {
      const position = prefix.length + missingHeadings[0].length + 2
      field.current?.focus()
      field.current?.setSelectionRange(position, position)
    })
  }
  function submit() {
    if (review) {
      save(details, note)
      return
    }
    const prepared = reviewNote(note, s.details, t.fields)
    setDetails(prepared.details)
    setNote(prepared.note)
    setConflict(prepared.conflict)
    setReview(true)
  }
  return (
    <form
      className="answer-form report-editor"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <p id="report-help">{review ? t.reviewHint : t.notePrompt}</p>
      {conflict && (
        <p className="notice" role="status">
          {t.conflictingFields}
        </p>
      )}
      {review &&
        t.fields.map((label, i) => (
          <label key={i}>
            {label}
            <input
              type="text"
              autoComplete="off"
              ref={i === 0 ? firstDetail : undefined}
              aria-describedby={i === 0 ? 'report-help' : undefined}
              value={details[i]}
              onChange={(e) =>
                setDetails(details.map((old, index) => (index === i ? e.target.value : old)))
              }
            />
          </label>
        ))}
      <label>
        {t.noteLabel}
        <textarea
          ref={field}
          rows={review ? 3 : 6}
          value={note}
          autoComplete="off"
          aria-describedby="report-help"
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {!review && (
        <details className="template-help">
          <summary>{t.templateHelp}</summary>
          <p>{t.templateHint}</p>
          <pre>{t.fields.map((label) => label + ':').join('\n')}</pre>
          <CopyActions
            text={t.fields.map((label) => label + ': ').join('\n')}
            copyLabel={t.copyTemplate}
            copiedLabel={t.copiedTemplate}
            manualLabel={t.manualTemplate}
          >
            <button
              type="button"
              className="secondary"
              disabled={!missingHeadings.length}
              onClick={insertHeadings}
            >
              <List />
              {t.insertHeadings}
            </button>
          </CopyActions>
        </details>
      )}
      <div className="choices">
        <button className="primary">
          {review ? <Check /> : <ArrowRight />}
          {review ? t.finishStatement : t.reviewStatement}
        </button>
        <button type="button" className="secondary" onClick={cancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

export function ReportActions({
  s,
  t,
  lang,
  edit,
}: {
  s: Session
  t: Copy
  lang: string
  edit: () => void
}) {
  return (
    <CopyActions
      text={reportText(s, t, lang)}
      copyLabel={t.copyStatement}
      copiedLabel={t.copiedStatement}
      manualLabel={t.manualCopy}
    >
      <button className="secondary" onClick={edit}>
        <Pencil />
        {t.editStatement}
      </button>
    </CopyActions>
  )
}

function CopyActions({
  text,
  copyLabel,
  copiedLabel,
  manualLabel,
  children,
}: {
  text: string
  copyLabel: string
  copiedLabel: string
  manualLabel: string
  children: React.ReactNode
}) {
  const [copied, setCopied] = useState<'none' | 'copied' | 'manual'>('none')
  const manual = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (copied === 'manual') {
      manual.current?.focus()
      manual.current?.select()
    }
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('copied')
    } catch {
      setCopied('manual')
    }
  }
  return (
    <div className="report-actions">
      <div className="choices">
        {children}
        <button type="button" className="secondary" onClick={copy}>
          <ClipboardCopy />
          {copyLabel}
        </button>
      </div>
      {copied === 'copied' && <p role="status">{copiedLabel}</p>}
      {copied === 'manual' && (
        <label className="manual-copy">
          {manualLabel}
          <textarea ref={manual} readOnly rows={5} value={text} />
        </label>
      )}
    </div>
  )
}
