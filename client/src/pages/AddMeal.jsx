import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  ImagePlus,
  Keyboard,
  X,
  Loader2,
  Utensils,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react'
import { useUploadMealPhoto, useAnalyseMealText } from '../hooks/useMeals.js'
import { MicButton } from '../components/ui/VoiceButton.jsx'
import { compressImage, MAX_UPLOAD_BYTES } from '../lib/image.js'
import { friendlyError } from '../api/client.js'
import { useToast } from '../components/ui/ToastProvider.jsx'

const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
]

const SCAN_LINES = [
  'Spotting the foods…',
  'Estimating portions…',
  'Checking against your goals…',
  'Scoring your choices…',
  'Writing a friendly summary…',
]

export default function AddMeal() {
  const nav = useNavigate()
  const toast = useToast()
  const upload = useUploadMealPhoto()
  const analyseText = useAnalyseMealText()

  const [mode, setMode] = useState('photo') // 'photo' | 'text'
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [mealType, setMealType] = useState('')
  const [note, setNote] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [scanLineIdx, setScanLineIdx] = useState(0)
  const [error, setError] = useState(null)

  const cameraRef = useRef(null)
  const galleryRef = useRef(null)

  const pickFile = async (f) => {
    if (!f) return
    if (!f.type.startsWith('image/'))
      return setError('That doesn\u2019t look like a photo.')
    if (f.size > MAX_UPLOAD_BYTES * 2)
      return setError('Photo is a bit large. Try again or pick a smaller one.')
    setError(null)
    const compressed = await compressImage(f)
    if (compressed.size > MAX_UPLOAD_BYTES)
      return setError('Photo is too large after resizing. Try a different one.')
    setFile(compressed)
    setPreviewUrl(URL.createObjectURL(compressed))
    setMode('photo')
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(null)
    setPreviewUrl(null)
    setNote('')
    setMealType('')
  }

  const startScanLines = () => {
    setScanLineIdx(0)
    const iv = setInterval(
      () => setScanLineIdx((i) => (i + 1) % SCAN_LINES.length),
      1600,
    )
    return () => clearInterval(iv)
  }

  const submitPhoto = async () => {
    if (!file) return
    setSubmitting(true)
    setError(null)
    const stop = startScanLines()
    try {
      const fd = new FormData()
      fd.append('image', file)
      if (mealType) fd.append('meal_type', mealType)
      if (note.trim()) fd.append('note', note.trim())
      const res = await upload.mutateAsync(fd)
      const id = res?.id || res?.meal?.id
      if (!id) throw new Error('Missing meal id from server')
      nav(`/meals/${id}`, { replace: true })
    } catch (e) {
      const msg =
        e?.status === 422
          ? "I couldn't find food in that photo. Try a clearer one — or describe it below."
          : e?.status === 413
            ? 'That photo was too large. Let\u2019s try again.'
            : e?.status === 503
              ? 'The AI is busy, try again in a minute.'
              : friendlyError(e)
      setError(msg)
      if (e?.status === 503) toast.error(msg, { retry: submitPhoto })
    } finally {
      stop()
      setSubmitting(false)
    }
  }

  const submitText = async () => {
    if (!description.trim())
      return setError('Describe what you ate in a sentence or two.')
    setSubmitting(true)
    setError(null)
    const stop = startScanLines()
    try {
      const res = await analyseText.mutateAsync({
        description: description.trim(),
        meal_type: mealType || undefined,
      })
      const id = res?.id || res?.meal?.id
      if (!id) throw new Error('Missing meal id from server')
      nav(`/meals/${id}`, { replace: true })
    } catch (e) {
      const msg =
        e?.status === 503
          ? 'The AI is busy, try again in a minute.'
          : friendlyError(e)
      setError(msg)
      if (e?.status === 503) toast.error(msg, { retry: submitText })
    } finally {
      stop()
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4">
      <header className="flex items-center gap-3">
        <button
          className="btn-ghost !px-2"
          onClick={() => nav(-1)}
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-navy dark:text-white">
            Log a meal
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400">
            Snap a photo or just describe it.
          </p>
        </div>
      </header>

      {/* Mode toggle */}
      {!previewUrl && (
        <div className="flex gap-2 bg-black/[.03] dark:bg-white/[.05] p-1 rounded-2xl">
          <ModeTab
            active={mode === 'photo'}
            onClick={() => setMode('photo')}
            icon={<Camera className="w-4 h-4" />}
          >
            Photo
          </ModeTab>
          <ModeTab
            active={mode === 'text'}
            onClick={() => setMode('text')}
            icon={<Keyboard className="w-4 h-4" />}
          >
            Describe
          </ModeTab>
        </div>
      )}

      {/* Photo capture */}
      {mode === 'photo' && !previewUrl && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-4 space-y-3"
        >
          <button
            onClick={() => cameraRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-teal/40 bg-teal/[.04] dark:bg-teal/[.06] min-h-[220px] flex flex-col items-center justify-center gap-3 text-teal hover:bg-teal/[.08] transition"
          >
            <div className="w-14 h-14 rounded-2xl bg-teal text-white grid place-items-center shadow-soft">
              <Camera className="w-7 h-7" />
            </div>
            <div className="text-center">
              <div className="font-bold text-navy dark:text-white">
                Take a photo
              </div>
              <div className="text-xs text-navy/55 dark:text-slate-400">
                Best in good light, straight down on the plate
              </div>
            </div>
          </button>

          <button
            onClick={() => galleryRef.current?.click()}
            className="btn-soft w-full"
          >
            <ImagePlus className="w-4 h-4" /> Choose from gallery
          </button>

          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </motion.div>
      )}

      {/* Photo preview + submit */}
      {mode === 'photo' && previewUrl && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card overflow-hidden"
        >
          <div className="relative aspect-[4/3] bg-black">
            <img
              src={previewUrl}
              alt="Meal preview"
              className="w-full h-full object-cover"
            />
            {submitting && (
              <>
                <motion.div
                  className="absolute inset-0 bg-gradient-to-b from-teal/0 via-teal/20 to-teal/0"
                  animate={{ y: ['-100%', '100%'] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                />
                <div className="absolute inset-0 bg-black/30 grid place-items-center">
                  <div className="text-white text-center px-6">
                    <Loader2 className="w-8 h-8 mx-auto animate-spin" />
                    <div className="mt-2 text-sm font-semibold">
                      {SCAN_LINES[scanLineIdx]}
                    </div>
                  </div>
                </div>
              </>
            )}
            {!submitting && (
              <button
                onClick={reset}
                className="absolute top-2 right-2 w-9 h-9 rounded-full bg-black/50 text-white grid place-items-center backdrop-blur"
                aria-label="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="p-4 space-y-3">
            <MealTypeChips
              value={mealType}
              onChange={setMealType}
              disabled={submitting}
            />
            <div>
              <label className="text-xs font-semibold text-navy/70 dark:text-slate-300">
                Note (optional)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={submitting}
                  placeholder="e.g. shared with friends, no dressing"
                  className="flex-1 rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] text-sm outline-none focus:ring-2 focus:ring-teal/40"
                />
                <MicButton
                  onText={(t) => setNote((n) => (n ? `${n} ${t}` : t))}
                />
              </div>
            </div>
            <button
              onClick={submitPhoto}
              disabled={submitting}
              className="btn-primary w-full"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {submitting ? 'Analysing…' : 'Analyse this meal'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Describe instead */}
      {mode === 'text' && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-4 space-y-3"
        >
          <div>
            <label className="text-xs font-semibold text-navy/70 dark:text-slate-300">
              What did you eat?
            </label>
            <div className="mt-1 relative">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                rows={4}
                placeholder="e.g. 2 rotis with dal, a bowl of curd and some salad"
                className="w-full rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] p-3 text-sm outline-none focus:ring-2 focus:ring-teal/40 resize-none pr-12"
              />
              <div className="absolute right-2 bottom-2">
                <MicButton
                  onText={(t) => setDescription((d) => (d ? `${d} ${t}` : t))}
                />
              </div>
            </div>
          </div>
          <MealTypeChips
            value={mealType}
            onChange={setMealType}
            disabled={submitting}
          />
          <button
            onClick={submitText}
            disabled={submitting}
            className="btn-primary w-full"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {submitting ? 'Analysing…' : 'Analyse my meal'}
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-danger/30 bg-danger/[.06] p-3 flex items-start gap-2 text-sm text-danger"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-xs text-center text-navy/50 dark:text-slate-500">
        Educational only — not medical advice.
      </p>
    </div>
  )
}

function ModeTab({ active, onClick, icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 rounded-xl py-2 text-sm font-semibold flex items-center justify-center gap-2 transition
        ${active ? 'bg-white dark:bg-[#0F2A47] text-teal shadow-soft' : 'text-navy/60 dark:text-slate-400'}`}
    >
      {icon} {children}
    </button>
  )
}

function MealTypeChips({ value, onChange, disabled }) {
  return (
    <div className="flex flex-wrap gap-2">
      {MEAL_TYPES.map((m) => (
        <button
          key={m.value}
          disabled={disabled}
          onClick={() => onChange(value === m.value ? '' : m.value)}
          className={`chip border transition min-h-[32px] px-3
            ${
              value === m.value
                ? 'bg-teal text-white border-teal'
                : 'bg-white dark:bg-white/[.04] border-black/[.08] dark:border-white/[.1] text-navy/70 dark:text-slate-300'
            }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  )
}
