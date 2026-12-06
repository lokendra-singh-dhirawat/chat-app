import { useEffect, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Slide-over used for the sidebars on screens below the desktop breakpoints. */
export function Drawer({ open, onClose, side, children }: { open: boolean; onClose: () => void; side: 'left' | 'right'; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className={cn(
          'absolute top-0 h-full w-[18.5rem] max-w-[85vw] border-line bg-surface shadow-2xl',
          side === 'left' ? 'left-0 border-r [animation:slide-in-left_.2s_ease-out]' : 'right-0 border-l [animation:slide-in-right_.2s_ease-out]',
        )}
      >
        {children}
      </div>
    </div>
  )
}
