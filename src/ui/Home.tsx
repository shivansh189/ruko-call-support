import {
  ArrowDownLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleDollarSign,
  CirclePlay,
  HandCoins,
  Keyboard,
  Headphones,
  Landmark,
  MessageCircle,
  Mic,
  PackageCheck,
  Phone,
  ReceiptText,
  Shield,
  Users,
  WalletCards,
} from 'lucide-react'
import { useState } from 'react'
import type { Copy } from '../i18n/hi'
import type { Mode } from '../flow/machine'
export function PhoneArt() {
  return (
    <div className="phone-art" aria-hidden="true">
      <div className="orbit orbit-a" />
      <div className="orbit orbit-b" />
      <div className="orbit orbit-c" />
      <div className="phone-shape">
        <div className="earpiece" />
        <div className="phone-screen">
          <span className="incoming">
            <ArrowDownLeft size={22} />
          </span>
          <Phone className="phone-glyph" size={56} strokeWidth={2.4} />
          <span className="screen-line" />
          <span className="screen-line short" />
        </div>
        <div className="keypad">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
      <div className="art-shield">
        <Shield size={48} />
        <Check className="art-check" size={23} />
      </div>
    </div>
  )
}
export function Home({
  t,
  start,
  sample,
  family,
}: {
  t: Copy
  start: (mode: Mode, dictation?: boolean) => void
  sample: (story: string) => void
  family: () => void
}) {
  const [open, setOpen] = useState(false)
  const icons = [Shield, Landmark, Users, ReceiptText, MessageCircle, WalletCards]
  return (
    <main className="home-main">
      <section className="hero">
        <div className="hero-copy">
          <h1>
            {t.heroA}
            <br />
            <em>{t.heroB}</em>
          </h1>
          <p>{t.intro}</p>
          <button className="speak-button" onClick={() => start('call')}>
            <Mic />
            {t.speak}
            <ArrowRight className="tail" />
          </button>
          <button className="hero-dictation" onClick={() => start('call', true)}>
            <Keyboard />
            {t.startDictation}
          </button>
        </div>
        <PhoneArt />
      </section>
      <section className="more">
        <h2>{t.more}</h2>
        <div className="mode-grid">
          <button className="mode-card" onClick={() => start('loss')}>
            <span className="tile-icon peach">
              <HandCoins />
            </span>
            <span>
              <strong>{t.loss}</strong>
              <small>{t.lossSub}</small>
            </span>
            <ChevronRight className="tail" />
          </button>
          <button className="mode-card" onClick={() => start('before')}>
            <span className="tile-icon mint">
              <CircleDollarSign />
            </span>
            <span>
              <strong>{t.before}</strong>
              <small>{t.beforeSub}</small>
            </span>
            <ChevronRight className="tail" />
          </button>
        </div>
      </section>
      <section className="sample-box">
        <button
          className="sample-toggle"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="samples"
        >
          <Headphones />
          <span>
            <strong>{t.samples}</strong>
            <small>{t.samplesSub}</small>
          </span>
          <ChevronRight className={open ? 'tail down' : 'tail'} />
        </button>
        {open && (
          <div id="samples" className="samples">
            {t.sampleNames.map((name, i) => {
              const Icon = icons[i] ?? PackageCheck
              return (
                <button key={i} onClick={() => sample(t.sampleTexts[i])}>
                  <Icon />
                  <span>{name}</span>
                  <CirclePlay className="tail" />
                </button>
              )
            })}
          </div>
        )}
      </section>
      <button className="home-family text-action" onClick={family}>
        <Users />
        {t.manageFamily}
        <ChevronRight />
      </button>
    </main>
  )
}
