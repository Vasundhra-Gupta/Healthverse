import { Info } from 'lucide-react'

export default function DisclaimerBar() {
  return (
    <footer className="hidden md:block">
      <div className="max-w-4xl mx-auto px-6 pb-6 flex items-center justify-center gap-2 text-[11px] text-navy/45 dark:text-slate-500">
        <Info className="w-3.5 h-3.5 text-teal shrink-0" />
        <span>
          HealthVerse gives educational information, not medical advice. In an
          emergency call 112.
        </span>
      </div>
    </footer>
  )
}
