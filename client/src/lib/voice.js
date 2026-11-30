// Web Speech API wrappers with graceful fallback. Never auto-plays.
// STT = SpeechRecognition; TTS = SpeechSynthesis.

export const hasSTT =
  typeof window !== 'undefined' &&
  !!(window.SpeechRecognition || window.webkitSpeechRecognition)

export const hasTTS =
  typeof window !== 'undefined' && 'speechSynthesis' in window

/**
 * Start speech-to-text.
 * @param {{
 *   lang?: string,
 *   onResult?: (text: string, isFinal: boolean) => void,
 *   onError?: (err: string) => void,
 *   onEnd?: () => void
 * }} opts
 * @returns {{ stop: () => void } | null}
 */
export function listen({ lang = 'en-IN', onResult, onError, onEnd } = {}) {
  if (!hasSTT) {
    onError?.('not-supported')
    return null
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  const rec = new SR()
  rec.lang = lang
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1

  rec.onresult = (e) => {
    let text = ''
    for (const res of e.results) text += res[0].transcript
    const final = e.results[e.results.length - 1].isFinal
    onResult?.(text.trim(), final)
  }
  rec.onerror = (e) => onError?.(e.error || 'unknown')
  rec.onend = () => onEnd?.()

  try {
    rec.start()
  } catch (err) {
    onError?.(String(err))
    return null
  }
  return { stop: () => rec.stop() }
}

/**
 * Speak text aloud. Cancels any in-flight speech first.
 * @param {string} text
 * @param {{ lang?: string, rate?: number, pitch?: number, volume?: number }} opts
 */
export function speak(
  text,
  { lang = 'en-IN', rate = 1, pitch = 1, volume = 1 } = {},
) {
  if (!hasTTS || !text) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = rate
  u.pitch = pitch
  u.volume = volume
  window.speechSynthesis.speak(u)
}

/** Stop any current speech. */
export function stopSpeaking() {
  if (hasTTS) window.speechSynthesis.cancel()
}

/** True while TTS is speaking. */
export function isSpeaking() {
  return hasTTS && window.speechSynthesis.speaking
}
