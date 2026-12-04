/**
 * useNotificationCenter - In-App Notification Center Hook
 *
 * @description Manages real-time notifications, read/unread status,
 * and notification history
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
  Timestamp,
  type QueryConstraint,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from './useAuth'
import type { Notification, NotificationType } from '@/types/notifications'

interface UseNotificationCenterOptions {
  /** Maximum number of notifications to fetch */
  maxNotifications?: number
  /** Filter by notification types */
  filterTypes?: NotificationType[]
}

interface UseNotificationCenterReturn {
  /** All notifications for the current user */
  notifications: Notification[]
  /** Unread notifications only */
  unreadNotifications: Notification[]
  /** Number of unread notifications */
  unreadCount: number
  /** Whether there are unread notifications */
  hasUnread: boolean
  /** Loading state */
  loading: boolean
  /** Error state */
  error: string | null
  /** Mark a single notification as read */
  markAsRead: (notificationId: string) => Promise<void>
  /** Mark all notifications as read */
  markAllAsRead: () => Promise<void>
  /** Refresh notifications */
  refresh: () => void
}

export function useNotificationCenter(
  options: UseNotificationCenterOptions = {}
): UseNotificationCenterReturn {
  const { maxNotifications = 50, filterTypes } = options
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  // Stabilize filterTypes reference — prevent infinite re-subscribe when caller passes inline array
  const filterTypesKey = filterTypes ? filterTypes.slice().sort().join(',') : ''
  const filterTypesRef = useRef(filterTypes)
  if (
    filterTypesKey !==
    (filterTypesRef.current ? filterTypesRef.current.slice().sort().join(',') : '')
  ) {
    filterTypesRef.current = filterTypes
  }
  const stableFilterTypes = filterTypesRef.current

  // Subscribe to real-time notifications
  useEffect(() => {
    if (!user) {
      setNotifications([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Build query constraints
      const constraints: QueryConstraint[] = [
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(maxNotifications),
      ]

      // Note: Firestore doesn't support 'in' + orderBy in the same query easily
      // If we need type filtering, we'll do it client-side
      const q = query(collection(db, COLLECTIONS.NOTIFICATIONS), ...constraints)

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          let notifs: Notification[] = []

          snapshot.forEach((doc) => {
            const data = doc.data()
            notifs.push({
              id: doc.id,
              userId: data.userId,
              type: data.type,
              title: data.title,
              body: data.body,
              priority: data.priority || 'medium',
              referenceType: data.referenceType,
              referenceId: data.referenceId,
              isRead: data.isRead || false,
              readAt: data.readAt,
              channels: data.channels || { inApp: true, push: false, email: false },
              pushSentAt: data.pushSentAt,
              emailSentAt: data.emailSentAt,
              createdAt: data.createdAt,
              expiresAt: data.expiresAt,
            })
          })

          // Client-side type filtering if needed
          if (stableFilterTypes && stableFilterTypes.length > 0) {
            notifs = notifs.filter((n) => stableFilterTypes.includes(n.type))
          }

          setNotifications(notifs)
          setLoading(false)
        },
        (err) => {
          console.error('Error fetching notifications:', err)
          setError('Грешка при зареждане на известията')
          setLoading(false)
        }
      )

      return () => unsubscribe()
    } catch (err) {
      console.error('Error setting up notifications listener:', err)
      setError('Грешка при свързване с известията')
      setLoading(false)
    }
  }, [user, maxNotifications, stableFilterTypes, refreshKey])

  // Computed: unread notifications
  const unreadNotifications = useMemo(() => notifications.filter((n) => !n.isRead), [notifications])

  // Computed: unread count
  const unreadCount = useMemo(() => unreadNotifications.length, [unreadNotifications])

  // Computed: has unread
  const hasUnread = useMemo(() => unreadCount > 0, [unreadCount])

  /**
   * Mark a single notification as read
   */
  const markAsRead = useCallback(
    async (notificationId: string): Promise<void> => {
      if (!user) {
        return
      }

      try {
        const notificationRef = doc(db, COLLECTIONS.NOTIFICATIONS, notificationId)
        await updateDoc(notificationRef, {
          isRead: true,
          readAt: Timestamp.now(),
        })
      } catch (err) {
        console.error('Error marking notification as read:', err)
        throw err
      }
    },
    [user]
  )

  /**
   * Mark all notifications as read
   */
  const markAllAsRead = useCallback(async (): Promise<void> => {
    if (!user || unreadNotifications.length === 0) {
      return
    }

    try {
      const batch = writeBatch(db)
      const now = Timestamp.now()

      unreadNotifications.forEach((notification) => {
        const notificationRef = doc(db, COLLECTIONS.NOTIFICATIONS, notification.id)
        batch.update(notificationRef, {
          isRead: true,
          readAt: now,
        })
      })

      await batch.commit()
    } catch (err) {
      console.error('Error marking all notifications as read:', err)
      throw err
    }
  }, [user, unreadNotifications])

  /**
   * Force refresh notifications
   */
  const refresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1)
  }, [])

  return {
    notifications,
    unreadNotifications,
    unreadCount,
    hasUnread,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    refresh,
  }
}

/**
 * Helper hook for notification badge count only
 * Lightweight version for navbar
 */
export function useNotificationBadge(): { count: number; loading: boolean } {
  const { unreadCount, loading } = useNotificationCenter({ maxNotifications: 100 })
  return { count: unreadCount, loading }
}
