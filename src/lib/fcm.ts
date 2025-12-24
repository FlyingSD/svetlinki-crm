/**
 * Firebase Cloud Messaging (FCM) Utilities
 *
 * @description Helper functions for FCM token management,
 * permission handling, and notification display
 */

import { getToken, onMessage, type Messaging, type MessagePayload } from 'firebase/messaging'
import { getMessagingInstance, app } from './firebase'

// VAPID key for web push (generate in Firebase Console > Project Settings > Cloud Messaging)
export const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || ''

/**
 * Check if FCM is supported in this browser
 */
export function isFCMSupported(): boolean {
  return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
}

/**
 * Get current notification permission status
 */
export function getNotificationPermission(): NotificationPermission {
  if (!('Notification' in window)) {
    return 'denied'
  }
  return Notification.permission
}

/**
 * Request notification permission from user
 * @returns Promise<boolean> - true if permission granted
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    console.warn('Notifications not supported')
    return false
  }

  try {
    const permission = await Notification.requestPermission()
    return permission === 'granted'
  } catch (error) {
    console.error('Error requesting notification permission:', error)
    return false
  }
}

/**
 * Get FCM token for this device
 * @returns Promise<string | null> - FCM token or null if failed
 */
export async function getFCMToken(): Promise<string | null> {
  console.log('[getFCMToken] Starting...')
  try {
    console.log('[getFCMToken] Getting messaging instance...')
    const messaging = await getMessagingInstance()
    if (!messaging) {
      console.warn('[getFCMToken] FCM not available - messaging is null')
      return null
    }
    console.log('[getFCMToken] Messaging instance obtained')

    // Get service worker registration (using main sw.js which includes FCM)
    console.log('[getFCMToken] Getting service worker registration...')
    const swRegistration = await navigator.serviceWorker.getRegistration('/')
    console.log('[getFCMToken] SW registration:', swRegistration?.scope || 'null')

    if (!swRegistration) {
      console.warn('[getFCMToken] Service worker not registered')
      return null
    }

    // Check service worker state
    console.log('[getFCMToken] SW state:', swRegistration.active?.state || 'no active worker')

    // Check if we have VAPID key
    if (!VAPID_KEY) {
      console.error('[getFCMToken] VAPID key not configured')
      return null
    }
    console.log('[getFCMToken] VAPID key present:', VAPID_KEY.substring(0, 10) + '...')

    console.log('[getFCMToken] Requesting token from Firebase...')
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swRegistration,
    })

    if (token) {
      console.log('[getFCMToken] Token obtained successfully:', token.substring(0, 20) + '...')
      return token
    } else {
      console.warn('[getFCMToken] No FCM token returned from Firebase')
      return null
    }
  } catch (error) {
    console.error('[getFCMToken] Error:', error)
    return null
  }
}

/**
 * Subscribe to foreground messages
 * @param callback - Function to call when message received
 * @returns Unsubscribe function
 */
export async function subscribeToForegroundMessages(
  callback: (payload: MessagePayload) => void
): Promise<(() => void) | null> {
  try {
    const messaging = await getMessagingInstance()
    if (!messaging) {
      return null
    }

    const unsubscribe = onMessage(messaging, (payload) => {
      console.log('Foreground message received:', payload)
      callback(payload)
    })

    return unsubscribe
  } catch (error) {
    console.error('Error subscribing to foreground messages:', error)
    return null
  }
}

/**
 * Show a local notification (for foreground messages)
 */
export function showLocalNotification(title: string, options?: NotificationOptions): void {
  if (Notification.permission !== 'granted') {
    return
  }

  const notification = new Notification(title, {
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    ...options,
  })

  notification.onclick = () => {
    window.focus()
    notification.close()
  }
}

/**
 * Get device info for token registration
 */
export function getDeviceInfo(): { device: 'web' | 'android' | 'ios'; browser: string } {
  const userAgent = navigator.userAgent.toLowerCase()

  // Detect browser
  let browser = 'unknown'
  if (userAgent.includes('chrome')) {browser = 'chrome'}
  else if (userAgent.includes('firefox')) {browser = 'firefox'}
  else if (userAgent.includes('safari')) {browser = 'safari'}
  else if (userAgent.includes('edge')) {browser = 'edge'}

  // Detect platform (for PWA installed on mobile)
  let device: 'web' | 'android' | 'ios' = 'web'
  if (userAgent.includes('android')) {device = 'android'}
  else if (userAgent.includes('iphone') || userAgent.includes('ipad')) {device = 'ios'}

  return { device, browser }
}

/**
 * Get the main service worker registration for FCM
 * Note: FCM is now integrated into the main sw.js, no separate registration needed
 */
export async function registerFCMServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    console.warn('Service workers not supported')
    return null
  }

  try {
    // Get the existing main service worker registration
    // FCM functionality is now merged into sw.js
    const registration = await navigator.serviceWorker.getRegistration('/')

    if (registration) {
      console.log('Using existing service worker for FCM:', registration.scope)
      return registration
    }

    // If no registration exists, wait for the main sw.js to be registered by the app
    console.warn('No service worker registration found at /')
    return null
  } catch (error) {
    console.error('Error getting service worker registration:', error)
    return null
  }
}

/**
 * Build notification link based on reference type
 */
export function getNotificationLink(
  referenceType?: string,
  referenceId?: string
): string {
  if (!referenceType || !referenceId) {
    return '/dashboard'
  }

  const routes: Record<string, string> = {
    event: `/events?highlight=${referenceId}`,
    group: `/groups?highlight=${referenceId}`,
    student: `/students?highlight=${referenceId}`,
    homework: `/homework?highlight=${referenceId}`,
    inventory: `/inventory?highlight=${referenceId}`,
    payment: `/payments?highlight=${referenceId}`,
  }

  return routes[referenceType] || '/dashboard'
}

/**
 * Format reminder interval for display
 */
export function formatReminderInterval(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} мин`
  } else if (minutes < 1440) {
    const hours = minutes / 60
    return `${hours} ${hours === 1 ? 'час' : 'часа'}`
  } else if (minutes < 10080) {
    const days = minutes / 1440
    return `${days} ${days === 1 ? 'ден' : 'дни'}`
  } else {
    const weeks = minutes / 10080
    return `${weeks} ${weeks === 1 ? 'седмица' : 'седмици'}`
  }
}

/**
 * Format reminder days for display
 */
export function formatReminderDays(days: number): string {
  if (days === 1) {return '1 ден'}
  return `${days} дни`
}

/**
 * Check if current time is within quiet hours
 */
export function isWithinQuietHours(
  startHour: number,
  endHour: number
): boolean {
  const now = new Date()
  const currentHour = now.getHours()

  // Handle overnight quiet hours (e.g., 22:00 - 07:00)
  if (startHour > endHour) {
    return currentHour >= startHour || currentHour < endHour
  }

  // Handle same-day quiet hours (e.g., 13:00 - 15:00)
  return currentHour >= startHour && currentHour < endHour
}
