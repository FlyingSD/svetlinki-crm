/**
 * useNotificationPreferences - User notification settings management
 *
 * @description Hook for managing user notification preferences
 * Handles channels, per-type preferences, and quiet hours
 *
 * @features
 * - Load/save user notification settings
 * - Toggle notification channels (push, email, inApp)
 * - Configure per-type preferences
 * - Set quiet hours
 */

import { useState, useEffect, useCallback } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from '@/hooks/useAuth'
import type {
  UserNotificationSettings,
  NotificationChannels,
  NotificationPreferences,
  QuietHoursConfig,
} from '@/types/notifications'
import {
  DEFAULT_USER_NOTIFICATION_SETTINGS,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_QUIET_HOURS,
} from '@/types/notifications'
import toast from 'react-hot-toast'

interface UseNotificationPreferencesReturn {
  settings: UserNotificationSettings | null
  isLoading: boolean
  isSaving: boolean
  error: string | null

  // Actions
  updateChannels: (channels: Partial<NotificationChannels>) => Promise<void>
  updatePreferences: (preferences: Partial<NotificationPreferences>) => Promise<void>
  updateQuietHours: (quietHours: Partial<QuietHoursConfig>) => Promise<void>
  resetToDefaults: () => Promise<void>
  saveSettings: (newSettings: Partial<UserNotificationSettings>) => Promise<void>
}

export function useNotificationPreferences(userId?: string): UseNotificationPreferencesReturn {
  const { user } = useAuth()
  const targetUserId = userId || user?.uid

  const [settings, setSettings] = useState<UserNotificationSettings | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load settings once on mount
  useEffect(() => {
    if (!targetUserId) {
      setIsLoading(false)
      return
    }

    const loadSettings = async () => {
      try {
        const docRef = doc(db, COLLECTIONS.USER_NOTIFICATION_SETTINGS, targetUserId)
        const docSnap = await getDoc(docRef)

        if (docSnap.exists()) {
          setSettings({
            id: targetUserId,
            ...docSnap.data(),
          } as UserNotificationSettings)
        } else {
          // Use default settings if none exist
          setSettings({
            id: targetUserId,
            ...DEFAULT_USER_NOTIFICATION_SETTINGS,
            updatedAt: null as any,
          } as UserNotificationSettings)
        }
        setError(null)
      } catch (err) {
        console.error('Error loading notification settings:', err)
        setError('Грешка при зареждане на настройките')
      } finally {
        setIsLoading(false)
      }
    }

    void loadSettings()
  }, [targetUserId])

  // Save settings to Firestore
  const saveSettings = useCallback(
    async (newSettings: Partial<UserNotificationSettings>) => {
      if (!targetUserId) {
        toast.error('Не сте влезли в системата')
        return
      }

      setIsSaving(true)
      try {
        const docRef = doc(db, COLLECTIONS.USER_NOTIFICATION_SETTINGS, targetUserId)
        await setDoc(
          docRef,
          {
            ...newSettings,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        )
        // Optimistic local update — no re-fetch needed
        setSettings((prev) =>
          prev ? { ...prev, ...newSettings, updatedAt: new Date() as any } : prev
        )
        toast.success('Настройките бяха запазени')
      } catch (err) {
        console.error('Error saving notification settings:', err)
        toast.error('Грешка при запазване на настройките')
        throw err
      } finally {
        setIsSaving(false)
      }
    },
    [targetUserId]
  )

  // Update channels
  const updateChannels = useCallback(
    async (channels: Partial<NotificationChannels>) => {
      if (!settings) {
        return
      }
      await saveSettings({
        channels: {
          ...settings.channels,
          ...channels,
        },
      })
    },
    [settings, saveSettings]
  )

  // Update preferences
  const updatePreferences = useCallback(
    async (preferences: Partial<NotificationPreferences>) => {
      if (!settings) {
        return
      }
      await saveSettings({
        preferences: {
          ...settings.preferences,
          ...preferences,
        },
      })
    },
    [settings, saveSettings]
  )

  // Update quiet hours
  const updateQuietHours = useCallback(
    async (quietHours: Partial<QuietHoursConfig>) => {
      if (!settings) {
        return
      }
      await saveSettings({
        quietHours: {
          ...settings.quietHours,
          ...quietHours,
        },
      })
    },
    [settings, saveSettings]
  )

  // Reset to defaults
  const resetToDefaults = useCallback(async () => {
    await saveSettings({
      channels: DEFAULT_USER_NOTIFICATION_SETTINGS.channels,
      preferences: DEFAULT_NOTIFICATION_PREFERENCES,
      quietHours: DEFAULT_QUIET_HOURS,
      emailDigest: DEFAULT_USER_NOTIFICATION_SETTINGS.emailDigest,
    })
  }, [saveSettings])

  return {
    settings,
    isLoading,
    isSaving,
    error,
    updateChannels,
    updatePreferences,
    updateQuietHours,
    resetToDefaults,
    saveSettings,
  }
}

export default useNotificationPreferences
