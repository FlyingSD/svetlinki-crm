/**
 * ParentErrorBoundary Component
 * Error boundary for parent portal with dark Svetlinki theme
 * Mobile-first, friendly messaging, no technical details
 */

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw, Home, WifiOff } from 'lucide-react'
import SvetlinkiBackground from './SvetlinkiBackground'
import { logError } from '@/utils/errorTracker'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  isOfflineError: boolean
}

class ParentErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    isOfflineError: false,
  }

  public static getDerivedStateFromError(error: Error): Partial<State> {
    const message = error.message.toLowerCase()
    const isOfflineError =
      message.includes('network') ||
      message.includes('offline') ||
      message.includes('failed to fetch') ||
      !navigator.onLine

    return {
      hasError: true,
      error,
      isOfflineError,
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Parent Portal Error:', error, errorInfo)
    }
    void logError(
      error,
      {
        component: 'ParentErrorBoundary',
        page: window.location.pathname,
        additionalData: { componentStack: errorInfo.componentStack },
      },
      'error',
      'critical'
    )
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoBack = () => {
    // Try to go back, or go to parent home
    if (window.history.length > 1) {
      window.history.back()
    } else {
      window.location.href = '/parent'
    }
  }

  private handleGoHome = () => {
    window.location.href = '/parent'
  }

  public render() {
    if (this.state.hasError) {
      const { isOfflineError } = this.state

      return (
        <div className="h-dvh overflow-y-auto">
          <div className="min-h-full flex items-center justify-center p-4 relative">
            <SvetlinkiBackground showParticles={false} />

            <div className="max-w-sm w-full relative z-10">
              {/* Card */}
              <div className="relative rounded-3xl overflow-hidden animate-fade-in">
                {/* Left accent border */}
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-red-500 to-orange-500 z-10" />

                {/* Glass background */}
                <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
                <div className="absolute inset-0 bg-gradient-to-br from-black/20 via-black/10 to-transparent" />

                {/* Content */}
                <div className="relative p-8 text-center">
                  {/* Icon */}
                  <div className="relative w-20 h-20 mx-auto mb-6">
                    <div
                      className={`absolute inset-0 rounded-2xl blur-md opacity-60 ${
                        isOfflineError
                          ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                          : 'bg-gradient-to-br from-red-500 to-orange-500'
                      }`}
                    />
                    <div
                      className={`relative w-full h-full rounded-2xl flex items-center justify-center shadow-lg ${
                        isOfflineError
                          ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                          : 'bg-gradient-to-br from-red-500 to-orange-500'
                      }`}
                    >
                      {isOfflineError ? (
                        <WifiOff className="w-10 h-10 text-white" strokeWidth={2.5} />
                      ) : (
                        <AlertTriangle className="w-10 h-10 text-white" strokeWidth={2.5} />
                      )}
                    </div>
                  </div>

                  {/* Title */}
                  <h1
                    className="text-2xl font-extrabold text-white mb-3"
                    style={{
                      fontFamily: 'Nunito, sans-serif',
                      textShadow: '0 2px 10px rgba(0,0,0,0.5)',
                    }}
                  >
                    {isOfflineError ? 'Няма връзка' : 'Нещо се обърка'}
                  </h1>

                  {/* Message */}
                  <p
                    className="text-white/80 text-sm mb-8"
                    style={{
                      fontFamily: 'Quicksand, sans-serif',
                      fontWeight: 500,
                      textShadow: '0 1px 6px rgba(0,0,0,0.3)',
                    }}
                  >
                    {isOfflineError
                      ? 'Проверете интернет връзката и опитайте отново.'
                      : 'Възникна проблем. Моля опитайте отново.'}
                  </p>

                  {/* Actions */}
                  <div className="space-y-3">
                    {/* Primary action - Reload */}
                    <button
                      onClick={this.handleReload}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-gradient-to-r from-[#FDD649] to-[#E85D26] text-[#1A254F] font-bold shadow-lg shadow-[#FDD649]/30 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                      style={{ fontFamily: 'Quicksand, sans-serif' }}
                    >
                      <RefreshCw className="w-5 h-5" />
                      <span>Опитай отново</span>
                    </button>

                    {/* Secondary action - Go home */}
                    <button
                      onClick={this.handleGoHome}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white/10 text-white/90 font-semibold hover:bg-white/20 transition-all duration-200"
                      style={{ fontFamily: 'Quicksand, sans-serif' }}
                    >
                      <Home className="w-5 h-5" />
                      <span>Към началото</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <p
                className="text-center text-xs text-white/40 mt-6"
                style={{ fontFamily: 'Quicksand, sans-serif' }}
              >
                Ако проблемът продължава, свържете се с училището
              </p>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ParentErrorBoundary
