import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Send,
  Loader2,
  Trash2,
  Sparkles,
  MessageCircleHeart,
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react'
import { useChatHistory, useSendChat, useClearChat } from '../hooks/useChat.js'
import { Markdown } from '../components/Markdown.jsx'
import { SafetyAlert } from '../components/SafetyAlert.jsx'
import { MicButton, SpeakButton } from '../components/ui/VoiceButton.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'

const SUGGESTIONS = [
  'Why is my LDL high?',
  'What should I eat for dinner?',
  'Explain my last report',
  'How can I sleep better?',
  'Is my protein intake okay?',
]

export default function Coach() {
  const toast = useToast()
  const history = useChatHistory()
  const send = useSendChat()
  const clear = useClearChat()

  const [input, setInput] = useState('')
  const [localMsgs, setLocalMsgs] = useState([]) // optimistic turns before refetch
  const [pendingReply, setPendingReply] = useState(null) // for safety-error retry
  const scrollRef = useRef(null)

  // Flatten server history into {role, content, safety?}
  const serverMsgs = useMemo(() => {
    const raw = Array.isArray(history.data)
      ? history.data
      : history.data?.messages || []
    return raw.map((m) => ({
      id: m.id || Math.random().toString(36).slice(2),
      role: m.role || (m.reply ? 'assistant' : 'user'),
      content: m.content || m.message || m.reply || '',
      safety: m.safety,
    }))
  }, [history.data])

  const messages = [...serverMsgs, ...localMsgs]

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, send.isPending])

  const submit = async (text) => {
    const trimmed = (text ?? input).trim()
    if (!trimmed || send.isPending) return
    setInput('')
    setLocalMsgs((m) => [
      ...m,
      { id: `u-${Date.now()}`, role: 'user', content: trimmed },
    ])
    try {
      const res = await send.mutateAsync(trimmed)
      setLocalMsgs((m) => [
        ...m,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply || '',
          safety: res.safety || { level: 'ok', flags: [] },
        },
      ])
      setPendingReply(null)
    } catch (e) {
      const msg = friendlyError(e)
      toast.error(msg, { retry: () => submit(trimmed) })
      setLocalMsgs((m) => [
        ...m,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: msg,
          safety: { level: 'error' },
        },
      ])
      setPendingReply(trimmed)
    }
  }

  const onClear = async () => {
    if (!confirm('Clear all chat history? This cannot be undone.')) return
    try {
      await clear.mutateAsync()
      setLocalMsgs([])
      toast.success('Chat history cleared.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  return (
    <div className="max-w-2xl mx-auto flex flex-col h-[calc(100dvh-3rem)] md:h-[calc(100dvh-4rem)]">
      <header className="px-4 md:px-6 py-3 flex items-center gap-3 border-b border-black/[.04] dark:border-white/[.06]">
        <Link to="/" className="btn-ghost !px-2 md:hidden" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal to-teal-600 grid place-items-center text-white shadow-soft">
          <MessageCircleHeart className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="font-extrabold text-navy dark:text-white">Coach</div>
          <div className="text-[11px] text-navy/55 dark:text-slate-400">
            Knows your meals, labs and goals
          </div>
        </div>
        <button
          onClick={onClear}
          className="btn-ghost !px-2"
          aria-label="Clear chat"
          disabled={clear.isPending}
        >
          {clear.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Trash2 className="w-5 h-5" />
          )}
        </button>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 md:px-6 py-3 space-y-3"
      >
        {history.isLoading && <ChatSkeleton />}

        {!history.isLoading && messages.length === 0 && (
          <WelcomeBlock onPick={submit} />
        )}

        {messages.map((m, i) => (
          <MessageBubble
            key={m.id || i}
            msg={m}
            onRetry={
              m.safety?.level === 'error' && pendingReply
                ? () => submit(pendingReply)
                : undefined
            }
          />
        ))}

        {send.isPending && <TypingBubble />}
      </div>

      {/* Composer */}
      <div className="px-4 md:px-6 pb-4 pt-2 border-t border-black/[.04] dark:border-white/[.06]">
        {messages.length <= 2 && (
          <div className="flex flex-wrap gap-2 pb-2">
            {SUGGESTIONS.slice(0, 3).map((s) => (
              <button
                key={s}
                onClick={() => submit(s)}
                className="chip bg-teal-50 dark:bg-teal/10 text-teal-700 dark:text-teal-300 border border-teal/20"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="flex items-end gap-2 rounded-2xl bg-white dark:bg-white/[.04] border border-black/[.06] dark:border-white/[.08] p-1.5 focus-within:ring-2 focus-within:ring-teal/40"
        >
          <MicButton onText={(t) => setInput((v) => (v ? `${v} ${t}` : t))} />
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            placeholder="Ask anything about your health…"
            className="flex-1 bg-transparent outline-none text-sm py-2.5 px-2 resize-none max-h-32"
          />
          <button
            type="submit"
            disabled={!input.trim() || send.isPending}
            className="btn-primary !min-h-[40px] !px-3"
            aria-label="Send"
          >
            {send.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
        <p className="text-[10px] text-center text-navy/50 dark:text-slate-500 mt-2">
          Educational only — never a substitute for a doctor.
        </p>
      </div>
    </div>
  )
}

/* ─────────────── pieces ─────────────── */

function WelcomeBlock({ onPick }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-5 space-y-3"
    >
      <div className="flex items-center gap-2 text-teal">
        <Sparkles className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-wider">
          Your coach
        </span>
      </div>
      <h2 className="text-lg font-extrabold text-navy dark:text-white">
        I remember your journey
      </h2>
      <p className="text-sm text-navy/60 dark:text-slate-400">
        Ask me about your meals, lab trends, sleep, or what to eat next. I'll
        bring your history into every answer.
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="chip bg-teal-50 dark:bg-teal/10 text-teal-700 dark:text-teal-300 border border-teal/20"
          >
            {s}
          </button>
        ))}
      </div>
    </motion.div>
  )
}

function MessageBubble({ msg, onRetry }) {
  const isUser = msg.role === 'user'
  const safety = msg.safety

  if (safety?.level === 'emergency' || safety?.level === 'crisis') {
    return <SafetyAlert level={safety.level} reply={msg.content} />
  }

  if (safety?.level === 'error') {
    return (
      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-danger/[.07] border border-danger/20 p-3">
          <div className="flex items-start gap-2 text-sm text-danger">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{msg.content}</span>
          </div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-danger"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
          isUser
            ? 'bg-teal text-white rounded-br-sm'
            : 'bg-white dark:bg-[#0F2A47] border border-black/[.04] dark:border-white/[.06] rounded-bl-sm'
        }`}
      >
        {!isUser && safety?.level === 'filtered' && (
          <div className="mb-1">
            <SafetyAlert level="filtered" />
          </div>
        )}
        {isUser ? (
          <p className="text-sm whitespace-pre-line">{msg.content}</p>
        ) : (
          <>
            <Markdown>{msg.content}</Markdown>
            <div className="flex justify-end mt-1 -mb-1">
              <SpeakButton text={msg.content} />
            </div>
          </>
        )}
      </div>
    </motion.div>
  )
}

function TypingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex justify-start"
    >
      <div className="bg-white dark:bg-[#0F2A47] border border-black/[.04] dark:border-white/[.06] rounded-2xl rounded-bl-sm px-3 py-2.5 flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-2 h-2 rounded-full bg-teal"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
        <span className="text-xs text-navy/55 dark:text-slate-400 ml-1">
          thinking…
        </span>
      </div>
    </motion.div>
  )
}

function ChatSkeleton() {
  return (
    <div className="space-y-3">
      <div className="skeleton h-14 w-2/3 rounded-2xl" />
      <div className="skeleton h-20 w-3/4 rounded-2xl ml-auto" />
      <div className="skeleton h-14 w-1/2 rounded-2xl" />
    </div>
  )
}
