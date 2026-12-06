import { Crown, Hash, Users } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { avatarFor } from '@/lib/utils'
import { Skeleton } from '@/components/ui/Skeleton'
import { usePresence } from '@/hooks/usePresence'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'

export function MembersPanel() {
  const room = useChatStore((s) => s.activeRoom)
  const me = useAuthStore((s) => s.user)
  const { members } = usePresence(room?.code ?? null)
  const loaded = useChatStore((s) => (room ? s.historyStatus[room.code] : undefined))

  if (!room) return <div className="p-4 text-sm text-muted">Select a room to see its members.</div>

  const online = members.filter((m) => m.isOnline)
  const offline = members.filter((m) => !m.isOnline)

  const Row = ({ m }: { m: (typeof members)[number] }) => (
    <li className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2">
      <Avatar value={m.id === me?.id && me.avatar ? me.avatar : avatarFor(m.id)} name={m.username} size={32} status={m.isOnline ? 'online' : 'offline'} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{m.username}</span>
          {m.id === me?.id && <span className="text-xs text-muted">(you)</span>}
          {m.isAdmin && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-label="Admin" />}
        </div>
        <div className="text-xs text-muted">{m.isOnline ? 'Online' : 'Offline'}</div>
      </div>
    </li>
  )

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-accent" /> Members
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{members.length || room.memberCount || 0}</span>
        </h2>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {loaded === 'loading' && members.length === 0 ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : members.length === 0 ? (
          <p className="px-2 text-sm text-muted">No member data from the server yet.</p>
        ) : (
          <>
            <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Online — {online.length}</h3>
            <ul>{online.map((m) => <Row key={m.id} m={m} />)}</ul>
            {offline.length > 0 && (
              <>
                <h3 className="px-2 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">Offline — {offline.length}</h3>
                <ul className="opacity-60">{offline.map((m) => <Row key={m.id} m={m} />)}</ul>
              </>
            )}
          </>
        )}
      </div>
      <div className="space-y-2 border-t border-line p-4 text-sm">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Room info</h3>
        <div className="flex items-center gap-2 font-medium">
          <Hash className="h-4 w-4 text-accent" />
          {room.name}
        </div>
        {room.description && <p className="text-xs leading-relaxed text-muted">{room.description}</p>}
        <div className="text-xs text-muted">Invite code <span className="font-mono font-semibold tracking-widest">{room.code}</span></div>
      </div>
    </div>
  )
}
