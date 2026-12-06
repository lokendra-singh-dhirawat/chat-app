import { useState } from 'react'
import { BarChart3, Check } from 'lucide-react'
import { toast } from 'sonner'
import { pollService } from '@/services/poll.service'
import { errorMessage } from '@/services/api'
import { useChatStore } from '@/store/chatStore'
import { cn } from '@/lib/utils'
import type { Poll } from '@/types/poll'

export function PollCard({ poll }: { poll: Poll }) {
  const [pending, setPending] = useState<string | null>(null)
  const total = poll.options.reduce((a, o) => a + o.votes, 0)

  const vote = async (optionId: string) => {
    if (pending) return
    setPending(optionId)
    try {
      await pollService.vote(poll.roomId, poll.id, optionId)
      // The authoritative counts arrive via the poll-updated socket event.
      // Only remember *which* option this user picked so it can be highlighted.
      const cur = useChatStore.getState().polls[poll.roomId]?.find((p) => p.id === poll.id)
      if (cur) useChatStore.getState().upsertPoll({ ...cur, myVote: optionId })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="animate-pop mx-auto my-4 w-full max-w-md rounded-2xl border border-line bg-surface-2 p-4 shadow-sm">
      <div className="mb-3 flex items-start gap-2.5">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-accent">
          <BarChart3 className="h-4 w-4" />
        </div>
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Poll</div>
          <div className="font-semibold leading-snug">{poll.question}</div>
        </div>
      </div>
      <div className="space-y-2">
        {poll.options.map((o) => {
          const pct = total ? Math.round((o.votes / total) * 100) : 0
          const selected = poll.myVote === o.id
          return (
            <button
              key={o.id}
              onClick={() => vote(o.id)}
              disabled={!!pending}
              aria-pressed={selected}
              className={cn(
                'relative flex w-full items-center justify-between overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                selected ? 'border-primary' : 'border-line hover:border-primary/50',
              )}
            >
              <span aria-hidden className={cn('absolute inset-y-0 left-0 transition-all duration-500', selected ? 'bg-primary/30' : 'bg-surface-3')} style={{ width: `${pct}%` }} />
              <span className="relative flex items-center gap-2 font-medium">
                {selected && <Check className="h-4 w-4 text-accent" />}
                {o.text}
              </span>
              <span className="relative text-xs tabular-nums text-muted">
                {pct}% · {o.votes}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 text-xs text-muted">{total} {total === 1 ? 'vote' : 'votes'}</div>
    </div>
  )
}
