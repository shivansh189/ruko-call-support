import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Pencil, Plus, Trash2, UsersRound } from 'lucide-react'
import type { Copy } from '../i18n/hi'
import { readAlerts, type Guardian } from '../family/storage'
import {
  DirectoryError,
  readMembers,
  removeMember,
  saveMember,
  type Member,
} from '../family/directory'
import { Dialog } from './Why'

type Editor = { original: Member | null; value: Guardian }
const blank = (): Guardian => ({ name: '', relation: '', number: '+91' })
export function Family({ t, back, lang }: { t: Copy; back: () => void; lang: string }) {
  const [tab, setTab] = useState<'members' | 'alerts'>('members')
  const [members, setMembers] = useState<Member[]>([]),
    [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<Editor | null>(null),
    [removing, setRemoving] = useState<Member | null>(null)
  const [notice, setNotice] = useState<'saved' | 'removed' | null>(null)
  const [issue, setIssue] = useState<
    'invalid' | 'memberChanged' | 'duplicateNumber' | 'directoryUnavailable' | null
  >(null)
  const [busy, setBusy] = useState(false),
    alive = useRef(true)
  const refresh = useCallback(async () => {
    try {
      const entries = await readMembers()
      if (alive.current) setMembers(entries)
    } catch {
      if (alive.current) setIssue('directoryUnavailable')
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    alive.current = true
    void refresh()
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ruko.family.changes')
    if (channel) channel.onmessage = refresh
    window.addEventListener('focus', refresh)
    return () => {
      alive.current = false
      channel?.close()
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])
  function close() {
    if (!busy) {
      setEditor(null)
      setRemoving(null)
      setIssue(null)
    }
  }
  function edit(original: Member | null) {
    setIssue(null)
    setNotice(null)
    setEditor({ original, value: original ? { ...original } : blank() })
  }
  async function commit() {
    if (busy || (!editor && !removing)) return
    setBusy(true)
    setIssue(null)
    try {
      if (editor) await saveMember(editor.value, editor.original)
      else if (removing) await removeMember(removing)
      await refresh()
      if (alive.current) {
        setEditor(null)
        setRemoving(null)
        setNotice(editor ? 'saved' : 'removed')
      }
    } catch (error) {
      if (alive.current)
        setIssue(error instanceof DirectoryError ? error.issue : 'directoryUnavailable')
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  const alerts = (() => {
    try {
      return readAlerts(localStorage)
    } catch {
      return []
    }
  })()
  const problem = issue && (
    <p className="notice" role="alert">
      {t[issue]}
    </p>
  )
  return (
    <main className="family-page">
      <button className="back-link" onClick={back}>
        <ArrowLeft />
        {t.back}
      </button>
      <div className="surface family-directory">
        <span className="tile-icon mint">
          <UsersRound />
        </span>
        <h1>{t.contactTitle}</h1>
        <p>{t.contactIntro}</p>
        <div className="tabs">
          <button aria-pressed={tab === 'members'} onClick={() => setTab('members')}>
            {t.contactTab}
          </button>
          <button aria-pressed={tab === 'alerts'} onClick={() => setTab('alerts')}>
            {t.alertsTab}
          </button>
        </div>
        {tab === 'members' ? (
          <>
            <div className="directory-heading">
              <h2>
                {t.savedMembers} <span>({members.length})</span>
              </h2>
              <button className="primary" disabled={loading} onClick={() => edit(null)}>
                <Plus />
                {t.addMember}
              </button>
            </div>
            {loading ? (
              <p role="status">{t.loadingMembers}</p>
            ) : members.length === 0 && !issue ? (
              <p>{t.emptyMembers}</p>
            ) : null}
            <ul className="member-list">
              {members.map((m) => (
                <li key={m.id}>
                  <div className="member-identity">
                    <span className="person-initial" aria-hidden="true">
                      {Array.from(m.name)[0]}
                    </span>
                    <div>
                      <strong>{m.name}</strong>
                      <div>{m.relation}</div>
                      <bdi dir="ltr">{m.number}</bdi>
                    </div>
                  </div>
                  <div className="member-actions">
                    <button onClick={() => edit(m)} aria-label={t.editMember + ' ' + m.name}>
                      <Pencil size={19} />
                      {t.editMember}
                    </button>
                    <button
                      aria-label={t.removeMember + ' ' + m.name}
                      onClick={() => {
                        setNotice(null)
                        setIssue(null)
                        setRemoving(m)
                      }}
                    >
                      <Trash2 size={19} />
                      {t.removeMember}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {notice && <p role="status">{t[notice]}</p>}
            {!editor && !removing && problem}
          </>
        ) : (
          <>
            <p>{t.alertsNote}</p>
            {alerts.length ? (
              <ul className="alert-log">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <strong>
                      {a.recipient
                        ? t.toMember.replace('{name}', () => a.recipient!)
                        : t.familyDraftLabel}
                    </strong>
                    <div>{new Date(a.time).toLocaleString(lang)}</div>
                    <p>{a.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t.empty}</p>
            )}
          </>
        )}
      </div>
      {editor && (
        <Dialog
          title={editor.original ? t.editMemberTitle : t.addMember}
          close={close}
          closeLabel={t.hide}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void commit()
            }}
          >
            {(['name', 'relation', 'number'] as const).map((k) => (
              <label key={k}>
                {k === 'relation' ? t.relationship : t[k]}
                <input
                  required
                  type={k === 'number' ? 'tel' : 'text'}
                  autoComplete={k === 'number' ? 'tel' : 'off'}
                  maxLength={k === 'number' ? 22 : 60}
                  value={editor.value[k]}
                  onChange={(e) => {
                    setIssue(null)
                    setEditor({ ...editor, value: { ...editor.value, [k]: e.target.value } })
                  }}
                />
              </label>
            ))}
            {problem}
            <div className="choices">
              <button className="primary" disabled={busy}>
                <Check />
                {t.save}
              </button>
              <button className="secondary" type="button" onClick={close} disabled={busy}>
                {t.cancel}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {removing && (
        <Dialog title={t.removeMember} close={close} closeLabel={t.hide}>
          <p>{t.removeQuestion.replace('{name}', () => removing.name)}</p>
          <p>
            <bdi>{removing.number}</bdi>
          </p>
          {problem}
          <div className="choices">
            <button className="secondary" disabled={busy} onClick={close}>
              {t.cancel}
            </button>
            <button className="primary" disabled={busy} onClick={() => void commit()}>
              {t.removeMember}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
