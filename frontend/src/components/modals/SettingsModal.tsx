import { useState } from 'react'
import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { Field, Input } from '@/components/ui/Input'
import { userService } from '@/services/user.service'
import { errorMessage } from '@/services/api'
import { useAuthStore, type Theme } from '@/store/authStore'
import { validateUsername } from '@/pages/WelcomePage'
import { cn } from '@/lib/utils'

const THEMES: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'system', label: 'System', icon: Monitor },
]

export function SettingsModal({ open, onClose, onLogout }: { open: boolean; onClose: () => void; onLogout: () => void }) {
  const { user, setUser, theme, setTheme, soundEnabled, setSound } = useAuthStore()
  const [name, setName] = useState(user?.username ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  if (!user) return null

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const v = validateUsername(name)
    if (v) return setError(v)
    if (name.trim() === user.username) return
    setLoading(true)
    setError('')
    try {
      setUser(await userService.updateUsername(user, name.trim()))
      toast.success('Username updated')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Settings">
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Avatar value={user.avatar} name={user.username} size={52} />
          <div>
            <div className="font-semibold">{user.username}</div>
            <div className="text-xs text-muted">Avatar is stored on this device only</div>
          </div>
        </div>

        <form onSubmit={save} className="space-y-2">
          <Field label="Change username" error={error || undefined}>
            <div className="flex gap-2">
              <Input value={name} maxLength={32} invalid={!!error} onChange={(e) => { setName(e.target.value); setError('') }} />
              <Button type="submit" variant="secondary" loading={loading}>Save</Button>
            </div>
          </Field>
        </form>

        <div className="space-y-2">
          <span className="text-xs font-medium text-muted">Theme</span>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map((t) => (
              <button key={t.id} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id}
                className={cn('flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition-colors', theme === t.id ? 'border-primary bg-primary/15' : 'border-line bg-surface-2 hover:bg-surface-3')}>
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2 p-3">
          <span>
            <span className="block text-sm font-medium">Sound notifications</span>
            <span className="block text-xs text-muted">Play a tone for new messages from others</span>
          </span>
          <input type="checkbox" checked={soundEnabled} onChange={(e) => setSound(e.target.checked)} className="h-4 w-4 accent-violet-500" />
        </label>

        <Button variant="danger" className="w-full" onClick={onLogout}><LogOut className="h-4 w-4" /> Leave VibeChat</Button>
      </div>
    </Modal>
  )
}
