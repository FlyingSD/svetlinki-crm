/**
 * useFCM - Firebase Cloud Messaging Hook
 *
 * @description Manages FCM token registration, permission handling,
 * and foreground message listening
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { doc, setDoc, arrayUnion, Timestamp } from 'firebase/firestore'
import { type MessagePayload } from 'firebase/messaging'
import { db } from '@/lib/firebase'
import {
  isFCMSupported,
  getNotificationPermission,
  requestNotificationPermission,
  getFCMToken,
  subscribeToForegroundMessages,
  registerFCMServiceWorker,
  getDeviceInfo,
} from '@/lib/fcm'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from './useAuth'
import toast from 'react-hot-toast'

interface UseFCMReturn {
  /** Current notification permission status */
  permission: NotificationPermission
  /** FCM token for this device */
  token: string | null
  /** Whether FCM operations are in progress */
  loading: boolean
  /** Whether FCM is supported in this browser */
  isSupported: boolean
  /** Whether notifications are enabled */
  isEnabled: boolean
  /** Request notification permission and register token */
  requestPermission: () => Promise<boolean>
  /** Disable notifications (removes token) */
  disableNotifications: () => Promise<void>
}

export function useFCM(): UseFCMReturn {
  const { user } = useAuth()
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    isFCMSupported() ? getNotificationPermission() : 'denied'
  )
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [isSupported] = useState(() => isFCMSupported())

  // Refs to prevent race conditions
  const isRequestingRef = useRef(false)
  const serviceWorkerRegisteredRef = useRef(false)

  // Auto-fetch FCM token and subscribe to foreground messages when permission is already granted
  useEffect(() => {
    if (!user || !isSupported || permission !== 'granted') {
      return
    }

    let unsubscribe: (() => void) | null = null
    let mounted = true

    const setup = async () => {
      try {
        // Register service worker if not already done
        if (!serviceWorkerRegisteredRef.current) {
          await registerFCMServiceWorker()
          serviceWorkerRegisteredRef.current = true
        }

        if (!mounted) {
          return
        }

        // Auto-fetch token on mount if permission already granted but no token yet
        if (!token) {
          console.log('[useFCM] Permission granted but no token — fetching...')
          const fcmToken = await getFCMToken()
          if (fcmToken && mounted) {
            setToken(fcmToken)

            // Update lastUsedAt in Firestore for the existing token
            const { device, browser } = getDeviceInfo()
            const tokenInfo = {
              token: fcmToken,
              device,
              browser,
              createdAt: Timestamp.now(),
              lastUsedAt: Timestamp.now(),
            }
            const userSettingsRef = doc(db, COLLECTIONS.USER_NOTIFICATION_SETTINGS, user.uid)
            await setDoc(
              userSettingsRef,
              {
                fcmTokens: arrayUnion(tokenInfo),
                updatedAt: Timestamp.now(),
              },
              { merge: true }
            )
            console.log('[useFCM] Token auto-fetched and saved')
          }
        }

        if (!mounted) {
          return
        }

        unsubscribe = await subscribeToForegroundMessages((payload: MessagePayload) => {
          // Show toast for foreground notifications (skip on localhost to avoid duplicates)
          if (window.location.hostname === 'localhost') {
            return
          }
          const { title, body } = payload.notification || {}
          if (title) {
            const message = body ? `${title}\n${body}` : title
            toast.success(`🔔 ${message}`, { duration: 5000 })
          }
        })
      } catch (error) {
        console.error('Error setting up FCM:', error)
      }
    }

    void setup()

    return () => {
      mounted = false
      if (unsubscribe) {
        unsubscribe()
      }
    }
  }, [user, isSupported, permission]) // Note: token intentionally excluded to avoid re-fetch loop

  /**
   * Request notification permission and register FCM token
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    // Prevent double calls
    if (isRequestingRef.current) {
      console.log('Already requesting permission, skipping...')
      return false
    }

    if (!user) {
      toast.error('Трябва да сте влезли в профила си')
      return false
    }

    if (!isSupported) {
      toast.error('Браузърът не поддържа известия')
      return false
    }

    // Check if already granted
    const currentPermission = getNotificationPermission()
    if (currentPermission === 'granted' && token) {
      toast.success('Известията вече са активирани')
      return true
    }

    isRequestingRef.current = true
    setLoading(true)

    try {
      // Request permission from browser
      const granted = await requestNotificationPermission()

      if (!granted) {
        setPermission('denied')
        toast.error('Известията са отказани. Активирайте ги от настройките на браузъра.')
        return false
      }

      setPermission('granted')

      // Register service worker
      const swRegistration = await registerFCMServiceWorker()
      serviceWorkerRegisteredRef.current = true

      if (!swRegistration) {
        toast.error('Грешка при регистрация на service worker')
        return false
      }

      // Wait a bit for service worker to be ready
      console.log('[useFCM] Waiting for service worker to be ready...')
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Get FCM token
      console.log('[useFCM] Getting FCM token...')
      const fcmToken = await getFCMToken()
      console.log('[useFCM] FCM token result:', fcmToken ? 'obtained' : 'null')

      if (!fcmToken) {
        console.error('[useFCM] Failed to get FCM token')
        toast.error('Грешка при получаване на FCM токен')
        return false
      }

      console.log('[useFCM] Setting token to state...')
      setToken(fcmToken)

      // Save token to Firestore
      const { device, browser } = getDeviceInfo()
      const tokenInfo = {
        token: fcmToken,
        device,
        browser,
        createdAt: Timestamp.now(),
        lastUsedAt: Timestamp.now(),
      }

      const userSettingsRef = doc(db, COLLECTIONS.USER_NOTIFICATION_SETTINGS, user.uid)
      await setDoc(
        userSettingsRef,
        {
          fcmTokens: arrayUnion(tokenInfo),
          channels: {
            inApp: true,
            push: true,
            email: false,
          },
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      )

      toast.success('Известията са активирани!')
      return true
    } catch (error) {
      console.error('Error enabling notifications:', error)
      toast.error('Грешка при активиране на известия')
      return false
    } finally {
      setLoading(false)
      isRequestingRef.current = false
    }
  }, [user, isSupported, token])

  /**
   * Disable notifications (update settings)
   */
  const disableNotifications = useCallback(async (): Promise<void> => {
    if (!user) {
      return
    }

    setLoading(true)

    try {
      const userSettingsRef = doc(db, COLLECTIONS.USER_NOTIFICATION_SETTINGS, user.uid)
      await setDoc(
        userSettingsRef,
        {
          channels: {
            push: false,
          },
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      )

      setToken(null)
      toast.success('Известията са деактивирани')
    } catch (error) {
      console.error('Error disabling notifications:', error)
      toast.error('Грешка при деактивиране')
    } finally {
      setLoading(false)
    }
  }, [user])

  return {
    permission,
    token,
    loading,
    isSupported,
    isEnabled: permission === 'granted' && !!token,
    requestPermission,
    disableNotifications,
  }
}
