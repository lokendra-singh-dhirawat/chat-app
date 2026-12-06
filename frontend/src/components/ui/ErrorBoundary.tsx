import { Component, type ReactNode } from 'react'
import { Button } from './Button'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error('UI error boundary caught:', error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="grid h-full place-items-center p-6">
        <div className="max-w-sm space-y-3 text-center">
          <div className="text-4xl">💥</div>
          <h1 className="text-lg font-semibold">Something broke</h1>
          <p className="text-sm text-muted">{this.state.error.message}</p>
          <Button onClick={() => location.reload()}>Reload VibeChat</Button>
        </div>
      </div>
    )
  }
}
