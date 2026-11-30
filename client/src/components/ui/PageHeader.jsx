import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export function PageHeader({ title, subtitle, action, back = false, backTo }) {
  return (
    <header className="flex items-center gap-3 mb-1">
      {back && (
        <Link
          to={backTo}
          className="w-10 h-10 rounded-full grid place-items-center bg-white dark:bg-white/[.06] border border-black/[.04] dark:border-white/[.08] text-navy/70 dark:text-slate-300 hover:bg-black/[.03] dark:hover:bg-white/[.08] shrink-0"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white leading-tight truncate">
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
