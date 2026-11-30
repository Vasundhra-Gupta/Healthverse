import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  FileText,
  UploadCloud,
  Loader2,
  ArrowLeft,
  Trash2,
  Calendar,
  ChevronRight,
  Sparkles,
  AlertTriangle,
  FileWarning,
  ListChecks,
} from 'lucide-react'
import {
  useDocuments,
  useDocument,
  useUploadDocument,
  useDeleteDocument,
} from '../hooks/useReports.js'
import { RangeBar } from '../components/RangeBar.jsx'
import { Markdown } from '../components/Markdown.jsx'
import { SpeakButton } from '../components/ui/VoiceButton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'
import { todayISO, shortDate } from '../lib/format.js'

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.txt'
const MAX_BYTES = 10 * 1024 * 1024

export default function Reports() {
  const [view, setView] = useState({ name: 'list' }) // 'list' | 'upload' | 'detail'
  const [openId, setOpenId] = useState(null)

  if (view.name === 'upload') {
    return (
      <UploadView
        onBack={() => setView({ name: 'list' })}
        onUploaded={(id) => {
          setView({ name: 'list' })
          if (id) {
            setOpenId(id)
            setView({ name: 'detail' })
          }
        }}
      />
    )
  }
  if (view.name === 'detail' && openId) {
    return (
      <DetailView
        id={openId}
        onBack={() => {
          setOpenId(null)
          setView({ name: 'list' })
        }}
      />
    )
  }
  return (
    <ListView
      onUpload={() => setView({ name: 'upload' })}
      onOpen={(id) => {
        setOpenId(id)
        setView({ name: 'detail' })
      }}
    />
  )
}

/* ─────────────── List ─────────────── */

function ListView({ onUpload, onOpen }) {
  const { data, isLoading, isError, error, refetch } = useDocuments()
  const docs = Array.isArray(data) ? data : data?.items || data?.documents || []

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
            Lab reports
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            Upload reports so your coach can connect habits to numbers.
          </p>
        </div>
        <button onClick={onUpload} className="btn-primary">
          <UploadCloud className="w-4 h-4" /> Upload
        </button>
      </header>

      {isLoading && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}

      {isError && (
        <EmptyState
          icon={FileWarning}
          title="Couldn't load reports"
          message={error?.message || 'Try again in a moment.'}
          action={
            <button className="btn-primary" onClick={refetch}>
              Try again
            </button>
          }
        />
      )}

      {!isLoading && !isError && docs.length === 0 && (
        <EmptyState
          icon={FileText}
          title="No reports yet"
          message="Upload a PDF or photo of your lab report — we'll explain it and track trends over time."
          action={
            <button className="btn-primary" onClick={onUpload}>
              <UploadCloud className="w-4 h-4" /> Upload your first
            </button>
          }
        />
      )}

      <div className="space-y-2">
        {docs.map((d, i) => (
          <motion.button
            key={d.id}
            onClick={() => onOpen(d.id)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
            className="w-full text-left card p-4 flex items-center gap-3 hover:shadow-lift transition"
          >
            <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal/10 text-teal grid place-items-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm text-navy dark:text-white truncate">
                {d.title || d.filename || 'Report'}
              </div>
              <div className="text-xs text-navy/55 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                <Calendar className="w-3 h-3" />{' '}
                {d.date ? shortDate(d.date) : '—'}
                {d.metrics?.length > 0 && (
                  <>
                    · {d.metrics.length} metric{d.metrics.length > 1 ? 's' : ''}
                  </>
                )}
              </div>
              {d.summary && (
                <div className="text-xs text-navy/60 dark:text-slate-400 mt-1 line-clamp-1">
                  {d.summary}
                </div>
              )}
            </div>
            <ChevronRight className="w-5 h-5 text-navy/30" />
          </motion.button>
        ))}
      </div>
    </div>
  )
}

/* ─────────────── Upload ─────────────── */

function UploadView({ onBack, onUploaded }) {
  const toast = useToast()
  const up = useUploadDocument()
  const [file, setFile] = useState(null)
  const [reportDate, setReportDate] = useState(todayISO())
  const [dragOver, setDragOver] = useState(false)
  const [err, setErr] = useState(null)

  const acceptFile = (f) => {
    if (!f) return
    if (f.size > MAX_BYTES) {
      setErr('Max file size is 10 MB.')
      return
    }
    const okExt = /\.(pdf|png|jpe?g|webp|txt)$/i.test(f.name)
    if (!okExt) {
      setErr('Use a PDF, image, or .txt file.')
      return
    }
    setErr(null)
    setFile(f)
  }

  const submit = async () => {
    if (!file) return setErr('Choose a file first.')
    if (!reportDate) return setErr('Enter the date printed on your report.')
    try {
      const res = await up.mutateAsync({ file, report_date: reportDate })
      toast.success('Report analysed.')
      onUploaded?.(res?.id || res?.document?.id)
    } catch (e) {
      const msg = friendlyError(e)
      setErr(msg)
      if (e?.status === 503) toast.error(msg, { retry: submit })
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4">
      <header className="flex items-center gap-3">
        <button onClick={onBack} className="btn-ghost !px-2" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-navy dark:text-white">
            Upload report
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400">
            PDF, image or .txt · up to 10 MB
          </p>
        </div>
      </header>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          acceptFile(e.dataTransfer.files?.[0])
        }}
        className={`block rounded-2xl border-2 border-dashed p-6 text-center transition cursor-pointer
          ${dragOver ? 'border-teal bg-teal/[.06]' : 'border-black/[.08] dark:border-white/[.1] bg-white dark:bg-white/[.03] hover:border-teal/50'}`}
      >
        <input
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => acceptFile(e.target.files?.[0])}
        />
        {up.isPending ? (
          <AnalysingState />
        ) : file ? (
          <div className="space-y-1">
            <div className="text-sm font-semibold text-navy dark:text-white truncate">
              {file.name}
            </div>
            <div className="text-xs text-navy/55 dark:text-slate-400">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </div>
            <div className="text-xs text-teal font-semibold mt-1">
              Tap to change
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <UploadCloud className="w-8 h-8 mx-auto text-teal" />
            <div className="font-semibold text-navy dark:text-white">
              Drop your report here
            </div>
            <div className="text-xs text-navy/55 dark:text-slate-400">
              or tap to browse
            </div>
          </div>
        )}
      </label>

      <label className="block">
        <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
          Report date <span className="text-danger">*</span>
        </span>
        <input
          type="date"
          value={reportDate}
          max={todayISO()}
          onChange={(e) => setReportDate(e.target.value)}
          className="mt-1 w-full rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] text-sm outline-none focus:ring-2 focus:ring-teal/40"
        />
        <span className="text-[11px] text-navy/50 dark:text-slate-500 mt-1 block">
          The date printed on the report — used to order readings against your
          habits.
        </span>
      </label>

      {err && (
        <div className="rounded-2xl border border-danger/30 bg-danger/[.06] p-3 flex items-start gap-2 text-sm text-danger">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <button
        onClick={submit}
        disabled={!file || up.isPending}
        className="btn-primary w-full"
      >
        {up.isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        {up.isPending ? 'Analysing report…' : 'Upload and analyse'}
      </button>
    </div>
  )
}

function AnalysingState() {
  return (
    <div className="space-y-2">
      <Loader2 className="w-6 h-6 mx-auto text-teal animate-spin" />
      <div className="text-sm font-semibold text-navy dark:text-white">
        Reading your report…
      </div>
      <div className="text-xs text-navy/55 dark:text-slate-400">
        Extracting values, comparing to ranges.
      </div>
    </div>
  )
}

/* ─────────────── Detail ─────────────── */

function DetailView({ id, onBack }) {
  const { data: doc, isLoading, isError, error, refetch } = useDocument(id)
  const del = useDeleteDocument()
  const toast = useToast()
  const [confirmDel, setConfirmDel] = useState(false)

  const metrics = doc?.metrics || []
  const summary = doc?.summary || ''

  const handleDelete = async () => {
    try {
      await del.mutateAsync(id)
      toast.success('Report deleted.')
      onBack()
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-3">
        <div className="skeleton h-6 w-40" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }
  if (isError || !doc) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <EmptyState
          icon={FileWarning}
          title="Couldn't open report"
          message={error?.message || 'Try again.'}
          action={
            <button className="btn-primary" onClick={refetch}>
              Try again
            </button>
          }
        />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4 pb-10">
      <header className="flex items-center gap-3">
        <button onClick={onBack} className="btn-ghost !px-2" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl md:text-2xl font-extrabold text-navy dark:text-white truncate">
            {doc.title || doc.filename || 'Report'}
          </h1>
          <div className="text-xs text-navy/55 dark:text-slate-400 flex items-center gap-1 mt-0.5">
            <Calendar className="w-3 h-3" />{' '}
            {doc.date ? shortDate(doc.date) : '—'}
          </div>
        </div>
        <button
          onClick={() => setConfirmDel(true)}
          className="btn-ghost !px-2"
          aria-label="Delete"
        >
          <Trash2 className="w-5 h-5 text-danger" />
        </button>
      </header>

      {summary && (
        <section className="card p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-bold text-navy dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal" /> Summary
            </h2>
            <SpeakButton text={summary} />
          </div>
          <div className="mt-2">
            <Markdown>{summary}</Markdown>
          </div>
        </section>
      )}

      {metrics.length > 0 && (
        <section className="card p-5 space-y-4">
          <h2 className="font-bold text-navy dark:text-white flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-teal" /> Values
          </h2>
          <div className="space-y-4">
            {metrics.map((m, i) => (
              <div key={i}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-semibold text-navy dark:text-white">
                    {m.name}
                  </span>
                  <StatusChip status={m.status} />
                </div>
                <RangeBar
                  value={Number(m.value)}
                  low={Number(m.low)}
                  high={Number(m.high)}
                  unit={m.unit || ''}
                  status={m.status}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <AnimatePresence>
        {confirmDel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4"
            onClick={() => setConfirmDel(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="card p-5 max-w-sm w-full"
            >
              <h3 className="font-extrabold text-lg text-navy dark:text-white">
                Delete this report?
              </h3>
              <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">
                This also removes it from your Impact timeline.
              </p>
              <div className="flex gap-2 mt-4 justify-end">
                <button
                  onClick={() => setConfirmDel(false)}
                  className="btn-ghost"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={del.isPending}
                  className="btn bg-danger text-white"
                >
                  {del.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}{' '}
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function StatusChip({ status = '' }) {
  const s = status.toLowerCase()
  const map = {
    normal: 'bg-great/10 text-great',
    high: 'bg-danger/10 text-danger',
    low: 'bg-danger/10 text-danger',
    borderline: 'bg-okay/10 text-okay',
    great: 'bg-great/10 text-great',
    good: 'bg-good/10 text-good',
    okay: 'bg-okay/10 text-okay',
  }
  return (
    <span
      className={`chip capitalize ${map[s] || 'bg-navy/5 text-navy/60 dark:bg-white/5 dark:text-slate-300'}`}
    >
      {status || '—'}
    </span>
  )
}
