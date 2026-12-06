import { MessageCircleHeart } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Logo({ size = 32, withText = true, className }: { size?: number; withText?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        className="grid place-items-center rounded-xl bg-gradient-to-br from-violet-400 to-violet-700 text-white shadow-lg shadow-violet-900/40"
        style={{ width: size, height: size }}
      >
        <MessageCircleHeart style={{ width: size * 0.56, height: size * 0.56 }} />
      </div>
      {withText && <span className="text-lg font-bold tracking-tight">VibeChat</span>}
    </div>
  )
}
