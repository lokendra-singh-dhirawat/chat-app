import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const formatTime = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export const formatDay = (iso: string) => {
  const d = new Date(iso)
  const today = new Date()
  const y = new Date()
  y.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

export const AVATARS = ['🦊', '🐼', '🐙', '🦄', '🐸', '🦁', '🐧', '🐯', '🦉', '🐳', '👾', '🤖']

export const ROOM_CODE_RE = /^[A-Za-z0-9]{6}$/

/** deterministic gradient from a string */
export function gradientFor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360
  const a = 250 + (h % 60)
  return `linear-gradient(135deg, hsl(${a} 70% 55%), hsl(${(a + 40) % 360} 70% 40%))`
}

/** Others' avatars are derived from their id (the backend stores none). */
export function avatarFor(id: string) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return AVATARS[h % AVATARS.length]
}
