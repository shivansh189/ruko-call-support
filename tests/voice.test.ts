import { expect, it, vi, afterEach } from 'vitest'
import { listen, type RecognitionCallbacks } from '../src/voice/recognition'
import { browserSpeech } from '../src/voice/speech'
import { numberForWhatsApp, whatsappLink } from '../src/family/storage'
afterEach(() => vi.unstubAllGlobals())
function fixture(manual = false) {
  vi.stubGlobal('navigator', { onLine: true })
  class Fake {
    constructor() {
      instance = this
    }
    start() {}
    abort() {}
    lang = ''
    continuous = true
    interimResults = false
    onend: (() => void) | null = null
    onstart: (() => void) | null = null
    onerror: ((e: { error: string }) => void) | null = null
    onresult: ((e: any) => void) | null = null
  }
  let instance!: Fake
  const cb: RecognitionCallbacks = {
    ready: vi.fn(),
    interim: vi.fn(),
    answer: vi.fn(),
    silence: vi.fn(),
    fault: vi.fn(),
    tap: vi.fn(),
  }
  const cancel = listen(Fake, 'hi-IN', cb, manual)
  return { rec: instance, cb, cancel }
}
it('delivers final recognition once, with interim updates', () => {
  const { cb, rec } = fixture()
  expect([rec.lang, rec.continuous, rec.interimResults]).toEqual(['hi-IN', false, true])
  expect(cb.ready).not.toHaveBeenCalled()
  rec.onstart?.()
  expect(cb.ready).toHaveBeenCalledOnce()
  rec.onresult?.({ results: [{ 0: { transcript: 'hello' }, isFinal: false }] })
  rec.onresult?.({ results: [{ 0: { transcript: 'hello', confidence: 0.8 }, isFinal: true }] })
  rec.onend?.()
  expect(cb.interim).toHaveBeenCalledWith('hello')
  expect(cb.answer).toHaveBeenCalledWith('hello', 0.8)
  expect(cb.silence).not.toHaveBeenCalled()
})
it.each([
  ['no-speech', 'silence'],
  ['audio-capture', 'microphone'],
  ['not-allowed', 'blocked'],
  ['language-not-supported', 'unsupportedLang'],
  ['network', 'offline'],
])('maps %s', (error, expected) => {
  const { rec, cb } = fixture(true)
  rec.onerror?.({ error })
  rec.onend?.()
  if (expected === 'silence') expect(cb.silence).toHaveBeenCalledTimes(1)
  else expect(cb.fault).toHaveBeenCalledWith(expected)
})
it('allows a gesture retry after autoplay restrictions; cancels stale callbacks', () => {
  const { rec, cb, cancel } = fixture()
  rec.onerror?.({ error: 'not-allowed' })
  expect(cb.tap).toHaveBeenCalledOnce()
  cancel()
  expect(rec.onend).toBeNull()
})
it('releases turn only when speech ends and silences stale callbacks', () => {
  const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [{ lang: 'hi-IN' }] }
  class Utterance {
    constructor(public text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal('window', {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: Utterance,
    setTimeout,
  })
  const done = vi.fn()
  const cancel = browserSpeech.say('नमस्ते', 'hi-IN', 0.9, done, vi.fn())
  expect(done).not.toHaveBeenCalled()
  const u = synth.speak.mock.calls[0][0]
  expect(u.voice.lang).toBe('hi-IN')
  u.onend()
  expect(done).toHaveBeenCalledOnce()
  cancel()
  expect(u.onend).toBeNull()
  expect(synth.cancel).not.toHaveBeenCalled()
})
it('validates guardian destination and encodes the draft', () => {
  expect(numberForWhatsApp('12345')).toBeNull()
  expect(numberForWhatsApp('+91 98765 43210')).toBe('919876543210')
  expect(whatsappLink({ name: 'A', number: '+919876543210', relation: 'son' }, 'A & B')).toBe(
    'https://wa.me/919876543210?text=A%20%26%20B',
  )
})
