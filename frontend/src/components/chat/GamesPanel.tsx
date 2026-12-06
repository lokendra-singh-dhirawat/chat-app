import { useState } from 'react'
import { Check, ChevronRight, Dices, HelpCircle, Play, SkipForward, Square, Trophy } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { gameService } from '@/services/game.service'
import { errorMessage } from '@/services/api'
import { useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { avatarFor, cn } from '@/lib/utils'
import type { GameSession } from '@/types/game'

const run = (p: Promise<unknown>) => p.catch((e) => toast.error(errorMessage(e)))

function Leaderboard({ rows }: { rows: { userId: string; username: string; score: number }[] }) {
  if (rows.length === 0) return null
  const sorted = [...rows].sort((a, b) => b.score - a.score)
  return (
    <div className="rounded-2xl border border-line bg-surface-2 p-3">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"><Trophy className="h-3.5 w-3.5 text-amber-400" /> Leaderboard</div>
      <ul className="space-y-1">
        {sorted.map((r, i) => (
          <li key={r.userId} className="flex items-center gap-2 text-sm">
            <span className="w-4 text-xs text-muted">{i + 1}</span>
            <Avatar value={avatarFor(r.userId)} name={r.username} size={22} />
            <span className="flex-1 truncate">{r.username}</span>
            <span className="font-semibold tabular-nums">{r.score}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TruthOrDare({ game, me, isAdmin }: { game: GameSession; me: string; isAdmin: boolean }) {
  const t = game.truthOrDare!
  const myTurn = t.currentPlayerId === me
  const canResolve = myTurn || isAdmin
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl bg-primary/10 p-3">
        <Avatar value={avatarFor(t.currentPlayerId)} name={t.currentPlayerUsername} size={36} />
        <div className="text-sm">
          <div className="text-xs text-muted">Turn {t.turnNumber} · current player</div>
          <div className="font-semibold">{myTurn ? 'You' : t.currentPlayerUsername}</div>
        </div>
        <div className="ml-auto text-right text-xs text-muted">{t.completedTurns} done · {t.skippedTurns} skipped</div>
      </div>
      <div className="grid min-h-36 place-items-center rounded-2xl border border-line bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-5 text-center">
        {t.prompt ? (
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">{t.choice}</div>
            <p className="text-lg font-medium leading-snug">{t.prompt}</p>
          </div>
        ) : myTurn ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">It's your turn — pick one</p>
            <div className="flex justify-center gap-3">
              <Button onClick={() => run(gameService.choose(game.roomCode, game.id, 'truth'))}>Truth</Button>
              <Button variant="secondary" onClick={() => run(gameService.choose(game.roomCode, game.id, 'dare'))}>Dare</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">{t.currentPlayerUsername} is choosing truth or dare…</p>
        )}
      </div>
      {t.prompt && canResolve && (
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => run(gameService.complete(game.roomCode, game.id))}><Check className="h-4 w-4" /> Completed</Button>
          <Button variant="secondary" onClick={() => run(gameService.skip(game.roomCode, game.id))}><SkipForward className="h-4 w-4" /> Skip</Button>
        </div>
      )}
    </div>
  )
}

function Trivia({ game, me, canAdvance }: { game: GameSession; me: string; canAdvance: boolean }) {
  const t = game.trivia!
  const q = t.currentQuestion
  const [picked, setPicked] = useState<number | null>(null)
  const answered = t.answeredUserIds.includes(me)
  const last = t.lastRoundResult
  const answer = async (i: number) => {
    if (answered || picked !== null) return
    setPicked(i)
    try {
      await gameService.answer(game.roomCode, game.id, i)
    } catch (e) {
      setPicked(null)
      toast.error(errorMessage(e))
    }
  }
  // reset the local pick whenever the round changes
  const roundKey = `${game.id}:${t.currentRound}`
  const [seen, setSeen] = useState(roundKey)
  if (seen !== roundKey) {
    setSeen(roundKey)
    setPicked(null)
  }

  return (
    <div className="space-y-4">
      {last && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm">
          <div className="text-xs text-muted">Round {last.round} answer</div>
          <div className="font-semibold text-emerald-400">{last.correctAnswer}</div>
        </div>
      )}
      {q ? (
        <>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Round {t.currentRound} / {t.totalRounds} · {q.category}</span>
            <span>{t.answeredUserIds.length} answered</span>
          </div>
          <div className="rounded-2xl border border-line bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-5 text-lg font-medium leading-snug">{q.question}</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.slice(0, 4).map((o, i) => (
              <button key={i} onClick={() => answer(i)} disabled={answered || picked !== null}
                className={cn('rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors',
                  picked === i ? 'border-primary bg-primary/15' : 'border-line bg-surface-2 hover:border-primary/50 disabled:opacity-60')}>
                <span className="mr-2 text-muted">{'ABCD'[i]}</span>{o}
              </button>
            ))}
          </div>
          {(answered || picked !== null) && <p className="text-xs text-muted">Answer locked in — waiting for the others…</p>}
          {canAdvance && (
            <Button variant="secondary" size="sm" onClick={() => run(gameService.next(game.roomCode, game.id))}>
              <ChevronRight className="h-4 w-4" /> Reveal &amp; next round
            </Button>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">Waiting for the next question…</p>
      )}
    </div>
  )
}

export function GamesPanel({ open, roomCode, onClose }: { open: boolean; roomCode: string; onClose: () => void }) {
  const game = useChatStore((s) => s.games[roomCode]) ?? null
  const adminId = useChatStore((s) => s.activeRoom?.adminId)
  const me = useAuthStore((s) => s.user)!
  const [rounds, setRounds] = useState(5)
  const [busy, setBusy] = useState(false)

  const start = async (type: 'truth_or_dare' | 'trivia') => {
    setBusy(true)
    await run(gameService.start(roomCode, type, rounds))
    setBusy(false)
  }
  const active = game && game.status === 'active' ? game : null
  const isAdmin = adminId === me.id
  const canEnd = !!active && (active.startedBy === me.id || isAdmin)
  const finished = game && game.status === 'ended' ? game : null

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Games" description="Play together in this room." className="max-w-lg">
      {active ? (
        <div className="space-y-4">
          {active.type === 'truth_or_dare' ? (
            <TruthOrDare game={active} me={me.id} isAdmin={isAdmin} />
          ) : (
            <>
              <Trivia game={active} me={me.id} canAdvance={canEnd} />
              <Leaderboard rows={active.trivia!.scores} />
            </>
          )}
          {canEnd && <Button variant="danger" size="sm" onClick={() => run(gameService.end(roomCode, active.id))}><Square className="h-3.5 w-3.5" /> End game</Button>}
        </div>
      ) : (
        <div className="space-y-4">
          {finished && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Last game finished{finished.type === 'trivia' ? ' — final scores' : ''}</p>
              {finished.type === 'trivia' && <Leaderboard rows={finished.trivia!.scores} />}
              {finished.type === 'truth_or_dare' && <p className="text-xs text-muted">{finished.truthOrDare!.completedTurns} turns completed, {finished.truthOrDare!.skippedTurns} skipped.</p>}
            </div>
          )}
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="mb-1 flex items-center gap-2 font-semibold"><Dices className="h-4 w-4 text-accent" /> Truth or Dare</div>
            <p className="mb-3 text-xs text-muted">The server picks the players and prompts.</p>
            <Button onClick={() => start('truth_or_dare')} loading={busy}><Play className="h-4 w-4" /> Start game</Button>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="mb-1 flex items-center gap-2 font-semibold"><HelpCircle className="h-4 w-4 text-accent" /> Quick Trivia</div>
            <p className="mb-3 text-xs text-muted">Questions and scoring come from the server.</p>
            <div className="flex items-center gap-3">
              <select aria-label="Rounds" value={rounds} onChange={(e) => setRounds(Number(e.target.value))} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm">
                {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n} rounds</option>)}
              </select>
              <Button onClick={() => start('trivia')} loading={busy}><Play className="h-4 w-4" /> Start game</Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
