/**
 * OfflineIndicator Component
 * Shows offline status banner for PWA parent portal
 * Matches Svetlinki dark theme
 */

import { WifiOff, RefreshCw, CheckCircle } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

export default function OfflineIndicator() {
  const { isOffline, wasOffline, isOnline } = useOnlineStatus()

  // Show "back online" message briefly
  if (isOnline && wasOffline) {
    return (
      <div className="fixed top-0 left-0 right-0 z-[9999] animate-slide-down">
        <div className="bg-gradient-to-r from-green-500 to-emerald-500 px-4 py-3 flex items-center justify-center gap-2 shadow-lg">
          <CheckCircle className="w-5 h-5 text-white" />
          <span
            className="text-white font-semibold text-sm"
            style={{ fontFamily: 'Quicksand, sans-serif' }}
          >
            Връзката е възстановена
          </span>
        </div>
      </div>
    )
  }

  // Show offline banner
  if (isOffline) {
    return (
      <div className="fixed top-0 left-0 right-0 z-[9999] animate-slide-down">
        <div className="bg-gradient-to-r from-[#1A254F] to-[#2F529E] border-b border-white/10 px-4 py-3 shadow-lg">
          <div className="flex items-center justify-center gap-3">
            <div className="relative">
              <WifiOff className="w-5 h-5 text-[#FDD649]" />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            </div>
            <span
              className="text-white/90 font-semibold text-sm"
              style={{
                fontFamily: 'Quicksand, sans-serif',
                textShadow: '0 1px 4px rgba(0,0,0,0.3)',
              }}
            >
              Няма интернет връзка
            </span>
            <button
              onClick={() => window.location.reload()}
              className="ml-2 p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              title="Опитай отново"
            >
              <RefreshCw className="w-4 h-4 text-white/80" />
            </button>
          </div>
          <p
            className="text-white/60 text-xs text-center mt-1"
            style={{ fontFamily: 'Quicksand, sans-serif' }}
          >
            Показваме кеширани данни
          </p>
        </div>
      </div>
    )
  }

  return null
}
