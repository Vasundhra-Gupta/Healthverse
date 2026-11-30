import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { MicButton } from './ui/VoiceButton.jsx'
import { useVoicePreference } from '../hooks/useVoicePreference.js'

export function CheckinCard({ item, onAnswer, onSkip }) {
  const { enabled: voiceOn } = useVoicePreference()
  const [value, setValue] = useState(
    item?.kind === 'number' ? (item.meta?.min ?? 0) : null,
  )

  useEffect(() => {
    setValue(item?.kind === 'number' ? (item.meta?.min ?? 0) : null)
  }, [item?.id])

  if (!item) return null
  const { kind, prompt, meta = {} } = item

  const handleVoice = (text) => {
    const num = parseFloat((text.match(/-?\d+(\.\d+)?/) || [])[0])
    if (!Number.isNaN(num) && kind === 'number') setValue(num)
    if (kind === 'scale' && num >= meta.min && num <= meta.max) onAnswer(num)
    if (kind === 'choice') {
      const idx = (meta.titles || []).findIndex((t) =>
        text.toLowerCase().includes(t.toLowerCase()),
      )
      if (idx >= 0) onAnswer(meta.options[idx])
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, y: -40, transition: { duration: 0.25 } }}
      className="card p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold leading-snug">{prompt}</h3>
        {voiceOn && <MicButton onText={handleVoice} />}
      </div>

      {kind === 'scale' && (
        <div className="grid grid-cols-5 gap-2">
          {(meta.labels || []).map((lbl, i) => {
            const v = (meta.min ?? 1) + i
            const active = value === v
            return (
              <button
                key={i}
                onClick={() => {
                  setValue(v)
                  onAnswer(v)
                }}
                className={`rounded-2xl py-3 text-center text-xs font-semibold border transition
                  ${
                    active
                      ? 'bg-teal text-white border-teal scale-[1.03]'
                      : 'bg-white dark:bg-white/5 border-black/5 dark:border-white/10 hover:border-teal/40'
                  }`}
              >
                <div className="text-lg">{lbl?.emoji || ''}</div>
                <div className="mt-1">{lbl?.label || lbl}</div>
              </button>
            )
          })}
        </div>
      )}

      {kind === 'number' && (
        <div className="space-y-3">
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() =>
                setValue((v) =>
                  Math.max(meta.min ?? 0, (v ?? 0) - (meta.step || 1)),
                )
              }
              className="btn-soft !w-12 !px-0 text-xl"
              aria-label="decrease"
            >
              −
            </button>
            <div className="text-3xl font-extrabold w-24 text-center">
              {value}
              {meta.unit && (
                <span className="text-sm font-medium text-navy/60 ml-1">
                  {meta.unit}
                </span>
              )}
            </div>
            <button
              onClick={() =>
                setValue((v) =>
                  Math.min(meta.max ?? 99, (v ?? 0) + (meta.step || 1)),
                )
              }
              className="btn-soft !w-12 !px-0 text-xl"
              aria-label="increase"
            >
              +
            </button>
          </div>
          <input
            type="range"
            min={meta.min}
            max={meta.max}
            step={meta.step || 1}
            value={value ?? meta.min}
            onChange={(e) => setValue(Number(e.target.value))}
            className="w-full accent-teal"
          />
        </div>
      )}

      {kind === 'choice' && (
        <div className="flex flex-wrap gap-2">
          {(meta.titles || []).map((title, i) => (
            <button
              key={i}
              onClick={() => onAnswer(meta.options[i])}
              className="rounded-full border border-black/5 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-2 text-sm font-semibold hover:border-teal/50"
            >
              {title}
            </button>
          ))}
        </div>
      )}

      <div className="flex justify-between pt-1">
        <button
          className="text-sm text-navy/50 dark:text-slate-400"
          onClick={onSkip}
        >
          Not now
        </button>
        {kind === 'number' && (
          <button
            className="btn-primary"
            disabled={value == null}
            onClick={() => onAnswer(value)}
          >
            Save
          </button>
        )}
      </div>
    </motion.div>
  )
}
