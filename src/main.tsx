import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import App from './App'
import './styles/index.css'
import { initEmailJS } from './utils/emailService'
import { ThemeProvider } from './contexts/ThemeContext'
import { colors } from './styles/colors'
import { useUpdateStore } from './stores/updateStore'
import './utils/errorTracker' // Global error & promise rejection handlers

// Configure React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

// Initialize EmailJS
initEmailJS()

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator?.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('✅ SW registered:', registration)

        // Check for updates immediately on page load
        void registration?.update()

        // Check if there's already a waiting worker (update ready from before)
        if (registration?.waiting) {
          console.log('🔄 Update already waiting!')
          const updateStore = useUpdateStore.getState()
          updateStore.setWaitingWorker(registration.waiting)
          updateStore.showUpdateModal()
        }

        // Check for updates every 30 minutes
        setInterval(
          () => {
            void registration?.update()
          },
          1000 * 60 * 30
        )

        // Handle service worker updates
        registration?.addEventListener('updatefound', () => {
          const newWorker = registration?.installing
          if (newWorker) {
            newWorker?.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator?.serviceWorker.controller) {
                // New service worker available
                console.log('🔄 New version available! Refresh to update.')

                // Store the waiting worker and show update modal
                const updateStore = useUpdateStore.getState()
                updateStore.setWaitingWorker(newWorker)
                updateStore.showUpdateModal()
              }
            })
          }
        })
      })
      .catch((error) => {
        console.log('❌ SW registration failed:', error)
      })
  })

  // Handle service worker updates
  let refreshing = false
  navigator?.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true
      window.location.reload()
    }
  })
}

// PWA Install Prompt - Store globally for PWAInstallPrompt component
// The component will handle showing the prompt UI
declare global {
  interface Window {
    deferredPWAPrompt: Event | null
  }
}
window.deferredPWAPrompt = null

window.addEventListener('beforeinstallprompt', (e) => {
  console.log('💡 [main.tsx] PWA install prompt available')
  e.preventDefault()
  // Store globally so PWAInstallPrompt component can access it
  window.deferredPWAPrompt = e
  // Dispatch custom event so component knows prompt is ready
  window.dispatchEvent(new CustomEvent('pwa-prompt-ready'))
})

window.addEventListener('appinstalled', () => {
  console.log('✅ [main.tsx] PWA installed successfully')
  window.deferredPWAPrompt = null
})

ReactDOM.createRoot(document?.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <App />
        <Toaster
          position="bottom-center"
          toastOptions={{
            duration: 4000,
            style: {
              background: colors.white,
              color: colors.gray[800],
              border: `1px solid ${colors.cream[400]}`,
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            },
            success: {
              iconTheme: {
                primary: colors.success.DEFAULT,
                secondary: colors.white,
              },
            },
            error: {
              iconTheme: {
                primary: colors.danger.DEFAULT,
                secondary: colors.white,
              },
            },
          }}
        />
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
)
