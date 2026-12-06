import { useState } from 'react'
import { BarChart3, Check } from 'lucide-react'
import { toast } from 'sonner'
import { pollService } from '@/services/poll.service'
import { errorMessage } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'
import type { Poll } from '@/types/poll'

export function PollCard({ poll }: { poll: Poll }) {
  const myId = useAuthStore((s) => s.user?.id)
  const [pending, setPending] = useState<string | null>(null)
  const mine = poll.options.find((o) => myId && o.voters.includes(myId))?.id

  const vote = async (optionId: string) => {
    if (pending || poll.isClosed) return
    setPending(optionId)
    try {
      // counts/percentages arrive via the poll:updated broadcast
      await pollService.vote(poll.id, optionId)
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
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Poll by {poll.createdByUsername}</div>
          <div className="font-semibold leading-snug">{poll.question}</div>
        </div>
      </div>
      <div className="space-y-2">
        {poll.options.map((o) => {
          const selected = mine === o.id
          return (
            <button
              key={o.id}
              onClick={() => vote(o.id)}
              disabled={!!pending || poll.isClosed}
              aria-pressed={selected}
              className={cn(
                'relative flex w-full items-center justify-between overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                selected ? 'border-primary' : 'border-line hover:border-primary/50',
              )}
            >
              <span aria-hidden className={cn('absolute inset-y-0 left-0 transition-all duration-500', selected ? 'bg-primary/30' : 'bg-surface-3')} style={{ width: `${o.percentage}%` }} />
              <span className="relative flex items-center gap-2 font-medium">
                {selected && <Check className="h-4 w-4 text-accent" />}
                {o.text}
              </span>
              <span className="relative text-xs tabular-nums text-muted">
                {Math.round(o.percentage)}% · {o.votes}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-3 text-xs text-muted">
        {poll.totalVotes} {poll.totalVotes === 1 ? 'vote' : 'votes'}
        {poll.isClosed && ' · closed'}
      </div>
    </div>
  )
}
