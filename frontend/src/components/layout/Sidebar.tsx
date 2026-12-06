import { Hash, Lock, LogIn, Plus, Settings } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { ConnectionDot } from './ConnectionBanner'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import type { Room } from '@/types/room'
import { cn } from '@/lib/utils'

interface Props {
  onCreate: () => void
  onJoin: () => void
  onSettings: () => void
  onSelect: (r: Room) => void
  onJoinAvailable: (r: Room) => void
}

function RoomRow({ room, active, onClick }: { room: Room; active?: boolean; onClick: () => void }) {
  const Icon = room.isPrivate ? Lock : Hash
  return (
    <button
      onClick={onClick}
      className={cn(
        'group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors',
        active ? 'bg-primary/15 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', active && 'text-accent')} />
      <span className="truncate font-medium">{room.name}</span>
      {room.memberCount != null && <span className="ml-auto text-xs opacity-60">{room.memberCount}</span>}
    </button>
  )
}

export function Sidebar({ onCreate, onJoin, onSettings, onSelect, onJoinAvailable }: Props) {
  const user = useAuthStore((s) => s.user)!
  const recent = useAuthStore((s) => s.recentRooms)
  const available = useChatStore((s) => s.availableRooms)
  const activeId = useChatStore((s) => s.activeRoomId)
  const discover = available.filter((r) => !r.isPrivate && !recent.some((x) => x.id === r.id))

  return (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-3">
        <Logo />
      </div>

      <div className="grid grid-cols-2 gap-2 px-4">
        <Button size="sm" onClick={onCreate}>
          <Plus className="h-4 w-4" /> Create
        </Button>
        <Button size="sm" variant="secondary" onClick={onJoin}>
          <LogIn className="h-4 w-4" /> Join
        </Button>
      </div>

      <nav className="mt-5 flex-1 space-y-5 overflow-y-auto px-2 pb-3" aria-label="Rooms">
        <section>
          <h2 className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Recent rooms</h2>
          {recent.length === 0 ? (
            <p className="px-3 text-xs text-muted">Nothing yet — create a room or join with a code.</p>
          ) : (
            recent.map((r) => <RoomRow key={r.id} room={r} active={r.id === activeId} onClick={() => onSelect(r)} />)
          )}
        </section>
        {discover.length > 0 && (
          <section>
            <h2 className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Available rooms</h2>
            {discover.map((r) => (
              <RoomRow key={r.id} room={r} onClick={() => onJoinAvailable(r)} />
            ))}
          </section>
        )}
      </nav>

      <div className="flex items-center gap-3 border-t border-line p-3">
        <Avatar value={user.avatar} name={user.username} size={36} status="online" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{user.username}</div>
          <ConnectionDot />
        </div>
        <Button variant="ghost" size="icon" onClick={onSettings} aria-label="Settings">
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
