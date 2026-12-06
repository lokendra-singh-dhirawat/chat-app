import { useEffect, useState } from 'react'
import { ArrowRight, Check, Dices, HelpCircle, Play, Send, SkipForward, Square, Timer, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { gameService } from '@/services/game.service'
import { messageService } from '@/services/message.service'
import { errorMessage } from '@/services/api'
import { useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/lib/utils'
import type { GameState, GameType } from '@/types/game'

const run = (p: Promise<unknown>) => p.catch((e) => toast.error(errorMessage(e)))

function Leaderboard({ game }: { game: GameState }) {
  const rows = game.players
    .map((p) => ({ ...p, score: game.scores[p.id] ?? 0 }))
    .sort((a, b) => b.score - a.score)
  if (rows.length === 0) return null
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-3">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"><Trophy className="h-3.5 w-3.5 text-amber-400" /> Leaderboard</div>
      <ul className="space-y-1">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-2 text-sm">
            <span className="w-4 text-xs text-muted">{i + 1}</span>
            <Avatar value={r.avatar ?? '🙂'} name={r.username} size={22} />
            <span className="flex-1 truncate">{r.username}</span>
            <span className="font-semibold tabular-nums">{r.score}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Countdown({ deadline }: { deadline: number }) {
  const [left, setLeft] = useState(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250)
    return () => clearInterval(t)
  }, [deadline])
  return <span className="flex items-center gap-1 text-sm font-semibold tabular-nums"><Timer className="h-4 w-4 text-accent" />{left}s</span>
}

function TruthOrDare({ game, roomId, me }: { game: GameState; roomId: string; me: string }) {
  const current = game.players.find((p) => p.id === game.currentPlayerId)
  const myTurn = game.currentPlayerId === me
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setAnswer('')
  }, [game.prompt, game.turnNumber])

  const act = (action: string, value?: unknown) => run(gameService.action(roomId, game.id, action, value))

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = answer.trim()
    if (!trimmed || !game.prompt) return
    setSubmitting(true)
    try {
      const tag = game.choice === 'dare' ? 'DARE' : 'TRUTH'
      await messageService.send(roomId, `🎲 [${tag}] ${game.prompt}\n💬 Answer: ${trimmed}`)
      await gameService.action(roomId, game.id, 'complete')
      setAnswer('')
      toast.success('Answer sent to room chat!')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary/10 p-3">
        <div className="flex items-center gap-3">
          {current && <Avatar value={current.avatar ?? '🙂'} name={current.username} size={36} />}
          <div className="text-sm">
            <div className="text-xs text-muted">Current player</div>
            <div className="font-semibold">{current ? (myTurn ? 'You' : current.username) : 'Waiting for server…'}</div>
          </div>
        </div>
        {game.turnNumber != null && (
          <div className="text-right text-xs text-muted">
            <div>Turn #{game.turnNumber}</div>
            <div>{game.completedTurns ?? 0} done · {game.skippedTurns ?? 0} skipped</div>
          </div>
        )}
      </div>
      <div className="grid min-h-36 place-items-center rounded-2xl border border-line bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-5 text-center">
        {game.prompt ? (
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">{game.choice}</div>
            <p className="text-lg font-medium leading-snug">{game.prompt}</p>
          </div>
        ) : myTurn ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">It's your turn — pick one</p>
            <div className="flex justify-center gap-3">
              <Button onClick={() => act('choose', 'truth')}>Truth</Button>
              <Button variant="secondary" onClick={() => act('choose', 'dare')}>Dare</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">{current?.username ?? 'The current player'} is choosing truth or dare…</p>
        )}
      </div>
      {game.prompt && myTurn && (
        <div className="space-y-2.5">
          <form onSubmit={submitAnswer} className="flex gap-2">
            <Input
              autoFocus
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={`Type your ${game.choice ?? 'answer'} to post in chat…`}
              disabled={submitting}
            />
            <Button type="submit" disabled={!answer.trim()} loading={submitting}>
              <Send className="h-4 w-4" /> Answer
            </Button>
          </form>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => act('complete')} disabled={submitting}>
              <Check className="h-4 w-4" /> Mark Done
            </Button>
            <Button variant="secondary" onClick={() => act('skip')} disabled={submitting}>
              <SkipForward className="h-4 w-4" /> Skip
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function Trivia({ game, roomId, me, canAdvance }: { game: GameState; roomId: string; me: string; canAdvance: boolean }) {
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => setPicked(null), [game.question?.text, game.questionIndex])
  const q = game.question
  const alreadyAnswered = picked !== null || (game.answeredUserIds?.includes(me) ?? false)

  const answer = (i: number) => {
    if (alreadyAnswered) return
    setPicked(i)
    gameService.action(roomId, game.id, 'answer', i).catch((e) => { setPicked(null); toast.error(errorMessage(e)) })
  }

  const last = game.lastRoundResult
  const myLast = last?.playerAnswers?.[me]

  return (
    <div className="space-y-4">
      {last && (
        <div
          className={cn(
            'rounded-xl border px-3 py-2.5 text-xs',
            myLast?.isCorrect
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-line bg-surface-2 text-muted',
          )}
        >
          <span className="font-semibold">Round {last.round} answer:</span> {last.correctAnswer}
          {myLast ? (myLast.isCorrect ? ' — You got it right! +1' : ' — Not quite!') : ''}
        </div>
      )}
      {!q ? (
        <p className="text-sm text-muted">Waiting for the next question…</p>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{game.questionIndex != null ? `Question ${game.questionIndex + 1}${game.totalQuestions ? ` / ${game.totalQuestions}` : ''}` : 'Question'}</span>
            {game.deadline ? <Countdown deadline={game.deadline} /> : null}
          </div>
          <div className="rounded-2xl border border-line bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-5 text-lg font-medium leading-snug">{q.text}</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.slice(0, 4).map((o, i) => {
              const revealed = game.correctIndex != null
              return (
                <button key={i} onClick={() => answer(i)} disabled={alreadyAnswered || revealed}
                  className={cn('rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors',
                    revealed && i === game.correctIndex ? 'border-emerald-400 bg-emerald-400/15'
                      : picked === i ? 'border-primary bg-primary/15' : 'border-line bg-surface-2 hover:border-primary/50 disabled:opacity-70')}>
                  <span className="mr-2 text-muted">{'ABCD'[i]}</span>{o}
                </button>
              )
            })}
          </div>
          {alreadyAnswered && (
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span>Answer submitted! Waiting for other online players…</span>
              {canAdvance && (
                <Button size="sm" variant="secondary" onClick={() => run(gameService.action(roomId, game.id, 'next'))}>
                  Next <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function GamesPanel({ open, roomId, onClose }: { open: boolean; roomId: string; onClose: () => void }) {
  const game = useChatStore((s) => s.games[roomId]) ?? null
  const activeRoom = useChatStore((s) => s.activeRoom)
  const members = useChatStore((s) => s.members[roomId]) ?? []
  const me = useAuthStore((s) => s.user)!
  const [starter, setStarter] = useState<string>('')
  const [busy, setBusy] = useState(false)

  const start = async (type: GameType) => {
    setBusy(true)
    await run(gameService.start(roomId, type, type === 'truth-or-dare' ? starter || undefined : undefined))
    setBusy(false)
  }
  const active = game && game.status === 'active'
  const canControl = Boolean(game && (game.startedBy === me.id || activeRoom?.adminId === me.id))

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Games" description="Play together in this room." className="max-w-lg">
      {active ? (
        <div className="space-y-4">
          {game.type === 'truth-or-dare' ? (
            <TruthOrDare game={game} roomId={roomId} me={me.id} />
          ) : (
            <Trivia game={game} roomId={roomId} me={me.id} canAdvance={canControl} />
          )}
          <Leaderboard game={game} />
          {canControl && (
            <Button variant="danger" size="sm" onClick={() => run(gameService.end(roomId, game.id))}>
              <Square className="h-3.5 w-3.5" /> End game
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {game?.status === 'finished' && (
            <>
              {game.lastRoundResult && (
                <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs text-muted">
                  <span className="font-semibold">Final round answer:</span> {game.lastRoundResult.correctAnswer}
                </div>
              )}
              <Leaderboard game={game} />
            </>
          )}
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="mb-1 flex items-center gap-2 font-semibold"><Dices className="h-4 w-4 text-accent" /> Truth or Dare</div>
            <p className="mb-3 text-xs text-muted">Prompts are generated by the server. Answer directly in the game to post to chat.</p>
            <select value={starter} onChange={(e) => setStarter(e.target.value)} className="mb-3 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm">
              <option value="">Random player</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.username}</option>)}
            </select>
            <Button onClick={() => start('truth-or-dare')} loading={busy}><Play className="h-4 w-4" /> Start game</Button>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="mb-1 flex items-center gap-2 font-semibold"><HelpCircle className="h-4 w-4 text-accent" /> Quick Trivia</div>
            <p className="mb-3 text-xs text-muted">Questions and scoring come from the server.</p>
            <Button onClick={() => start('trivia')} loading={busy}><Play className="h-4 w-4" /> Start game</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
