/**
 * useOnlineStatus Hook
 * Detects online/offline status for PWA support
 * Uses navigator.onLine and listens for online/offline events
 */

import { useState, useEffect, useCallback } from 'react'

interface OnlineStatus {
  isOnline: boolean
  isOffline: boolean
  wasOffline: boolean // True if user was offline and came back online
}

export function useOnlineStatus(): OnlineStatus {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [wasOffline, setWasOffline] = useState(false)

  const handleOnline = useCallback(() => {
    setWasOffline(!navigator.onLine) // Was offline before this event
    setIsOnline(true)
  }, [])

  const handleOffline = useCallback(() => {
    setIsOnline(false)
  }, [])

  useEffect(() => {
    // Set initial state
    setIsOnline(navigator.onLine)

    // Listen for online/offline events
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [handleOnline, handleOffline])

  // Reset wasOffline after a short delay when back online
  useEffect(() => {
    if (isOnline && wasOffline) {
      const timer = setTimeout(() => setWasOffline(false), 3000)
      return () => clearTimeout(timer)
    }
  }, [isOnline, wasOffline])

  return {
    isOnline,
    isOffline: !isOnline,
    wasOffline,
  }
}

export default useOnlineStatus
