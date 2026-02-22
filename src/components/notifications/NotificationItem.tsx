/**
 * NotificationItem - Single Notification Row Component
 *
 * @description Displays a single notification with icon, content,
 * and action handling
 */

import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { bg } from 'date-fns/locale'
import {
  Bell,
  Calendar,
  CreditCard,
  BookOpen,
  Package,
  AlertTriangle,
  RefreshCw,
  Settings,
  CheckCircle,
  Coins,
  ClipboardList,
  MessageSquare,
} from 'lucide-react'
import { useNotificationCenter } from '@/hooks/useNotificationCenter'
import { getNotificationLink } from '@/lib/fcm'
import type { Notification, NotificationType } from '@/types/notifications'

// Icon and color config for each notification type
const typeConfig: Record<NotificationType, { icon: typeof Bell; color: string; bgColor: string }> =
  {
    lesson: { icon: Calendar, color: 'text-blue-500', bgColor: 'bg-blue-50' },
    event: { icon: Calendar, color: 'text-violet-500', bgColor: 'bg-violet-50' },
    payment_reminder: { icon: CreditCard, color: 'text-amber-500', bgColor: 'bg-amber-50' },
    payment_overdue: { icon: AlertTriangle, color: 'text-red-500', bgColor: 'bg-red-50' },
    homework: { icon: BookOpen, color: 'text-orange-500', bgColor: 'bg-orange-50' },
    inventory_low: { icon: Package, color: 'text-red-500', bgColor: 'bg-red-50' },
    event_rescheduled: { icon: RefreshCw, color: 'text-purple-500', bgColor: 'bg-purple-50' },
    system: { icon: Settings, color: 'text-gray-500', bgColor: 'bg-gray-50' },
    // Parent notifications
    homework_verified: { icon: CheckCircle, color: 'text-green-500', bgColor: 'bg-green-50' },
    tokens_awarded: { icon: Coins, color: 'text-yellow-500', bgColor: 'bg-yellow-50' },
    homework_logged_daily: { icon: ClipboardList, color: 'text-teal-500', bgColor: 'bg-teal-50' },
    teacher_note: { icon: MessageSquare, color: 'text-indigo-500', bgColor: 'bg-indigo-50' },
  }

interface NotificationItemProps {
  notification: Notification
  onClick?: () => void
  compact?: boolean
}

export default function NotificationItem({
  notification,
  onClick,
  compact = false,
}: NotificationItemProps) {
  const navigate = useNavigate()
  const { markAsRead } = useNotificationCenter()

  // Get config for this notification type
  const config = typeConfig[notification.type] || {
    icon: Bell,
    color: 'text-gray-500',
    bgColor: 'bg-gray-50',
  }
  const Icon = config.icon

  // Handle click
  const handleClick = useCallback(async () => {
    // Mark as read if not already
    if (!notification.isRead) {
      try {
        await markAsRead(notification.id)
      } catch (error) {
        console.error('Error marking as read:', error)
      }
    }

    // Navigate based on reference
    if (notification.referenceType && notification.referenceId) {
      const url = getNotificationLink(notification.referenceType, notification.referenceId)
      navigate(url)
    }

    // Call custom onClick handler
    onClick?.()
  }, [notification, markAsRead, navigate, onClick])

  // Format timestamp
  const createdAt = notification.createdAt?.toDate?.() || new Date()
  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true, locale: bg })

  if (compact) {
    return (
      <button
        onClick={handleClick}
        className={`w-full text-left px-3 py-2 hover:bg-gray-50 transition-colors flex items-center gap-2 ${
          !notification.isRead ? 'bg-blue-50/50' : ''
        }`}
      >
        <div
          className={`w-8 h-8 rounded-full ${config.bgColor} flex items-center justify-center flex-shrink-0`}
        >
          <Icon className={`w-4 h-4 ${config.color}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm truncate ${!notification.isRead ? 'font-medium' : ''}`}>
            {notification.title}
          </p>
          <p className="text-xs text-gray-400">{timeAgo}</p>
        </div>
        {!notification.isRead && (
          <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
        )}
      </button>
    )
  }

  return (
    <button
      onClick={handleClick}
      className={`w-full text-left px-2.5 py-2 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 flex gap-2 ${
        !notification.isRead ? 'bg-blue-50/50' : ''
      }`}
    >
      {/* Icon */}
      <div
        className={`w-7 h-7 rounded-full ${config.bgColor} flex items-center justify-center flex-shrink-0`}
      >
        <Icon className={`w-3.5 h-3.5 ${config.color}`} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-1">
          <p
            className={`text-xs text-gray-900 truncate ${
              !notification.isRead ? 'font-semibold' : 'font-medium'
            }`}
          >
            {notification.title}
          </p>
          {!notification.isRead && (
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0 mt-1" />
          )}
        </div>
        <p className="text-[11px] text-gray-600 line-clamp-1">{notification.body}</p>
        <p className="text-[10px] text-gray-400 mt-0.5">{timeAgo}</p>
      </div>
    </button>
  )
}
