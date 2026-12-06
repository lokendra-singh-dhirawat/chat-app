import { useEffect, useRef, useState } from 'react'
import { Copy, Pencil, Reply, SmilePlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '@/components/ui/Avatar'
import { avatarFor, cn, formatTime } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import type { Message } from '@/types/message'

const QUICK = ['👍', '❤️', '😂', '🎉', '😮', '🙏']

interface Props {
  message: Message
  mine: boolean
  grouped: boolean
  myId: string
  onReply: (m: Message) => void
  onEdit: (m: Message) => void
  replyPreview?: { username: string; content: string } | null
  onDelete: (m: Message) => void
  onReact: (m: Message, emoji: string) => void
}

export function SystemMessage({ message }: { message: Message }) {
  return (
    <div className="animate-pop my-2 flex justify-center">
      <span className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">{message.content}</span>
    </div>
  )
}

export function MessageItem({ message: m, mine, grouped, myId, replyPreview, onReply, onEdit, onDelete, onReact }: Props) {
  const myAvatar = useAuthStore((s) => s.user?.avatar)
  const avatar = mine && myAvatar ? myAvatar : avatarFor(m.senderId)
  const [picker, setPicker] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('click', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key)
    }
  }, [menu])

  const copy = () => navigator.clipboard.writeText(m.content).then(() => toast.success('Message copied'), () => toast.error('Copy failed'))

  const actions = [
    { label: 'Reply', icon: Reply, run: () => onReply(m) },
    { label: 'Copy text', icon: Copy, run: copy },
    ...(mine
      ? [
          { label: 'Edit', icon: Pencil, run: () => onEdit(m) },
          { label: 'Delete', icon: Trash2, run: () => onDelete(m), danger: true },
        ]
      : []),
  ]

  const reactions = Object.entries(m.reactions).filter(([, u]) => u.length > 0)

  return (
    <div
      className={cn('group relative flex gap-3 px-2 py-0.5', mine && 'flex-row-reverse', grouped ? 'mt-0' : 'mt-3')}
      onContextMenu={(e) => {
        e.preventDefault()
        setMenu({ x: Math.min(e.clientX, window.innerWidth - 180), y: Math.min(e.clientY, window.innerHeight - 200) })
      }}
    >
      <div className="w-9 shrink-0">{!grouped && <Avatar value={avatar} name={m.senderUsername} size={36} />}</div>

      <div className={cn('flex min-w-0 max-w-[78%] flex-col', mine ? 'items-end' : 'items-start')}>
        {!grouped && (
          <div className={cn('mb-1 flex items-baseline gap-2 px-1', mine && 'flex-row-reverse')}>
            <span className="text-sm font-semibold">{mine ? 'You' : m.senderUsername}</span>
            <time className="text-[11px] text-muted" dateTime={m.timestamp}>{formatTime(m.timestamp)}</time>
          </div>
        )}

        <div className="relative">
          <div
            className={cn(
              'animate-pop whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm',
              mine ? 'rounded-tr-md bg-bubble-me text-bubble-me-fg' : 'rounded-tl-md border border-line bg-surface-2',
            )}
          >
            {m.replyTo && (replyPreview ? (
              <div className={cn('mb-1.5 border-l-2 pl-2 text-xs', mine ? 'border-white/50 text-white/75' : 'border-primary text-muted')}>
                <div className="font-semibold">{replyPreview.username}</div>
                <div className="line-clamp-2">{replyPreview.content}</div>
              </div>
            ) : (
              <div className={cn('mb-1.5 border-l-2 pl-2 text-xs italic', mine ? 'border-white/50 text-white/75' : 'border-primary text-muted')}>Original message unavailable</div>
            ))}
            {m.content}
            {m.editedAt && <span className="ml-1.5 text-[10px] opacity-60">(edited)</span>}
          </div>

          {/* hover toolbar */}
          <div
            className={cn(
              'absolute -top-4 z-10 flex items-center gap-0.5 rounded-xl border border-line bg-surface p-0.5 opacity-0 shadow-lg transition-opacity focus-within:opacity-100 group-hover:opacity-100',
              mine ? 'right-2' : 'left-2',
            )}
          >
            <ToolbarBtn label="React" onClick={() => setPicker((v) => !v)}><SmilePlus className="h-3.5 w-3.5" /></ToolbarBtn>
            <ToolbarBtn label="Reply" onClick={() => onReply(m)}><Reply className="h-3.5 w-3.5" /></ToolbarBtn>
            {mine && <ToolbarBtn label="Edit" onClick={() => onEdit(m)}><Pencil className="h-3.5 w-3.5" /></ToolbarBtn>}
            {mine && <ToolbarBtn label="Delete" danger onClick={() => onDelete(m)}><Trash2 className="h-3.5 w-3.5" /></ToolbarBtn>}
            {picker && (
              <div className="animate-pop absolute -top-10 left-0 flex gap-0.5 rounded-xl border border-line bg-surface p-1 shadow-xl">
                {QUICK.map((e) => (
                  <button
                    key={e}
                    onClick={() => {
                      onReact(m, e)
                      setPicker(false)
                    }}
                    className="grid h-8 w-8 place-items-center rounded-lg text-lg transition-transform hover:scale-125 hover:bg-surface-2"
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {reactions.length > 0 && (
          <div className={cn('mt-1 flex flex-wrap gap-1', mine && 'justify-end')}>
            {reactions.map(([emoji, users]) => {
              const reacted = users.includes(myId)
              return (
                <button
                  key={emoji}
                  onClick={() => onReact(m, emoji)}
                  className={cn(
                    'flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors',
                    reacted ? 'border-primary/60 bg-primary/15' : 'border-line bg-surface-2 hover:bg-surface-3',
                  )}
                >
                  <span>{emoji}</span>
                  <span className="font-medium">{users.length}</span>
                </button>
              )
            })}
          </div>
        )}
        {grouped && <time className="sr-only">{formatTime(m.timestamp)}</time>}
      </div>

      {menu && (
        <div
          ref={menuRef}
          role="menu"
          style={{ left: menu.x, top: menu.y }}
          className="animate-pop fixed z-50 w-44 rounded-xl border border-line bg-surface p-1 shadow-2xl"
        >
          {actions.map((a) => (
            <button
              key={a.label}
              role="menuitem"
              onClick={() => a.run()}
              className={cn('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-surface-2', 'danger' in a && a.danger && 'text-danger')}
            >
              <a.icon className="h-4 w-4" /> {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function ToolbarBtn({ children, label, onClick, danger }: { children: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2', danger ? 'hover:text-danger' : 'hover:text-fg')}
    >
      {children}
    </button>
  )
}
