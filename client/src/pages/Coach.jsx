import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Send,
  Loader2,
  Trash2,
  Sparkles,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useChatHistory, useSendChat, useClearChat } from '../hooks/useChat.js'
import { Markdown } from '../components/Markdown.jsx'
import { SafetyAlert } from '../components/SafetyAlert.jsx'
import { MicButton, SpeakButton } from '../components/ui/VoiceButton.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { ConfirmDialog } from '../components/ui/Modal.jsx'
import { LogoMark } from '../components/Logo.jsx'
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
  const qc = useQueryClient()

  const [input, setInput] = useState('')
  const [localMsgs, setLocalMsgs] = useState([]) // optimistic turns before refetch
  const [pendingReply, setPendingReply] = useState(null) // for error retry
  const [confirmClear, setConfirmClear] = useState(false)
  const endRef = useRef(null)
  const inputRef = useRef(null)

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
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, send.isPending])

  // Auto-grow the textarea
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [input])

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
      if (res?.safety?.level === 'error') {
        // AI busy: nothing was saved on the server — keep a retry bubble
        setLocalMsgs((m) => [
          ...m,
          { id: `e-${Date.now()}`, role: 'assistant', content: res.reply, safety: res.safety },
        ])
        setPendingReply(trimmed)
        return
      }
      // Show the reply (with its safety level) right away…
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
      // …then swap the optimistic bubbles for the saved history (no duplicates)
      await qc.invalidateQueries({ queryKey: ['chat', 'history'] })
      setLocalMsgs((m) => m.filter((x) => x.safety?.level === 'error'))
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
    try {
      await clear.mutateAsync()
      setLocalMsgs([])
      setPendingReply(null)
      setConfirmClear(false)
      toast.success('Chat history cleared.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const shown = messages

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-3 md:pt-1">
      <header className="flex items-center gap-3 pb-3">
        <div className="relative">
          <LogoMark size={44} />
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-great ring-2 ring-mint dark:ring-ink" />
        </div>
        <div className="flex-1">
          <div className="font-extrabold text-lg text-navy dark:text-white leading-tight">
            Your coach
          </div>
          <div className="text-xs text-navy/55 dark:text-slate-400">
            Knows your meals, labs and goals
          </div>
        </div>
        <button
          onClick={() => setConfirmClear(true)}
          className="btn-ghost btn-icon"
          aria-label="Clear chat"
          disabled={clear.isPending || messages.length === 0}
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </header>

      <div className="space-y-3 min-h-[45vh]">
        {history.isLoading && <ChatSkeleton />}

        {!history.isLoading && shown.length === 0 && <WelcomeBlock onPick={submit} />}

        {shown.map((m, i) => (
          <MessageBubble
            key={m.id || i}
            msg={m}
            onRetry={
              m.safety?.level === 'error' && pendingReply
                ? () => {
                    setLocalMsgs((x) => x.filter((y) => y.id !== m.id))
                    submit(pendingReply)
                  }
                : undefined
            }
          />
        ))}

        {send.isPending && <TypingBubble />}
        <div ref={endRef} className="h-1" />
      </div>

      {/* Composer — sticks above the mobile tab bar */}
      <div className="sticky bottom-[calc(66px+env(safe-area-inset-bottom))] md:bottom-4 z-20 pt-3 pb-2 -mx-1 px-1 bg-gradient-to-t from-mint via-mint/95 to-transparent dark:from-ink dark:via-ink/95">
        {shown.length <= 2 && !send.isPending && (
          <div className="flex gap-2 pb-2 overflow-x-auto scrollbar-none">
            {SUGGESTIONS.slice(0, 4).map((s) => (
              <button
                key={s}
                onClick={() => submit(s)}
                className="chip shrink-0 !py-1.5 bg-white dark:bg-white/[.06] text-teal-700 dark:text-teal-300 border border-teal/20 shadow-soft"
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
          className="flex items-end gap-1.5 card !rounded-2xl p-1.5 focus-within:ring-2 focus-within:ring-teal/40"
        >
          <MicButton onText={(t) => setInput((v) => (v ? `${v} ${t}` : t))} />
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Ask anything about your health…"
            aria-label="Message your coach"
            className="flex-1 bg-transparent outline-none text-sm py-3 px-1.5 resize-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || send.isPending}
            className="btn-primary btn-icon !rounded-xl"
            aria-label="Send"
          >
            {send.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
        <p className="text-[10px] text-center text-navy/45 dark:text-slate-500 mt-1.5">
          Educational only — never a substitute for a doctor.
        </p>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={onClear}
        busy={clear.isPending}
        danger
        icon={Trash2}
        title="Clear chat history?"
        message="All past messages with your coach will be deleted. This can't be undone."
        confirmLabel="Clear"
      />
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
        <span className="text-xs font-extrabold uppercase tracking-wider">
          Hi, I'm your coach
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
            className="chip !py-1.5 bg-teal-50 dark:bg-teal/10 text-teal-700 dark:text-teal-300 border border-teal/20 hover:bg-teal-100"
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
            : 'bg-white dark:bg-ink-card border border-black/[.04] dark:border-white/[.06] rounded-bl-sm shadow-soft'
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
      <div className="bg-white dark:bg-ink-card border border-black/[.04] dark:border-white/[.06] rounded-2xl rounded-bl-sm px-3 py-2.5 flex items-center gap-1.5">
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
