import { useState } from 'react'
import { MessageCircleHeart, LogIn, Plus } from 'lucide-react'
import { Sidebar } from '@/components/layout/Sidebar'
import { Drawer } from '@/components/layout/Drawer'
import { ConnectionBanner } from '@/components/layout/ConnectionBanner'
import { MembersPanel } from '@/components/members/MembersPanel'
import { ChatHeader } from '@/components/chat/ChatHeader'
import { MessageList } from '@/components/chat/MessageList'
import { Composer } from '@/components/chat/Composer'
import { GamesPanel } from '@/components/chat/GamesPanel'
import { CreateRoomModal } from '@/components/modals/CreateRoomModal'
import { JoinRoomModal } from '@/components/modals/JoinRoomModal'
import { SettingsModal } from '@/components/modals/SettingsModal'
import { PollModal } from '@/components/modals/PollModal'
import { Button } from '@/components/ui/Button'
import { useSocket } from '@/hooks/useSocket'
import { useRooms } from '@/hooks/useRooms'
import { useMessages } from '@/hooks/useMessages'
import { usePresence } from '@/hooks/usePresence'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import type { Room } from '@/types/room'

type ModalName = 'create' | 'join' | 'settings' | 'poll' | 'games' | null

export default function ChatPage() {
  useSocket()
  const user = useAuthStore((s) => s.user)!
  const logout = useAuthStore((s) => s.logout)
  const room = useChatStore((s) => s.activeRoom)
  const connection = useChatStore((s) => s.connection)
  const polls = useChatStore((s) => (room ? s.polls[room.code] : undefined)) ?? []
  const setReplyTo = useChatStore((s) => s.setReplyTo)
  const setEditing = useChatStore((s) => s.setEditing)
  const { enterRoom, createRoom, joinRoom } = useRooms()
  const { messages, status, error, reload, send, edit, remove, react } = useMessages(room?.code ?? null)
  const { typing } = usePresence(room?.code ?? null)
  const [modal, setModal] = useState<ModalName>(null)
  const [left, setLeft] = useState(false)
  const [right, setRight] = useState(false)

  const pick = (r: Room) => { enterRoom(r); setLeft(false) }
  const handleLogout = () => {
    setModal(null)
    useChatStore.getState().setActiveRoom(null)
    logout()
  }

  const sidebar = (
    <Sidebar
      onCreate={() => { setModal('create'); setLeft(false) }}
      onJoin={() => { setModal('join'); setLeft(false) }}
      onSettings={() => { setModal('settings'); setLeft(false) }}
      onSelect={pick}
    />
  )

  return (
    <div className="flex h-full flex-col">
      <ConnectionBanner />
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-72 shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>

        <main className="flex min-w-0 flex-1 flex-col bg-bg">
          {room ? (
            <>
              <ChatHeader room={room} onMenu={() => setLeft(true)} onMembers={() => setRight(true)} onPoll={() => setModal('poll')} onGames={() => setModal('games')} />
              <MessageList
                messages={messages}
                polls={polls}
                status={status}
                error={error}
                myId={user.id}
                onRetry={reload}
                onReply={(m) => setReplyTo(m)}
                onEdit={(m) => setEditing(m)}
                onDelete={(m) => remove(m.id)}
                onReact={(m, e) => react(m.id, e)}
              />
              <Composer roomCode={room.code} disabled={connection !== 'connected'} typing={typing} onSend={send} onEdit={edit} />
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-6">
              <div className="max-w-sm space-y-4 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-400 to-violet-700 text-white shadow-xl shadow-violet-900/40">
                  <MessageCircleHeart className="h-8 w-8" />
                </div>
                <h1 className="text-xl font-semibold">Hey {user.username}, where to?</h1>
                <p className="text-sm text-muted">Create a room and share its code, or join one a friend invited you to.</p>
                <div className="flex justify-center gap-2">
                  <Button onClick={() => setModal('create')}><Plus className="h-4 w-4" /> Create room</Button>
                  <Button variant="secondary" onClick={() => setModal('join')}><LogIn className="h-4 w-4" /> Join room</Button>
                </div>
                <Button variant="ghost" className="lg:hidden" onClick={() => setLeft(true)}>Browse rooms</Button>
              </div>
            </div>
          )}
        </main>

        <aside className="hidden w-64 shrink-0 border-l border-line bg-surface xl:block">
          <MembersPanel />
        </aside>
      </div>

      <Drawer open={left} onClose={() => setLeft(false)} side="left">{sidebar}</Drawer>
      <Drawer open={right} onClose={() => setRight(false)} side="right"><MembersPanel /></Drawer>

      <CreateRoomModal open={modal === 'create'} onClose={() => setModal(null)} onCreate={createRoom} onEnter={enterRoom} />
      <JoinRoomModal open={modal === 'join'} onClose={() => setModal(null)} onJoin={joinRoom} />
      <SettingsModal open={modal === 'settings'} onClose={() => setModal(null)} onLogout={handleLogout} />
      {room && <PollModal open={modal === 'poll'} roomCode={room.code} onClose={() => setModal(null)} />}
      {room && <GamesPanel open={modal === 'games'} roomCode={room.code} onClose={() => setModal(null)} />}
    </div>
  )
}
