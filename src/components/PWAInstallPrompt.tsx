/**
 * PWA Install Prompt Component
 *
 * Best practices from web.dev:
 * - Don't show immediately on page load - wait for user engagement
 * - Show snackbar for 4-7 seconds, dismissable
 * - Remember dismiss preference (72 hours)
 * - For iOS: show manual instructions (beforeinstallprompt doesn't work)
 * - Highlight value: instant install, no storage needed
 *
 * Design matches Svetlinki landing page:
 * - Glass morphism with backdrop blur
 * - Yellow/Orange gradient accents (#FDD649 → #E85D26)
 * - Nunito/Quicksand typography
 * - Dark theme with white text
 */

import { useState, useEffect, useCallback } from 'react'
import { Download, Smartphone, Share, Plus } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Debug: set to true to test PWA prompt on localhost
const DEBUG_SHOW_PROMPT = import.meta.env.DEV && false // Set to true for testing

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIOSPrompt, setShowIOSPrompt] = useState(false)
  const [showDebugPrompt, setShowDebugPrompt] = useState(DEBUG_SHOW_PROMPT)
  const [isInstalled, setIsInstalled] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [hasEngaged, setHasEngaged] = useState(false)

  // Detect user engagement (scroll, click, or time spent)
  const markEngaged = useCallback(() => {
    if (!hasEngaged) {
      setHasEngaged(true)
    }
  }, [hasEngaged])

  useEffect(() => {
    // Debug logging for PWA prompt
    console.log('[PWA] Initializing PWA prompt check...')

    // Check if already installed (standalone mode)
    if (window.matchMedia('(display-mode: standalone)').matches) {
      console.log('[PWA] Already installed (standalone mode)')
      setIsInstalled(true)
      return
    }

    // Also check navigator.standalone for iOS
    if ((navigator as any).standalone === true) {
      console.log('[PWA] Already installed (iOS standalone)')
      setIsInstalled(true)
      return
    }

    // Check if dismissed recently
    const dismissedAt = localStorage.getItem('pwa-prompt-dismissed')
    if (dismissedAt) {
      const hoursSinceDismissed = (Date.now() - parseInt(dismissedAt)) / (1000 * 60 * 60)
      console.log(`[PWA] Dismissed ${hoursSinceDismissed.toFixed(1)} hours ago`)
      if (hoursSinceDismissed < 72) {
        console.log('[PWA] Still in 72h cooldown, not showing')
        setDismissed(true)
        return
      }
    }

    // Detect iOS (Safari, Chrome, or other browsers)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream
    const isIOSChrome = isIOS && /CriOS/.test(navigator.userAgent)
    const isIOSSafari =
      isIOS &&
      /Safari/.test(navigator.userAgent) &&
      !/CriOS|FxiOS|OPiOS|EdgiOS/.test(navigator.userAgent)

    console.log('[PWA] Device detection:', {
      isIOS,
      isIOSChrome,
      isIOSSafari,
      userAgent: navigator.userAgent,
    })

    // iOS Safari supports Add to Home Screen, Chrome on iOS doesn't
    if (isIOSSafari) {
      console.log('[PWA] iOS Safari detected - showing manual instructions')
      setShowIOSPrompt(true)
    } else if (isIOSChrome) {
      console.log('[PWA] iOS Chrome detected - cannot install PWAs')
      // Chrome on iOS can't install PWAs - don't show prompt
      return
    }

    // Check if prompt was already captured by main.tsx
    if (window.deferredPWAPrompt) {
      console.log('[PWA] Found existing deferred prompt from main.tsx')
      setDeferredPrompt(window.deferredPWAPrompt as BeforeInstallPromptEvent)
    }

    // Listen for custom event when prompt becomes ready
    const handlePromptReady = () => {
      console.log('[PWA] pwa-prompt-ready event received!')
      if (window.deferredPWAPrompt) {
        setDeferredPrompt(window.deferredPWAPrompt as BeforeInstallPromptEvent)
      }
    }

    // Listen for beforeinstallprompt (backup, in case main.tsx doesn't capture it)
    const handleBeforeInstallPrompt = (e: Event) => {
      console.log('[PWA] beforeinstallprompt event received directly!')
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    console.log('[PWA] Adding event listeners...')
    window.addEventListener('pwa-prompt-ready', handlePromptReady)
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
      setIsVisible(false)
    })

    // Engagement listeners - show prompt after user interacts
    const scrollHandler = () => markEngaged()
    const clickHandler = () => markEngaged()

    window.addEventListener('scroll', scrollHandler, { once: true, passive: true })
    document.addEventListener('click', clickHandler, { once: true })

    // Fallback: show after 3 seconds even without interaction (for landing page)
    const timer = setTimeout(() => markEngaged(), 3000)

    return () => {
      window.removeEventListener('pwa-prompt-ready', handlePromptReady)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('scroll', scrollHandler)
      document.removeEventListener('click', clickHandler)
      clearTimeout(timer)
    }
  }, [markEngaged])

  // Show prompt after engagement + we have something to show
  useEffect(() => {
    if (
      hasEngaged &&
      !isInstalled &&
      !dismissed &&
      (deferredPrompt || showIOSPrompt || showDebugPrompt)
    ) {
      // Small delay after engagement for smoother UX
      const timer = setTimeout(() => setIsVisible(true), 500)
      return () => clearTimeout(timer)
    }
  }, [hasEngaged, isInstalled, dismissed, deferredPrompt, showIOSPrompt, showDebugPrompt])

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      return
    }
    void deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    setIsVisible(false)
    localStorage.setItem('pwa-prompt-dismissed', Date.now().toString())
  }

  // Don't render if not visible
  if (!isVisible) {
    return null
  }

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-50 p-4 animate-slide-up"
      style={{ animationDuration: '0.4s', animationFillMode: 'backwards', animationDelay: '0.5s' }}
    >
      <div className="max-w-md mx-auto">
        {/* Glass card matching landing page style */}
        <div className="relative rounded-2xl overflow-hidden group">
          {/* Left accent border - matching card style */}
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-[#FDD649] to-[#E85D26] z-10" />

          {/* Glass background */}
          <div className="absolute inset-0 bg-white/10 backdrop-blur-xl" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-black/20 to-transparent" />

          {/* Content */}
          <div className="relative px-5 py-4 flex items-center gap-4">
            {/* Icon with glow effect */}
            <div className="relative flex-shrink-0">
              <div className="absolute inset-0 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl blur-md opacity-50" />
              <div className="relative w-11 h-11 bg-gradient-to-br from-[#FDD649] to-[#E85D26] rounded-xl flex items-center justify-center shadow-lg">
                <Smartphone className="w-5 h-5 text-[#1A254F]" strokeWidth={2.5} />
              </div>
            </div>

            {/* Text */}
            <div className="flex-1 min-w-0">
              {deferredPrompt || showDebugPrompt ? (
                <>
                  <p
                    className="text-white font-bold text-sm truncate"
                    style={{
                      fontFamily: 'Nunito, sans-serif',
                      textShadow: '0 2px 8px rgba(0,0,0,0.4)',
                    }}
                  >
                    Инсталирай Светлинки
                  </p>
                  <p
                    className="text-white/70 text-xs"
                    style={{
                      fontFamily: 'Quicksand, sans-serif',
                      fontWeight: 500,
                    }}
                  >
                    Бърз достъп от началния екран
                  </p>
                </>
              ) : showIOSPrompt ? (
                <>
                  <p
                    className="text-white font-bold text-sm"
                    style={{
                      fontFamily: 'Nunito, sans-serif',
                      textShadow: '0 2px 8px rgba(0,0,0,0.4)',
                    }}
                  >
                    Добави Светлинки
                  </p>
                  <p
                    className="text-white/80 text-xs flex items-center gap-1.5 flex-wrap"
                    style={{
                      fontFamily: 'Quicksand, sans-serif',
                      fontWeight: 600,
                    }}
                  >
                    <Share className="w-3.5 h-3.5 inline text-[#FDD649]" />
                    <span>Share</span>
                    <span className="text-white/50">→</span>
                    <Plus className="w-3.5 h-3.5 inline text-[#FDD649]" />
                    <span>Add to Home Screen</span>
                  </p>
                </>
              ) : null}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {(deferredPrompt || showDebugPrompt) && (
                <button
                  onClick={handleInstallClick}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#FDD649] to-[#E85D26] text-[#1A254F] font-bold text-xs rounded-full hover:shadow-lg hover:shadow-[#FDD649]/30 transition-all active:scale-95"
                  style={{ fontFamily: 'Quicksand, sans-serif' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Инсталирай</span>
                </button>
              )}

              <button
                onClick={handleDismiss}
                className="p-2 text-white/50 hover:text-white/80 hover:bg-white/10 rounded-lg transition-colors"
                aria-label="Затвори"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
