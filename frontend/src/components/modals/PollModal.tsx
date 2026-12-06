import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { pollService } from '@/services/poll.service'
import { errorMessage } from '@/services/api'
import { toast } from 'sonner'

const MAX = 10

export function PollModal({ open, roomCode, onClose }: { open: boolean; roomCode: string; onClose: () => void }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const close = (o: boolean) => {
    if (o) return
    onClose()
    setQuestion(''); setOptions(['', '']); setError('')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const opts = options.map((o) => o.trim()).filter(Boolean)
    if (question.trim().length < 3) return setError('Ask a question (at least 3 characters)')
    if (opts.length < 2) return setError('Add at least two options')
    if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return setError('Options must be different')
    setLoading(true)
    setError('')
    try {
      await pollService.create(roomCode, question.trim(), opts)
      toast.success('Poll created')
      close(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={close} title="Create a poll" description="Let the room decide.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Question">
          <Input autoFocus value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} placeholder="Pizza or tacos?" />
        </Field>
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted">Options</span>
          {options.map((o, i) => (
            <div key={i} className="flex gap-2">
              <Input value={o} maxLength={60} placeholder={`Option ${i + 1}`} onChange={(e) => setOptions((p) => p.map((x, j) => (j === i ? e.target.value : x)))} />
              {options.length > 2 && (
                <Button type="button" variant="ghost" size="icon" aria-label="Remove option" onClick={() => setOptions((p) => p.filter((_, j) => j !== i))}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          {options.length < MAX && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setOptions((p) => [...p, ''])}>
              <Plus className="h-4 w-4" /> Add option
            </Button>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" loading={loading}>Submit poll</Button>
      </form>
    </Modal>
  )
}
