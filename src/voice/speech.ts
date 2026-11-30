export interface Speaker {
  /** Completion is delivered only for the active utterance. The caller owns cancellation. */
  say: (
    line: string,
    lang: string,
    rate: number,
    done: () => void,
    unavailable: () => void,
  ) => () => void
}
export const browserSpeech: Speaker = {
  say(line, lang, rate, done, unavailable) {
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) {
      unavailable()
      done()
      return () => {}
    }
    const utterance = new SpeechSynthesisUtterance(line)
    const voices = synth.getVoices()
    const tag = (s: string) => s.toLowerCase().replace(/_/g, '-')
    const voice =
      voices.find((v) => tag(v.lang) === tag(lang)) ??
      voices.find((v) => tag(v.lang).split('-')[0] === tag(lang).split('-')[0])
    if (voice) utterance.voice = voice
    utterance.lang = lang
    utterance.rate = rate
    let active = true
    const finish = (failed: boolean) => {
      if (active) {
        active = false
        clearTimeout(timer)
        if (failed) unavailable()
        done()
      }
    }
    // Some mobile engines emit neither end nor error. Cancel before handing the mic back.
    const timer = window.setTimeout(
      () => {
        if (active) {
          utterance.onend = null
          utterance.onerror = null
          synth.cancel()
          finish(true)
        }
      },
      Math.max(12000, line.length * 230),
    )
    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)
    try {
      synth.speak(utterance)
    } catch {
      finish(true)
    }
    return () => {
      const stillSpeaking = active
      active = false
      clearTimeout(timer)
      utterance.onend = null
      utterance.onerror = null
      if (stillSpeaking) synth.cancel()
    }
  },
}
export function selectSpeaker(
  adapters: Record<string, Speaker> = {},
  name = import.meta.env.VITE_SPEAKER_ADAPTER,
): Speaker {
  return adapters[name] ?? browserSpeech
}
