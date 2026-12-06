import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { useAuthStore } from '@/store/authStore'
import WelcomePage from '@/pages/WelcomePage'
import ChatPage from '@/pages/ChatPage'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'

function useTheme() {
  const theme = useAuthStore((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  return theme
}

export default function App() {
  const theme = useTheme()
  const user = useAuthStore((s) => s.user)
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/" element={user ? <Navigate to="/chat" replace /> : <WelcomePage />} />
        <Route path="/chat" element={user ? <ChatPage /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster
        position="top-right"
        theme={theme === 'system' ? 'system' : theme}
        toastOptions={{ style: { background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--fg)' } }}
      />
    </ErrorBoundary>
  )
}
