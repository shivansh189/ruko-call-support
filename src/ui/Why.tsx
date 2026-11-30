import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { Copy } from '../i18n/hi'
import type { Session } from '../flow/machine'
export function Dialog({
  title,
  close,
  closeLabel,
  children,
}: {
  title: string
  close: () => void
  closeLabel: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="dialog-top">
        <h2 id="dialog-title">{title}</h2>
        <button aria-label={closeLabel} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Why({ s, t, close }: { s: Session; t: Copy; close: () => void }) {
  const v = s.verdict!
  return (
    <Dialog title={t.why} close={close} closeLabel={t.hide}>
      <p>
        <strong>
          {t.score} {v.score}/100
        </strong>{' '}
        · {t.levels[v.level]}
      </p>
      <ul className="reasons">
        {v.matches.map((m) => (
          <li key={m.id}>
            <strong>{t.reasons[m.id]}</strong>
            <span>
              {m.question ? t[m.question] : t.cue} “{m.cue}” · {m.weight > 0 ? '+' : ''}
              {m.weight}
            </span>
          </li>
        ))}
      </ul>
      {!v.matches.length && <p>{t.noCues}</p>}
      {v.override.length > 0 && (
        <p>
          {t.override} · {v.override.map((id) => t.reasons[id]).join(' + ')}
        </p>
      )}
      {v.amountRaised && <p>{t.raised}</p>}
      <p>
        {t.asked} · {s.answered.length}/3
      </p>
      <p>
        {t.unanswered} · {v.unanswered.map((q) => t[q]).join(' ') || t.none}
      </p>
    </Dialog>
  )
}
