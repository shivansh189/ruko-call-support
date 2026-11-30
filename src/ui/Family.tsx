import { useState } from 'react'
import { ArrowLeft, Check, UserRound } from 'lucide-react'
import type { Copy } from '../i18n/hi'
import { readGuardian, readAlerts, saveGuardian, numberForWhatsApp } from '../family/storage'
export function Family({ t, back, lang }: { t: Copy; back: () => void; lang: string }) {
  const [tab, setTab] = useState<'contact' | 'alerts'>('contact')
  const [g, setG] = useState(() => {
    try {
      return readGuardian(localStorage) ?? { name: '', number: '+91', relation: '' }
    } catch {
      return { name: '', number: '+91', relation: '' }
    }
  })
  const [notice, setNotice] = useState<'saved' | 'invalid' | 'storageError' | null>(null)
  const alerts = (() => {
    try {
      return readAlerts(localStorage)
    } catch {
      return []
    }
  })()
  return (
    <main className="family-page">
      <button className="back-link" onClick={back}>
        <ArrowLeft />
        {t.back}
      </button>
      <div className="surface">
        <div className="tile-icon mint">
          <UserRound />
        </div>
        <h1>{t.contactTitle}</h1>
        <p>{t.contactIntro}</p>
        <div className="tabs">
          <button aria-pressed={tab === 'contact'} onClick={() => setTab('contact')}>
            {t.contactTab}
          </button>
          <button aria-pressed={tab === 'alerts'} onClick={() => setTab('alerts')}>
            {t.alertsTab}
          </button>
        </div>
        {tab === 'contact' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!g.name.trim() || !g.relation.trim() || !numberForWhatsApp(g.number)) {
                setNotice('invalid')
                return
              }
              try {
                saveGuardian(localStorage, g)
                setNotice('saved')
              } catch {
                setNotice('storageError')
              }
            }}
          >
            {(['name', 'number', 'relation'] as const).map((k) => (
              <label key={k}>
                {k === 'relation' ? t.relationship : t[k]}
                <input
                  required
                  autoComplete={k === 'number' ? 'tel' : k === 'name' ? 'name' : 'off'}
                  type={k === 'number' ? 'tel' : 'text'}
                  value={g[k]}
                  maxLength={k === 'number' ? 22 : 60}
                  onChange={(e) => {
                    setG({ ...g, [k]: e.target.value })
                    setNotice(null)
                  }}
                />
              </label>
            ))}
            <p>{t.familyHint}</p>
            <button className="primary">
              <Check />
              {t.save}
            </button>
            {notice && <p role="status">{t[notice]}</p>}
          </form>
        ) : (
          <>
            <p>{t.alertsNote}</p>
            {alerts.length ? (
              <ul className="alert-log">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <strong>{new Date(a.time).toLocaleDateString(lang)}</strong>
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
    </main>
  )
}
