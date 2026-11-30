import { Info } from 'lucide-react'

export default function DisclaimerBar() {
  return (
    <div className="sticky top-0 z-30 bg-mint/90 dark:bg-[#071A2F]/90 backdrop-blur">
      <div className="max-w-3xl mx-auto px-4 py-2 flex items-center gap-2 text-[11px] text-navy/60 dark:text-slate-400">
        <Info className="w-3.5 h-3.5 text-teal shrink-0" />
        <span>Educational information, not medical advice.</span>
      </div>
    </div>
  )
}
