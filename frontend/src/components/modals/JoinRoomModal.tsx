import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { errorMessage } from '@/services/api'
import { ROOM_CODE_RE } from '@/lib/utils'

export function JoinRoomModal({ open, onClose, onJoin }: { open: boolean; onClose: () => void; onJoin: (code: string) => Promise<unknown> }) {
  const [code, setCode] = useState('')
  const [touched, setTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const invalid = touched && !ROOM_CODE_RE.test(code) ? 'Enter the 6-character code (letters and numbers)' : ''

  const close = (o: boolean) => {
    if (o) return
    onClose()
    setCode(''); setTouched(false); setError('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!ROOM_CODE_RE.test(code)) return
    setLoading(true)
    setError('')
    try {
      await onJoin(code)
      close(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={close} title="Join a room" description="Enter the invitation code you were given.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Room code" error={invalid || error || undefined}>
          <Input
            autoFocus
            value={code}
            maxLength={6}
            invalid={!!(invalid || error)}
            onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError('') }}
            placeholder="ABC123"
            className="h-14 text-center font-mono text-2xl font-bold uppercase tracking-[.4em]"
          />
        </Field>
        <Button type="submit" className="w-full" loading={loading}>Join room</Button>
      </form>
    </Modal>
  )
}
