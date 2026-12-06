import { useEffect, useRef, useState } from 'react'
import { Check, Pencil, Reply, Send, Smile, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmojiPicker } from './EmojiPicker'
import { TypingIndicator } from './TypingIndicator'
import { useTypingEmitter } from '@/hooks/usePresence'
import { useChatStore } from '@/store/chatStore'

interface Props {
  roomCode: string
  disabled: boolean
  typing: { id: string; username: string }[]
  onSend: (content: string, replyToId?: string) => Promise<unknown>
  onEdit: (id: string, content: string) => unknown
}

export function Composer({ roomCode, disabled, typing, onSend, onEdit }: Props) {
  const replyTo = useChatStore((s) => s.replyTo)
  const editing = useChatStore((s) => s.editing)
  const setReplyTo = useChatStore((s) => s.setReplyTo)
  const setEditing = useChatStore((s) => s.setEditing)
  const [text, setText] = useState('')
  const [emoji, setEmoji] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  const { ping, stop } = useTypingEmitter(roomCode)

  useEffect(() => {
    if (editing) setText(editing.content)
    ta.current?.focus()
  }, [editing, replyTo])

  useEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }, [text])

  const submit = async () => {
    const content = text.trim()
    if (!content || disabled) return
    stop()
    // Clear immediately so fast typing is never lost; restore the draft only if the server rejects it.
    const draft = text
    const editTarget = editing
    const replyTarget = replyTo
    setText('')
    setEditing(null)
    setReplyTo(null)
    try {
      if (editTarget) await onEdit(editTarget.id, content)
      else await onSend(content, replyTarget?.id)
    } catch {
      // error toast already shown by the hook
      setText((cur) => cur || draft)
      if (editTarget) setEditing(editTarget)
      else if (replyTarget) setReplyTo(replyTarget)
    } finally {
      ta.current?.focus()
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void submit()
    } else if (e.key === 'Escape') {
      if (editing) {
        setEditing(null)
        setText('')
      }
      setReplyTo(null)
    }
  }

  const insert = (e: string) => {
    const el = ta.current
    if (!el) return setText((t) => t + e)
    const { selectionStart: s, selectionEnd: en } = el
    setText(text.slice(0, s) + e + text.slice(en))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + e.length, s + e.length)
    })
  }

  const banner = editing ? { icon: Pencil, label: 'Editing message', body: editing.content } : replyTo ? { icon: Reply, label: `Replying to ${replyTo.senderUsername}`, body: replyTo.content } : null

  return (
    <div className="px-4 pb-4">
      <TypingIndicator users={typing} />
      <div className="rounded-2xl border border-line bg-surface-2 transition-colors focus-within:border-primary/60">
        {banner && (
          <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs">
            <banner.icon className="h-3.5 w-3.5 text-accent" />
            <span className="font-medium">{banner.label}</span>
            <span className="min-w-0 flex-1 truncate text-muted">{banner.body}</span>
            <button
              onClick={() => {
                setReplyTo(null)
                if (editing) {
                  setEditing(null)
                  setText('')
                }
              }}
              className="rounded p-0.5 text-muted hover:text-fg"
              aria-label="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="relative flex items-end gap-1 p-2">
          <textarea
            ref={ta}
            rows={1}
            value={text}
            disabled={disabled}
            maxLength={2000}
            placeholder={disabled ? 'Reconnecting…' : 'Message the room — Enter to send, Shift+Enter for a new line'}
            onChange={(e) => {
              setText(e.target.value)
              if (e.target.value && !editing) ping()
            }}
            onKeyDown={onKeyDown}
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm placeholder:text-muted/70 focus:outline-none disabled:opacity-60"
          />
          <div className="relative">
            <Button variant="ghost" size="icon" type="button" onClick={() => setEmoji((v) => !v)} aria-label="Emoji picker">
              <Smile className="h-5 w-5" />
            </Button>
            {emoji && <EmojiPicker onPick={insert} onClose={() => setEmoji(false)} />}
          </div>
          <Button size="icon" onClick={submit} disabled={!text.trim() || disabled} aria-label={editing ? 'Save edit' : 'Send message'}>
            {editing ? <Check className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  )
}
