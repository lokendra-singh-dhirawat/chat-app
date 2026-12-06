import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Textarea } from '@/components/ui/Input'
import { copyCode } from '@/components/chat/ChatHeader'
import { errorMessage } from '@/services/api'
import type { Room } from '@/types/room'

interface Props {
  open: boolean
  onClose: () => void
  onCreate: (i: { name: string; description: string; isPrivate: boolean }) => Promise<Room>
  onEnter: (r: Room) => void
}

export function CreateRoomModal({ open, onClose, onCreate, onEnter }: Props) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isPrivate, setPrivate] = useState(false)
  const [touched, setTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<Room | null>(null)

  const nameErr = touched && (name.trim().length < 2 ? 'Room name must be at least 2 characters' : name.length > 40 ? 'Max 40 characters' : '')

  const reset = (o: boolean) => {
    if (o) return
    onClose()
    setTimeout(() => {
      setName(''); setDescription(''); setPrivate(false); setTouched(false); setError(''); setCreated(null)
    }, 200)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (name.trim().length < 2) return
    setLoading(true)
    setError('')
    try {
      setCreated(await onCreate({ name: name.trim(), description: description.trim(), isPrivate }))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={reset} title={created ? 'Room created 🎉' : 'Create a room'} description={created ? 'Share this code so friends can join.' : 'Spin up a space for your people.'}>
      {created ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-primary/40 bg-primary/10 p-5 text-center">
            <div className="text-xs text-muted">Invitation code</div>
            <div className="mt-1 font-mono text-3xl font-bold tracking-[.35em]">{created.code || '—'}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => copyCode(created.code)} disabled={!created.code}><Copy className="h-4 w-4" /> Copy code</Button>
            <Button onClick={() => { onEnter(created); reset(false) }}><Check className="h-4 w-4" /> Enter room</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Room name" error={nameErr || undefined}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} invalid={!!nameErr} placeholder="Friday night squad" />
          </Field>
          <Field label="Description (optional)">
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={140} placeholder="What's this room about?" />
          </Field>
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2 p-3">
            <span>
              <span className="block text-sm font-medium">Private room</span>
              <span className="block text-xs text-muted">Hidden from the room list; join by code only.</span>
            </span>
            <input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} className="h-4 w-4 accent-violet-500" />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" loading={loading}>Create room</Button>
        </form>
      )}
    </Modal>
  )
}
