import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, MessageSquareDashed, RefreshCw, ServerCrash } from 'lucide-react'
import { MessageItem, SystemMessage } from './MessageItem'
import { PollCard } from './PollCard'
import { Skeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { formatDay } from '@/lib/utils'
import type { Message } from '@/types/message'
import type { Poll } from '@/types/poll'

type Item = { kind: 'msg'; m: Message; at: number } | { kind: 'poll'; p: Poll; at: number }

interface Props {
  messages: Message[]
  polls: Poll[]
  status: 'loading' | 'ready' | 'error' | undefined
  error?: string
  myId: string
  onRetry: () => void
  onReply: (m: Message) => void
  onEdit: (m: Message) => void
  onDelete: (m: Message) => void
  onReact: (m: Message, emoji: string) => void
}

const NEAR_BOTTOM = 120

export function MessageList({ messages, polls, status, error, myId, onRetry, ...actions }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const [showJump, setShowJump] = useState(false)
  const [unseen, setUnseen] = useState(0)

  const items = useMemo<Item[]>(() => {
    const all: Item[] = [
      ...messages.map((m) => ({ kind: 'msg' as const, m, at: new Date(m.timestamp).getTime() })),
      ...polls.map((p) => ({ kind: 'poll' as const, p, at: new Date(p.createdAt).getTime() })),
    ]
    return all.sort((a, b) => a.at - b.at)
  }, [messages, polls])

  const byId = useMemo(() => new Map(messages.map((x) => [x.id, { username: x.senderUsername, content: x.content }])), [messages])

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scroller.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
    setUnseen(0)
  }, [])

  const onScroll = () => {
    const el = scroller.current!
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM
    stick.current = near
    setShowJump(!near)
    if (near) setUnseen(0)
  }

  const lastId = items.at(-1)?.kind === 'msg' ? (items.at(-1) as { m: Message }).m.id : (items.at(-1) as { p: Poll } | undefined)?.p.id
  const lastMine = items.at(-1)?.kind === 'msg' && (items.at(-1) as { m: Message }).m.senderId === myId

  const count = useRef(0)
  useLayoutEffect(() => {
    if (status !== 'ready') return
    const grew = items.length > count.current
    if (count.current === 0) scrollToBottom(false)
    else if (grew) {
      if (stick.current || lastMine) scrollToBottom()
      else setUnseen((n) => n + (items.length - count.current))
    }
    count.current = items.length
  }, [items.length, lastId, status, lastMine, scrollToBottom])

  useEffect(() => {
    count.current = 0
    stick.current = true
  }, [])

  if (status === 'loading' || (!status && messages.length === 0))
    return (
      <div className="flex-1 space-y-5 overflow-hidden p-6" aria-busy>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`flex gap-3 ${i % 2 ? 'flex-row-reverse' : ''}`}>
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-64 max-w-[60vw] rounded-2xl" />
            </div>
          </div>
        ))}
      </div>
    )

  if (status === 'error')
    return (
      <div className="grid flex-1 place-items-center p-6">
        <div className="max-w-sm space-y-3 text-center">
          <ServerCrash className="mx-auto h-10 w-10 text-danger" />
          <h3 className="font-semibold">Couldn't load this room</h3>
          <p className="text-sm text-muted">{error || 'The server did not respond.'}</p>
          <Button variant="secondary" onClick={onRetry}>
            <RefreshCw className="h-4 w-4" /> Try again
          </Button>
        </div>
      </div>
    )

  if (items.length === 0)
    return (
      <div className="grid flex-1 place-items-center p-6">
        <div className="max-w-xs space-y-2 text-center">
          <MessageSquareDashed className="mx-auto h-10 w-10 text-accent" />
          <h3 className="font-semibold">It's quiet in here</h3>
          <p className="text-sm text-muted">Be the first to say something, or share the invite code to bring people in.</p>
        </div>
      </div>
    )

  let prevDay = ''
  let prev: Message | null = null

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto px-2 py-4 sm:px-4" role="log" aria-live="polite">
        {items.map((it) => {
          const iso = it.kind === 'msg' ? it.m.timestamp : it.p.createdAt
          const day = formatDay(iso)
          const divider =
            day !== prevDay ? (
              <div className="my-4 flex items-center gap-3 text-[11px] font-medium text-muted">
                <div className="h-px flex-1 bg-line" />
                {day}
                <div className="h-px flex-1 bg-line" />
              </div>
            ) : null
          prevDay = day

          if (it.kind === 'poll') {
            prev = null
            return (
              <div key={`p-${it.p.id}`}>
                {divider}
                <PollCard poll={it.p} />
              </div>
            )
          }
          const m = it.m
          const grouped = !!prev && !divider && prev.type === 'text' && m.type === 'text' && prev.senderId === m.senderId && it.at - new Date(prev.timestamp).getTime() < 5 * 60_000
          prev = m
          return (
            <div key={m.id}>
              {divider}
              {m.type === 'system' ? (
                <SystemMessage message={m} />
              ) : (
                <MessageItem message={m} mine={m.senderId === myId} grouped={grouped} myId={myId} replyPreview={m.replyTo ? byId.get(m.replyTo) : null} {...actions} />
              )}
            </div>
          )
        })}
      </div>

      {showJump && (
        <button
          onClick={() => scrollToBottom()}
          className="animate-pop absolute bottom-4 right-6 flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 text-xs font-medium shadow-xl transition-colors hover:bg-surface-2"
        >
          <ArrowDown className="h-4 w-4 text-accent" />
          {unseen > 0 ? `${unseen} new` : 'Latest'}
        </button>
      )}
    </div>
  )
}
