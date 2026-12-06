import { Loader2, WifiOff } from 'lucide-react'
import { useChatStore } from '@/store/chatStore'

export function ConnectionBanner() {
  const status = useChatStore((s) => s.connection)
  if (status === 'connected') return null
  const reconnecting = status === 'reconnecting' || status === 'connecting'
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium ${
        reconnecting ? 'bg-amber-500/15 text-amber-300' : 'bg-danger/15 text-danger'
      }`}
    >
      {reconnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <WifiOff className="h-3.5 w-3.5" />}
      {status === 'connecting'
        ? 'Connecting to VibeChat server…'
        : reconnecting
          ? 'Connection lost — reconnecting…'
          : 'Disconnected from the server. Messages cannot be sent or received.'}
    </div>
  )
}

export function ConnectionDot({ className = '' }: { className?: string }) {
  const status = useChatStore((s) => s.connection)
  const color = status === 'connected' ? 'bg-emerald-400' : status === 'disconnected' ? 'bg-danger' : 'bg-amber-400 animate-pulse'
  const label = status === 'connected' ? 'Connected' : status === 'disconnected' ? 'Offline' : 'Reconnecting'
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-muted ${className}`}>
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  )
}
