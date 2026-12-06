import { BarChart3, Copy, Gamepad2, Menu, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import type { Room } from '@/types/room'

interface Props {
  room: Room
  onMenu: () => void
  onMembers: () => void
  onPoll: () => void
  onGames: () => void
}

export function copyCode(code: string) {
  navigator.clipboard.writeText(code).then(() => toast.success('Invitation code copied'), () => toast.error('Could not copy — select it manually'))
}

export function ChatHeader({ room, onMenu, onMembers, onPoll, onGames }: Props) {
  return (
    <header className="flex items-center gap-3 border-b border-line bg-surface/60 px-3 py-3 backdrop-blur sm:px-5">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open rooms">
        <Menu className="h-5 w-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold leading-tight"># {room.name}</h1>
        {room.description && <p className="truncate text-xs text-muted">{room.description}</p>}
      </div>
      {room.code && (
        <button
          onClick={() => copyCode(room.code)}
          title="Copy invitation code"
          className="hidden items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-xs transition-colors hover:bg-surface-3 sm:flex"
        >
          <span className="text-muted">Code</span>
          <span className="font-mono text-sm font-semibold tracking-widest">{room.code}</span>
          <Copy className="h-3.5 w-3.5 text-accent" />
        </button>
      )}
      <Button variant="ghost" size="icon" onClick={onPoll} aria-label="Create poll" title="Create poll"><BarChart3 className="h-5 w-5" /></Button>
      <Button variant="ghost" size="icon" onClick={onGames} aria-label="Games" title="Games"><Gamepad2 className="h-5 w-5" /></Button>
      <Button variant="ghost" size="icon" className="xl:hidden" onClick={onMembers} aria-label="Members"><Users className="h-5 w-5" /></Button>
    </header>
  )
}
