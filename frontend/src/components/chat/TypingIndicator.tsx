export function TypingIndicator({ users }: { users: { id: string; username: string }[] }) {
  if (users.length === 0) return <div className="h-5" />
  const text =
    users.length === 1 ? `${users[0].username} is typing` : users.length === 2 ? `${users[0].username} and ${users[1].username} are typing` : 'Several people are typing'
  return (
    <div className="flex h-5 items-center gap-2 px-1 text-xs text-muted" aria-live="polite">
      <span className="flex gap-0.5">
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="typing-dot h-1.5 w-1.5 rounded-full bg-accent" />
      </span>
      {text}…
    </div>
  )
}
