import { cn, gradientFor } from '@/lib/utils'

export function Avatar({
  value,
  name,
  size = 36,
  status,
  className,
}: {
  value: string
  name: string
  size?: number
  status?: 'online' | 'away' | 'offline'
  className?: string
}) {
  const isImg = /^(https?:|data:)/.test(value)
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      {isImg ? (
        <img src={value} alt={name} className="h-full w-full rounded-full object-cover" />
      ) : (
        <div
          className="grid h-full w-full place-items-center rounded-full"
          style={{ background: gradientFor(name), fontSize: size * 0.5 }}
          aria-label={name}
        >
          {value}
        </div>
      )}
      {status && (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface',
            status === 'online' ? 'bg-emerald-400' : status === 'away' ? 'bg-amber-400' : 'bg-zinc-500',
          )}
        />
      )}
    </div>
  )
}
