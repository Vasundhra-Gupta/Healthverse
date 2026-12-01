import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

const backClass =
  'w-10 h-10 rounded-full grid place-items-center bg-white dark:bg-white/[.06] border border-black/[.05] dark:border-white/[.08] text-navy/70 dark:text-slate-300 hover:bg-black/[.03] dark:hover:bg-white/[.1] shrink-0 transition'

/** Page title row. `back` shows a back button (to `backTo`, or browser history). */
export function PageHeader({ title, subtitle, action, back = false, backTo, eyebrow }) {
  const nav = useNavigate()
  return (
    <header className="flex items-center gap-3 mb-1">
      {back &&
        (backTo ? (
          <Link to={backTo} className={backClass} aria-label="Back">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        ) : (
          <button
            onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}
            className={backClass}
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        ))}
      <div className="flex-1 min-w-0">
        {eyebrow && <div className="section-title mb-0.5">{eyebrow}</div>}
        <h1 className="text-2xl md:text-[28px] font-extrabold text-navy dark:text-white leading-tight truncate tracking-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  )
}
