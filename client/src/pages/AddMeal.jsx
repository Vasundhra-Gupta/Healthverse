import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  ImagePlus,
  Keyboard,
  X,
  Loader2,
  Sparkles,
  AlertTriangle,
  ListChecks,
  Database,
} from 'lucide-react'
import {
  useUploadMealPhoto,
  useAnalyseMealText,
  useLogFoods,
} from '../hooks/useMeals.js'
import { MicButton } from '../components/ui/VoiceButton.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { Page } from '../components/ui/Page.jsx'
import { PillGroup } from '../components/ui/Field.jsx'
import { FoodPicker } from '../components/FoodPicker.jsx'
import { compressImage, MAX_UPLOAD_BYTES } from '../lib/image.js'
import { friendlyError } from '../api/client.js'
import { useToast } from '../components/ui/ToastProvider.jsx'

const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { value: 'lunch', label: 'Lunch', emoji: '🍛' },
  { value: 'snack', label: 'Snack', emoji: '🍎' },
  { value: 'dinner', label: 'Dinner', emoji: '🍽️' },
]

const MODES = [
  { id: 'photo', label: 'Photo', icon: Camera },
  { id: 'text', label: 'Describe', icon: Keyboard },
  { id: 'foods', label: 'Pick foods', icon: ListChecks },
]

const SCAN_LINES = [
  'Spotting the foods…',
  'Estimating portions…',
  'Checking against your goals…',
  'Scoring your choices…',
  'Writing a friendly summary…',
]

const EXAMPLES = [
  '2 roti, dal and salad',
  'masala dosa with sambar',
  'poha and chai',
  '1 bowl rajma chawal',
]

function guessMealType() {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  if (h < 19) return 'snack'
  return 'dinner'
}

export default function AddMeal() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const toast = useToast()
  const upload = useUploadMealPhoto()
  const analyseText = useAnalyseMealText()
  const logFoods = useLogFoods()

  const [mode, setMode] = useState(
    MODES.some((m) => m.id === params.get('mode')) ? params.get('mode') : 'photo',
  )
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [mealType, setMealType] = useState(guessMealType)
  const [note, setNote] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [scanLineIdx, setScanLineIdx] = useState(0)
  const [error, setError] = useState(null)

  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const scanTimer = useRef(null)

  // Clean up the preview URL and the scan-line timer when leaving the page
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      clearInterval(scanTimer.current)
    },
    [previewUrl],
  )

  const pickFile = async (f) => {
    if (!f) return
    if (!f.type.startsWith('image/'))
      return setError('That doesn’t look like a photo.')
    if (f.size > MAX_UPLOAD_BYTES * 3)
      return setError('Photo is very large. Try a smaller one.')
    setError(null)
    const compressed = await compressImage(f)
    if (compressed.size > MAX_UPLOAD_BYTES)
      return setError('Photo is too large after resizing. Try a different one.')
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(compressed)
    setPreviewUrl(URL.createObjectURL(compressed))
    setMode('photo')
  }

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(null)
    setPreviewUrl(null)
    setNote('')
  }

  const startScanLines = () => {
    setScanLineIdx(0)
    clearInterval(scanTimer.current)
    scanTimer.current = setInterval(
      () => setScanLineIdx((i) => (i + 1) % SCAN_LINES.length),
      1600,
    )
  }
  const stopScanLines = () => clearInterval(scanTimer.current)

  const done = (res) => {
    const id = res?.id || res?.meal?.id
    if (!id) throw new Error('Missing meal id from server')
    nav(`/meals/${id}`, { replace: true })
  }

  const submitPhoto = async () => {
    if (!file || submitting) return
    setSubmitting(true)
    setError(null)
    startScanLines()
    try {
      const fd = new FormData()
      fd.append('image', file)
      if (mealType) fd.append('meal_type', mealType)
      if (note.trim()) fd.append('note', note.trim())
      done(await upload.mutateAsync(fd))
    } catch (e) {
      const msg =
        e?.status === 422
          ? e.detail ||
            "I couldn't find food in that photo. Try a clearer one — or describe it."
          : e?.status === 413
            ? 'That photo was too large. Let’s try again.'
            : friendlyError(e)
      setError(msg)
      if (e?.status === 503 || e?.status === 0)
        toast.error(msg, { retry: submitPhoto })
    } finally {
      stopScanLines()
      setSubmitting(false)
    }
  }

  const submitText = async () => {
    if (submitting) return
    if (!description.trim())
      return setError('Describe what you ate in a sentence or two.')
    setSubmitting(true)
    setError(null)
    startScanLines()
    try {
      done(
        await analyseText.mutateAsync({
          description: description.trim(),
          meal_type: mealType || undefined,
        }),
      )
    } catch (e) {
      const msg = friendlyError(e)
      setError(msg)
      if (e?.status === 503 || e?.status === 0)
        toast.error(msg, { retry: submitText })
    } finally {
      stopScanLines()
      setSubmitting(false)
    }
  }

  const submitFoods = async (items) => {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      done(await logFoods.mutateAsync({ items, meal_type: mealType || undefined }))
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Page>
      <PageHeader
        back
        title="Log a meal"
        subtitle="Snap it, describe it, or pick from 180+ foods."
      />

      {/* Mode toggle */}
      {!previewUrl && (
        <div className="grid grid-cols-3 gap-1 tile p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setMode(m.id)
                setError(null)
              }}
              className={`rounded-xl min-h-[42px] text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                mode === m.id
                  ? 'bg-white dark:bg-ink-card text-teal shadow-soft'
                  : 'text-navy/55 dark:text-slate-400'
              }`}
            >
              <m.icon className="w-4 h-4" /> {m.label}
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="label">Which meal?</div>
        <PillGroup
          options={MEAL_TYPES}
          value={mealType}
          onChange={setMealType}
          disabled={submitting}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {/* Photo capture */}
        {mode === 'photo' && !previewUrl && (
          <motion.div
            key="capture"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card p-4 space-y-3"
          >
            <button
              onClick={() => cameraRef.current?.click()}
              className="w-full rounded-2xl border-2 border-dashed border-teal/35 bg-teal/[.04] dark:bg-teal/[.06] min-h-[230px] flex flex-col items-center justify-center gap-3 hover:bg-teal/[.08] transition"
            >
              <div className="w-16 h-16 rounded-2xl hero-gradient text-white grid place-items-center shadow-glow">
                <Camera className="w-8 h-8" />
              </div>
              <div className="text-center">
                <div className="font-extrabold text-navy dark:text-white">
                  Take a photo
                </div>
                <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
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
              onChange={(e) => {
                pickFile(e.target.files?.[0])
                e.target.value = '' // allow picking the same file again
              }}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                pickFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </motion.div>
        )}

        {/* Photo preview + submit */}
        {mode === 'photo' && previewUrl && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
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
                    className="absolute inset-x-0 h-1/3 bg-gradient-to-b from-teal/0 via-teal/35 to-teal/0"
                    animate={{ y: ['-100%', '300%'] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                  />
                  <div className="absolute inset-0 bg-black/35 grid place-items-center">
                    <div className="text-white text-center px-6">
                      <Loader2 className="w-8 h-8 mx-auto animate-spin" />
                      <div className="mt-2 text-sm font-bold">
                        {SCAN_LINES[scanLineIdx]}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {!submitting && (
                <button
                  onClick={reset}
                  className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/55 text-white grid place-items-center backdrop-blur"
                  aria-label="Remove photo"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="label" htmlFor="meal-note">
                  Note (optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="meal-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={submitting}
                    placeholder="e.g. 2 rotis, less oil, shared with a friend"
                    className="input"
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

        {/* Describe */}
        {mode === 'text' && (
          <motion.div
            key="text"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card p-4 space-y-3"
          >
            <div>
              <label className="label" htmlFor="meal-desc">
                What did you eat?
              </label>
              <div className="relative">
                <textarea
                  id="meal-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitText()
                  }}
                  disabled={submitting}
                  rows={4}
                  placeholder="e.g. 2 rotis with dal, a bowl of curd and some salad"
                  className="input resize-none !py-3 pr-14"
                />
                <div className="absolute right-1.5 bottom-1.5">
                  <MicButton
                    onText={(t) => setDescription((d) => (d ? `${d} ${t}` : t))}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setDescription(ex)}
                    className="chip bg-black/[.04] dark:bg-white/[.06] text-navy/60 dark:text-slate-300 hover:bg-teal/10 hover:text-teal"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-navy/50 dark:text-slate-500 flex items-start gap-1.5">
              <Database className="w-3.5 h-3.5 mt-px shrink-0 text-teal" />
              Common foods are matched instantly from the HealthVerse food
              database; anything else goes to the AI.
            </p>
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
              {submitting ? SCAN_LINES[scanLineIdx] : 'Analyse my meal'}
            </button>
          </motion.div>
        )}

        {/* Pick from the food database */}
        {mode === 'foods' && (
          <motion.div
            key="foods"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card p-4"
          >
            <FoodPicker onSubmit={submitFoods} submitting={submitting} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="rounded-2xl border border-danger/30 bg-danger/[.06] p-3 flex items-start gap-2 text-sm text-danger"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="flex-1">{error}</span>
            {mode === 'photo' && (
              <button
                onClick={() => setMode('text')}
                className="text-xs font-bold underline shrink-0"
              >
                Describe instead
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-xs text-center text-navy/50 dark:text-slate-500">
        Educational only — not medical advice.
      </p>
    </Page>
  )
}
