import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, AlertCircle } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { Input, Field } from '@/components/ui/Input'
import { userService } from '@/services/user.service'
import { errorMessage } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { AVATARS, cn } from '@/lib/utils'

const NAME_RE = /^[\w .-]+$/

export function validateUsername(v: string) {
  const t = v.trim()
  if (t.length < 2) return 'Username must be at least 2 characters'
  if (t.length > 32) return 'Username must be 32 characters or fewer'
  if (!NAME_RE.test(t)) return 'Use letters, numbers, spaces, . _ - only'
  return ''
}

export default function WelcomePage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const notice = useAuthStore((s) => s.notice)
  const [username, setUsername] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0])
  const [touched, setTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState('')

  const error = touched ? validateUsername(username) : ''

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (validateUsername(username)) return
    setLoading(true)
    setServerError('')
    try {
      const { user, token } = await userService.join(username.trim(), avatar)
      setSession(user, token)
      navigate('/chat')
    } catch (err) {
      setServerError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative grid min-h-full place-items-center overflow-hidden p-4">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-violet-600/25 blur-3xl [animation:float-a_14s_ease-in-out_infinite]" />
        <div className="absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/15 blur-3xl [animation:float-b_18s_ease-in-out_infinite]" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <Logo size={44} className="justify-center [&_span]:text-3xl" />
          <p className="mt-3 text-muted">Your people. Your conversations. Your vibe.</p>
        </div>

        <form onSubmit={submit} className="space-y-5 rounded-2xl border border-line bg-surface/80 p-6 shadow-2xl backdrop-blur-xl" noValidate>
          <Field label="Username" error={error}>
            <Input
              autoFocus
              value={username}
              maxLength={32}
              invalid={!!error}
              placeholder="What should we call you?"
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() => setTouched(true)}
            />
          </Field>

          <div className="space-y-2">
            <span className="text-xs font-medium text-muted">Pick an avatar</span>
            <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Avatar">
              {AVATARS.map((a) => (
                <button
                  type="button"
                  key={a}
                  role="radio"
                  aria-checked={avatar === a}
                  onClick={() => setAvatar(a)}
                  className={cn(
                    'grid aspect-square place-items-center rounded-xl border text-2xl transition-all hover:scale-105',
                    avatar === a ? 'border-primary bg-primary/15 ring-2 ring-primary/30' : 'border-line bg-surface-2',
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {(serverError || notice) && !loading && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {serverError || notice}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Join Chat <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
