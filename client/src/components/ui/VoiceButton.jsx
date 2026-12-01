import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import { hasSTT, hasTTS, listen, speak, stopSpeaking } from '../../lib/voice.js'
import { useVoicePreference } from '../../hooks/useVoicePreference.js'
import { motion } from 'framer-motion'
import { plainText } from '../../lib/text.js'

/** Mic button: streams partial transcripts into onText */
export function MicButton({ onText, lang = 'en-IN', className = '' }) {
  const { enabled } = useVoicePreference()
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)

  useEffect(() => () => recRef.current?.stop?.(), [])
  if (!enabled || !hasSTT) return null

  const toggle = () => {
    if (listening) {
      recRef.current?.stop?.()
      setListening(false)
      return
    }
    recRef.current = listen({
      lang,
      onResult: (text) => onText?.(text),
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    })
    setListening(true)
  }

  return (
    <motion.button
      type="button"
      onClick={toggle}
      whileTap={{ scale: 0.92 }}
      aria-label={listening ? 'Stop dictation' : 'Dictate with voice'}
      className={`btn-ghost btn-icon relative ${className}`}
    >
      {listening ? (
        <MicOff className="w-5 h-5 text-danger" />
      ) : (
        <Mic className="w-5 h-5 text-teal" />
      )}
      {listening && (
        <motion.span
          className="absolute inset-0 rounded-xl ring-2 ring-danger/40"
          animate={{ opacity: [0.2, 0.7, 0.2] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />
      )}
    </motion.button>
  )
}

/** Speaker button: reads text aloud (or stops) */
export function SpeakButton({ text, lang = 'en-IN', className = '' }) {
  const { enabled } = useVoicePreference()
  const [speaking, setSpeaking] = useState(false)
  const ivRef = useRef(null)

  useEffect(
    () => () => {
      if (ivRef.current) {
        clearInterval(ivRef.current)
        stopSpeaking()
      }
    },
    [],
  )

  if (!enabled || !hasTTS || !text) return null
  const toggle = () => {
    if (speaking) {
      stopSpeaking()
      clearInterval(ivRef.current)
      ivRef.current = null
      setSpeaking(false)
    } else {
      speak(plainText(text), { lang })
      setSpeaking(true)
      clearInterval(ivRef.current)
      ivRef.current = setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          clearInterval(ivRef.current)
          ivRef.current = null
          setSpeaking(false)
        }
      }, 400)
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={speaking ? 'Stop' : 'Listen'}
      className={`btn-ghost btn-icon !w-9 !h-9 ${className}`}
    >
      {speaking ? (
        <VolumeX className="w-4 h-4" />
      ) : (
        <Volume2 className="w-4 h-4" />
      )}
    </button>
  )
}
