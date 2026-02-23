import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { COLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import { DEFAULT_GAME_SETTINGS } from '@/utils/gamification'
import type { GameSettings, GameSettingsFormValues } from '@/types'
import toast from 'react-hot-toast'

// Document reference for game settings
const GAME_SETTINGS_DOC_ID = 'default'

/**
 * Hook to get game settings with real-time updates and auto-initialization
 *
 * @description Fetches gamification settings from Firestore 'gameSettings/default' document.
 * If the document doesn't exist, it creates one with default settings.
 *
 * @returns {{settings: GameSettings | null, loading: boolean, error: Error | null}}
 *
 * @example
 * ```tsx
 * function GameSettingsPanel() {
 *   const { settings, loading } = useGameSettings()
 *
 *   if (loading) return <Spinner />
 *
 *   return (
 *     <div>
 *       <p>Tokens per row: {settings?.tokensPerHomeworkRow}</p>
 *       <p>Level 1 lessons (5-6): {settings?.lessonsLevel1_5to6}</p>
 *     </div>
 *   )
 * }
 * ```
 */
export function useGameSettings() {
  const { userData, isAdmin } = useAuth()
  const [settings, setSettings] = useState<GameSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userData) {
      setLoading(false)
      return
    }

    const loadGameSettings = async () => {
      try {
        const docRef = doc(db, COLLECTIONS.GAME_SETTINGS, GAME_SETTINGS_DOC_ID)
        const snapshot = await getDoc(docRef)

        if (snapshot.exists()) {
          setSettings({ id: snapshot.id, ...snapshot.data() } as GameSettings)
          setError(null)
        } else {
          // Auto-initialize with default settings (admin only)
          if (isAdmin) {
            try {
              await setDoc(docRef, {
                ...DEFAULT_GAME_SETTINGS,
                updatedBy: userData.id,
                updatedAt: serverTimestamp(),
              })
              // Re-read after creation
              const newSnap = await getDoc(docRef)
              if (newSnap.exists()) {
                setSettings({ id: newSnap.id, ...newSnap.data() } as GameSettings)
              }
            } catch (err) {
              console.error('Error creating default game settings:', err)
              setError(err as Error)
            }
          } else {
            // Non-admin users get default settings (read-only)
            setSettings({
              id: GAME_SETTINGS_DOC_ID,
              ...DEFAULT_GAME_SETTINGS,
              updatedBy: '',
              updatedAt: new Date(),
            } as GameSettings)
          }
        }
      } catch (err) {
        console.error('Error fetching game settings:', err)
        setError(err as Error)
        toast.error(ERROR_MESSAGES.LOAD_GAME_SETTINGS_ERROR)
      } finally {
        setLoading(false)
      }
    }

    void loadGameSettings()
  }, [userData, isAdmin])

  return { settings, loading, error }
}

/**
 * Hook to update game settings
 *
 * @description Updates gamification settings. Admin only.
 *
 * @security 🔒 Only admins can update game settings
 *
 * @example
 * ```tsx
 * function GameSettingsForm() {
 *   const updateSettings = useUpdateGameSettings()
 *
 *   const handleSubmit = async (data: GameSettingsFormValues) => {
 *     await updateSettings.mutateAsync(data)
 *   }
 *
 *   return <Form onSubmit={handleSubmit} loading={updateSettings.isPending} />
 * }
 * ```
 */
export function useUpdateGameSettings() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (data: Partial<GameSettingsFormValues>) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const docRef = doc(db, COLLECTIONS.GAME_SETTINGS, GAME_SETTINGS_DOC_ID)

      await updateDoc(docRef, {
        ...data,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gameSettings })
      toast.success(SUCCESS_MESSAGES.GAME_SETTINGS_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating game settings:', error)
      toast.error(ERROR_MESSAGES.UPDATE_GAME_SETTINGS_ERROR)
    },
  })
}

/**
 * Helper function to get settings with fallback to defaults
 *
 * @param settings - Current settings (might be null)
 * @returns Settings with all values filled (from settings or defaults)
 */
export function getSettingsWithDefaults(settings: GameSettings | null): GameSettings {
  if (!settings) {
    return {
      id: GAME_SETTINGS_DOC_ID,
      ...DEFAULT_GAME_SETTINGS,
      updatedBy: '',
      updatedAt: new Date(),
    } as GameSettings
  }
  return settings
}
