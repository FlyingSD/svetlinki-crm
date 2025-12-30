/**
 * NotificationBell - Notification Bell Icon with Dropdown
 *
 * @description Shows notification bell in navbar with unread badge
 * and dropdown panel for recent notifications
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Check, Settings, BellOff, Loader2 } from 'lucide-react'
import { useNotificationCenter } from '@/hooks/useNotificationCenter'
import { useFCM } from '@/hooks/useFCM'
import { useClickOutside } from '@/hooks/useClickOutside'
import NotificationItem from './NotificationItem'

interface NotificationBellProps {
  /** Additional CSS classes */
  className?: string
  /** Show compact version for mobile */
  compact?: boolean
}

export default function NotificationBell({ className = '', compact = false }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 })
  const bellButtonRef = useRef<HTMLButtonElement>(null)

  const {
    notifications,
    unreadCount,
    hasUnread,
    loading: notificationsLoading,
    markAllAsRead,
  } = useNotificationCenter({ maxNotifications: 10 })

  const { isSupported, isEnabled, loading: fcmLoading, requestPermission } = useFCM()

  // Close dropdown when clicking outside (returns ref to attach)
  const dropdownRef = useClickOutside<HTMLDivElement>(() => setIsOpen(false), isOpen)

  // Calculate dropdown position when opening (for desktop fixed positioning)
  useEffect(() => {
    if (isOpen && bellButtonRef.current && !compact) {
      const rect = bellButtonRef.current.getBoundingClientRect()

      // Position dropdown below the bell, aligned within the sidebar
      setDropdownPosition({
        top: rect.bottom + 8, // 8px below button
        left: 8, // 8px from left edge (within sidebar)
      })
    }
  }, [isOpen, compact])

  // Auto mark all as read after 1.5s delay when dropdown is open
  useEffect(() => {
    if (!isOpen || !hasUnread) {return}

    const timer = setTimeout(() => {
      markAllAsRead().catch((error) => {
        console.error('Error auto-marking notifications as read:', error)
      })
    }, 1500) // 1.5 second delay

    return () => clearTimeout(timer)
  }, [isOpen, hasUnread, markAllAsRead])

  // Handle mark all as read
  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await markAllAsRead()
    } catch (error) {
      console.error('Error marking all as read:', error)
    }
  }, [markAllAsRead])

  // Handle enable notifications
  const handleEnableNotifications = useCallback(async () => {
    await requestPermission()
  }, [requestPermission])

  const loading = notificationsLoading || fcmLoading

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Bell Button */}
      <button
        ref={bellButtonRef}
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 hover:bg-cream-200 rounded-lg transition-colors"
        aria-label="Известия"
        aria-expanded={isOpen}
      >
        <Bell className={`w-6 h-6 ${hasUnread ? 'text-primary' : 'text-gray-600'}`} />

        {/* Unread Badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          className={`${
            compact
              ? 'absolute right-0 top-full mt-2 w-80'
              : 'fixed w-64'
          } max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50 animate-scale-in`}
          style={compact ? undefined : { top: dropdownPosition.top, left: dropdownPosition.left }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200 bg-gray-50">
            <h3 className="font-semibold text-gray-900 flex items-center gap-1.5 text-sm">
              <Bell className="w-3.5 h-3.5" />
              Известия
              {unreadCount > 0 && (
                <span className="text-[10px] bg-primary text-white px-1.5 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </h3>
            <div className="flex gap-0.5">
              {hasUnread && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="p-1 hover:bg-gray-200 rounded transition-colors"
                  title="Маркирай всички като прочетени"
                >
                  <Check className="w-3.5 h-3.5 text-green-600" />
                </button>
              )}
              <Link
                to="/test-notifications"
                className="p-1 hover:bg-gray-200 rounded transition-colors"
                title="Тест на известията"
                onClick={() => setIsOpen(false)}
              >
                <Settings className="w-3.5 h-3.5 text-gray-500" />
              </Link>
            </div>
          </div>

          {/* Enable Notifications Prompt */}
          {isSupported && !isEnabled && (
            <div className="px-3 py-2 bg-amber-50 border-b border-amber-100">
              <div className="flex items-center gap-2">
                <BellOff className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-amber-800 truncate">
                    Известията са изключени
                  </p>
                </div>
                <button
                  onClick={handleEnableNotifications}
                  disabled={fcmLoading}
                  className="px-2 py-1 bg-amber-600 text-white text-xs font-medium rounded hover:bg-amber-700 transition-colors disabled:opacity-50 flex-shrink-0"
                >
                  {fcmLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    'Активирай'
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Notifications List */}
          <div className="max-h-[320px] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center">
                <Loader2 className="w-5 h-5 animate-spin text-gray-400 mx-auto" />
                <p className="text-xs text-gray-500 mt-2">Зареждане...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center">
                <Bell className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 font-medium text-sm">Няма известия</p>
                <p className="text-xs text-gray-400 mt-1">
                  Ще получавате известия за уроци и плащания
                </p>
              </div>
            ) : (
              notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onClick={() => setIsOpen(false)}
                />
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-gray-200 p-1.5 bg-gray-50">
              <Link
                to="/notifications"
                className="block text-center text-xs text-primary hover:text-primary-dark font-medium py-1.5 hover:bg-gray-100 rounded transition-colors"
                onClick={() => setIsOpen(false)}
              >
                Виж всички известия
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
