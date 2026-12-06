import { useEffect, useRef } from 'react'

const GROUPS: Record<string, string[]> = {
  Smileys: '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 🤔 🤨 😐 🙄 😏 😬 😴 😢 😭 😤 😡 🥺 😱 🤯 🫡 🤗 🤭 😈'.split(' '),
  Gestures: '👍 👎 👏 🙌 🙏 🤝 💪 👀 👋 🤞 ✌️ 🤘 👌 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 💯 🔥 ✨ 🎉 🎊 ⭐ ⚡ 💥'.split(' '),
  Things: '🎮 🎵 🎧 🍕 🍔 🍟 🍿 🍩 ☕ 🍺 🚀 🌈 🌙 ☀️ 🌸 🐶 🐱 🦊 🐼 🦄 🏆 💡 📌 💬 ✅ ❌ ❓ ❗'.split(' '),
}

export function EmojiPicker({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])

  return (
    <div ref={ref} className="animate-pop absolute bottom-full right-0 z-30 mb-2 max-h-72 w-72 overflow-y-auto rounded-2xl border border-line bg-surface p-3 shadow-2xl">
      {Object.entries(GROUPS).map(([name, list]) => (
        <div key={name} className="mb-2 last:mb-0">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{name}</div>
          <div className="grid grid-cols-8 gap-0.5">
            {list.map((e) => (
              <button key={e} type="button" onClick={() => onPick(e)} className="grid h-8 w-8 place-items-center rounded-lg text-lg transition-transform hover:scale-125 hover:bg-surface-2">
                {e}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
