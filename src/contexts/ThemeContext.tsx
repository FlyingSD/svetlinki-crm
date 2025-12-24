/**
 * Theme Context
 * Manages dark/light theme globally
 * Syncs with system settings from Firestore
 *
 * NOTE: Dark mode is currently disabled until all components are updated
 */

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebase'

type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Always start with light theme
  const [theme, setThemeState] = useState<Theme>('light')

  // TEMPORARILY DISABLED: Dark mode until all components are updated
  // Listen to system settings from Firestore
  useEffect(() => {
    // Always ensure light mode on startup by removing dark class
    const root = window.document.documentElement
    root.classList.remove('dark')

    // Uncomment below when dark mode is fully implemented:
    /*
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'system'),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data()
          const savedTheme = data?.theme as Theme
          if (savedTheme === 'dark' || savedTheme === 'light') {
            setThemeState(savedTheme)
          }
        }
      },
      (error) => {
        console.error('Error listening to theme settings:', error)
      }
    )

    return () => unsubscribe()
    */
  }, [])

  // Apply theme class to document - DISABLED for now
  useEffect(() => {
    const root = window.document.documentElement

    // Always force light mode for now
    root.classList.remove('dark')

    // Uncomment when dark mode is ready:
    /*
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
    */
  }, [theme])

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme)
  }

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
