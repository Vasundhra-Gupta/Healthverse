import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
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
import { Page } from '../components/ui/Page.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { ConfirmDialog } from '../components/ui/Modal.jsx'

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.txt'
const MAX_BYTES = 10 * 1024 * 1024

export default function Reports() {
  const { id } = useParams()
  const nav = useNavigate()
  const [uploading, setUploading] = useState(false)

  if (id) return <DetailView id={id} onBack={() => nav('/reports')} />
  if (uploading)
    return (
      <UploadView
        onBack={() => setUploading(false)}
        onUploaded={(newId) => {
          setUploading(false)
          if (newId) nav(`/reports/${newId}`)
        }}
      />
    )
  return (
    <ListView
      onUpload={() => setUploading(true)}
      onOpen={(docId) => nav(`/reports/${docId}`)}
    />
  )
}

/* ─────────────── List ─────────────── */

function ListView({ onUpload, onOpen }) {
  const { data, isLoading, isError, error, refetch } = useDocuments()
  const docs = Array.isArray(data) ? data : data?.items || data?.documents || []

  return (
    <Page>
      <PageHeader
        title="Lab reports"
        subtitle="Upload reports so your coach can connect habits to numbers."
        action={
          <button onClick={onUpload} className="btn-primary">
            <UploadCloud className="w-4 h-4" /> Upload
          </button>
        }
      />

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
            <button className="btn-primary" onClick={() => refetch()}>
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
            className="w-full text-left card card-hover p-4 flex items-center gap-3"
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
              {d.metrics?.some((m) => m.status !== 'normal') && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {d.metrics
                    .filter((m) => m.status !== 'normal')
                    .slice(0, 3)
                    .map((m) => (
                      <span key={m.name} className="chip !py-0.5 bg-danger/10 text-danger capitalize">
                        {m.name} {m.status}
                      </span>
                    ))}
                </div>
              )}
            </div>
            <ChevronRight className="w-5 h-5 text-navy/30" />
          </motion.button>
        ))}
      </div>
    </Page>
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
    <Page>
      <header className="flex items-center gap-3">
        <button onClick={onBack} className="btn-outline btn-icon" aria-label="Back">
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
          onChange={(e) => {
            acceptFile(e.target.files?.[0])
            e.target.value = ''
          }}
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
          className="input mt-1"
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
    </Page>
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
            <button className="btn-primary" onClick={() => refetch()}>
              Try again
            </button>
          }
        />
      </div>
    )
  }

  return (
    <Page>
      <header className="flex items-center gap-3">
        <button onClick={onBack} className="btn-outline btn-icon" aria-label="Back">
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
          className="btn-ghost btn-icon"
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
                  <span className="font-semibold text-navy dark:text-white capitalize">
                    {m.name}
                  </span>
                  <StatusChip status={m.status} />
                </div>
                <RangeBar
                  value={Number(m.value)}
                  low={m.low}
                  high={m.high}
                  unit={m.unit || ''}
                  status={m.status}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={handleDelete}
        busy={del.isPending}
        danger
        icon={Trash2}
        title="Delete this report?"
        message="Its values are removed from your trends and Impact timeline."
        confirmLabel="Delete"
      />
    </Page>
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
