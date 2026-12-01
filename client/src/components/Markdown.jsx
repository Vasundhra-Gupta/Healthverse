// src/components/Markdown.jsx
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { SpeakButton } from './ui/VoiceButton.jsx'
import { plainText } from '../lib/text.js'

export { plainText }


export function Markdown({ children, speakable = false }) {
  if (!children) return null
  return (
    <div className="prose-healthverse relative">
      {speakable && (
        <div className="absolute -top-1 right-0">
          <SpeakButton text={typeof children === 'string' ? plainText(children) : ''} />
        </div>
      )}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h1 className="text-xl font-extrabold mt-4 mb-2" {...p} />,
          h2: (p) => <h2 className="text-lg font-bold mt-4 mb-2" {...p} />,
          h3: (p) => <h3 className="text-base font-bold mt-3 mb-1" {...p} />,
          p: (p) => <p className="text-sm leading-relaxed my-2" {...p} />,
          ul: (p) => (
            <ul className="list-disc pl-5 space-y-1 my-2 text-sm" {...p} />
          ),
          ol: (p) => (
            <ol className="list-decimal pl-5 space-y-1 my-2 text-sm" {...p} />
          ),
          strong: (p) => (
            <strong className="font-bold text-navy dark:text-white" {...p} />
          ),
          code: (p) => (
            <code
              className="rounded bg-black/[.06] dark:bg-white/[.08] px-1 py-0.5 text-xs"
              {...p}
            />
          ),
          a: (p) => (
            <a
              className="text-teal underline"
              target="_blank"
              rel="noreferrer"
              {...p}
            />
          ),
          table: (p) => (
            <div className="overflow-x-auto my-2">
              <table className="text-xs w-full border-collapse" {...p} />
            </div>
          ),
          th: (p) => (
            <th
              className="text-left font-bold border-b border-black/10 dark:border-white/10 py-1 pr-2"
              {...p}
            />
          ),
          td: (p) => (
            <td
              className="border-b border-black/[.05] dark:border-white/[.06] py-1 pr-2 align-top"
              {...p}
            />
          ),
          hr: () => <hr className="my-3 border-black/10 dark:border-white/10" />,
          blockquote: (p) => (
            <blockquote
              className="border-l-4 border-teal/40 pl-3 my-2 text-sm text-navy/70 dark:text-slate-300"
              {...p}
            />
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
