/**
 * NotificationTestPage - Test Page for FCM Notifications
 *
 * @description Development page to test notification system functionality.
 * Allows testing FCM registration, permissions, and sending test notifications.
 *
 * @note This page should only be used in development/testing environments.
 */

import { useState } from 'react'
import { doc, setDoc, Timestamp, collection } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import {
  Bell,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Send,
  RefreshCw,
  Loader2,
  Smartphone,
  Key,
  Shield,
  Calendar,
  CreditCard,
  BookOpen,
  Package,
  Zap,
  Clock,
  UserCog,
  Coins,
  MessageSquare,
} from 'lucide-react'
import { db, app } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useFCM } from '@/hooks/useFCM'
import { useNotificationCenter } from '@/hooks/useNotificationCenter'
import { useAuth } from '@/hooks/useAuth'
import { isFCMSupported, getDeviceInfo, VAPID_KEY } from '@/lib/fcm'
import type { NotificationType, NotificationPriority } from '@/types/notifications'
import toast from 'react-hot-toast'

// Initialize Firebase Functions - must match deployed region
const functions = getFunctions(app, 'europe-west1')

// Test notification templates
const testNotifications: Array<{
  type: NotificationType
  title: string
  body: string
  priority: NotificationPriority
  icon: typeof Bell
}> = [
  {
    type: 'lesson',
    title: 'Тестов урок след 1 час',
    body: 'Група "Начинаещи" - Пиано, 14:00',
    priority: 'medium',
    icon: Calendar,
  },
  {
    type: 'event',
    title: 'Тестово събитие утре',
    body: 'Коледен концерт в музикалната зала',
    priority: 'medium',
    icon: Calendar,
  },
  {
    type: 'payment_reminder',
    title: 'Напомняне за плащане',
    body: 'Иван Петров - дължима такса 150 лв.',
    priority: 'high',
    icon: CreditCard,
  },
  {
    type: 'payment_overdue',
    title: 'Просрочено плащане!',
    body: 'Мария Иванова - 5 дни закъснение',
    priority: 'critical',
    icon: AlertTriangle,
  },
  {
    type: 'homework',
    title: 'Домашна работа до утре',
    body: 'Група "Напреднали" - Piano Sonata No. 8',
    priority: 'medium',
    icon: BookOpen,
  },
  {
    type: 'inventory_low',
    title: 'Ниска наличност!',
    body: 'Нотни листи - остават само 5 броя',
    priority: 'high',
    icon: Package,
  },
  {
    type: 'homework_verified',
    title: 'Домашното е проверено',
    body: 'Иван Петров - 15 реда одобрени',
    priority: 'medium',
    icon: CheckCircle,
  },
  {
    type: 'tokens_awarded',
    title: '🪙 Токените са получени',
    body: 'Мария Иванова получи +5 токена',
    priority: 'low',
    icon: Coins,
  },
  {
    type: 'teacher_note',
    title: '📬 Имате нова бележка от учителя',
    body: 'Учител Георгиев: Моля носете нотните...',
    priority: 'high',
    icon: MessageSquare,
  },
  {
    type: 'homework_logged_daily',
    title: 'Иван Петров приключи с домашното',
    body: '25/30 реда (5 реда днес)',
    priority: 'low',
    icon: BookOpen,
  },
]

export default function NotificationTestPage() {
  const { user } = useAuth()
  const {
    permission,
    token,
    loading: fcmLoading,
    isSupported,
    isEnabled,
    requestPermission,
  } = useFCM()
  const {
    notifications,
    unreadCount,
    loading: notificationsLoading,
    refresh,
  } = useNotificationCenter({ maxNotifications: 50 })

  const [sendingType, setSendingType] = useState<NotificationType | null>(null)
  const [sendingPush, setSendingPush] = useState(false)
  const [triggeringReminders, setTriggeringReminders] = useState(false)
  const [refreshingClaims, setRefreshingClaims] = useState(false)

  // Send real push notification via Cloud Function
  const sendRealPushNotification = async () => {
    if (!user) {
      toast.error('Трябва да сте влезли в профила си')
      return
    }

    setSendingPush(true)

    try {
      const sendTestPush = httpsCallable<
        { title?: string; body?: string },
        { success: boolean; message: string; sentCount?: number; errors?: string[] }
      >(functions, 'sendTestPushNotification')

      const result = await sendTestPush({
        title: '🔔 Тестов Push!',
        body: `Това е реално push известие. Време: ${new Date().toLocaleTimeString('bg-BG')}`,
      })

      if (result.data.success) {
        toast.success(result.data.message)
      } else {
        toast.error(result.data.message)
      }
    } catch (error) {
      console.error('Error sending push notification:', error)
      toast.error('Грешка при изпращане на push')
    } finally {
      setSendingPush(false)
    }
  }

  // Refresh custom claims
  const refreshClaims = async () => {
    if (!user) {
      toast.error('Трябва да сте влезли в профила си')
      return
    }

    setRefreshingClaims(true)

    try {
      const refreshCustomClaims = httpsCallable<
        Record<string, never>,
        { success: boolean; message: string; claims: { role: string } }
      >(functions, 'refreshCustomClaims')

      const result = await refreshCustomClaims({})

      if (result.data.success) {
        toast.success(`Claims обновени! Role: ${result.data.claims.role}. Моля, излезте и влезте отново.`)
      }
    } catch (error: unknown) {
      console.error('Error refreshing claims:', error)
      const errorMessage = error instanceof Error ? error.message : 'Неизвестна грешка'
      toast.error(`Грешка: ${errorMessage}`)
    } finally {
      setRefreshingClaims(false)
    }
  }

  // Trigger reminders manually (admin only)
  const triggerRemindersManually = async () => {
    if (!user) {
      toast.error('Трябва да сте влезли в профила си')
      return
    }

    setTriggeringReminders(true)

    try {
      const triggerReminders = httpsCallable<
        Record<string, never>,
        { success: boolean; message: string; stats: { lessons: number; payments: number; homework: number; errors: number } }
      >(functions, 'triggerRemindersManually')

      const result = await triggerReminders({})

      if (result.data.success) {
        toast.success(result.data.message)
        // Refresh notifications list
        setTimeout(() => refresh(), 1000)
      } else {
        toast.error('Грешка при обработка на напомняния')
      }
    } catch (error: unknown) {
      console.error('Error triggering reminders:', error)
      const errorMessage = error instanceof Error ? error.message : 'Неизвестна грешка'
      if (errorMessage.includes('permission-denied')) {
        toast.error('Само админи могат да тестват напомняния')
      } else {
        toast.error(`Грешка: ${errorMessage}`)
      }
    } finally {
      setTriggeringReminders(false)
    }
  }

  // Send test notification to Firestore
  const sendTestNotification = async (template: (typeof testNotifications)[0]) => {
    if (!user) {
      toast.error('Трябва да сте влезли в профила си')
      return
    }

    setSendingType(template.type)

    try {
      // Create notification document in Firestore
      const notificationRef = doc(collection(db, COLLECTIONS.NOTIFICATIONS))
      await setDoc(notificationRef, {
        userId: user.uid,
        type: template.type,
        title: template.title,
        body: template.body,
        priority: template.priority,
        referenceType: null,
        referenceId: null,
        isRead: false,
        readAt: null,
        channels: {
          inApp: true,
          push: false, // Only in-app for testing
          email: false,
        },
        createdAt: Timestamp.now(),
      })

      toast.success(`Тестова нотификация "${template.type}" изпратена!`)

      // Refresh notifications list
      setTimeout(() => refresh(), 500)
    } catch (error) {
      console.error('Error sending test notification:', error)
      toast.error('Грешка при изпращане')
    } finally {
      setSendingType(null)
    }
  }

  // Status indicator component
  const StatusIndicator = ({
    ok,
    label,
    value,
  }: {
    ok: boolean
    label: string
    value: string
  }) => (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      {ok ? (
        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
      ) : (
        <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-700">{label}</p>
        <p className="text-xs text-gray-500 truncate">{value}</p>
      </div>
    </div>
  )

  const deviceInfo = getDeviceInfo()

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Bell className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Тест на Нотификации
              </h1>
              <p className="text-gray-500">
                Проверка на FCM и системата за известия
              </p>
            </div>
          </div>
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <p className="text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 inline mr-2" />
              Тази страница е само за тестване в development среда.
            </p>
          </div>
        </div>

        {/* FCM Status */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-gray-400" />
            FCM Статус
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <StatusIndicator
              ok={isFCMSupported()}
              label="Browser Support"
              value={isFCMSupported() ? 'Поддържа се' : 'Не се поддържа'}
            />
            <StatusIndicator
              ok={!!VAPID_KEY}
              label="VAPID Key"
              value={VAPID_KEY ? `${VAPID_KEY.slice(0, 20)}...` : 'Не е конфигуриран'}
            />
            <StatusIndicator
              ok={permission === 'granted'}
              label="Permission"
              value={
                permission === 'granted'
                  ? 'Разрешено'
                  : permission === 'denied'
                  ? 'Отказано'
                  : 'Не е поискано'
              }
            />
            <StatusIndicator
              ok={!!token}
              label="FCM Token"
              value={token ? `${token.slice(0, 30)}...` : 'Няма токен'}
            />
          </div>

          {/* Device Info */}
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Smartphone className="w-4 h-4" />
              <span>
                Device: {deviceInfo.device} | Browser: {deviceInfo.browser}
              </span>
            </div>
          </div>

          {/* Request Permission Button */}
          {permission !== 'granted' && isSupported && (
            <button
              onClick={requestPermission}
              disabled={fcmLoading}
              className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50"
            >
              {fcmLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Key className="w-5 h-5" />
              )}
              Поискай разрешение за нотификации
            </button>
          )}

          {isEnabled && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-800 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                FCM е активен и готов за нотификации!
              </p>
            </div>
          )}

          {/* Test Push Button */}
          {permission === 'granted' && (
            <div className="mt-4 p-4 bg-gradient-to-r from-violet-50 to-purple-50 border border-violet-200 rounded-lg">
              <h3 className="font-medium text-violet-900 flex items-center gap-2 mb-2">
                <Zap className="w-5 h-5" />
                Тест на Push Notification
              </h3>
              <p className="text-sm text-violet-700 mb-3">
                Изпратете реално push известие чрез Cloud Functions.
                <br />
                <strong>Съвет:</strong> Минимизирайте браузъра за да видите известието в системния tray.
              </p>
              <button
                onClick={sendRealPushNotification}
                disabled={sendingPush}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors disabled:opacity-50"
              >
                {sendingPush ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Изпращане...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    Изпрати Push Notification
                  </>
                )}
              </button>
            </div>
          )}

          {/* Trigger Reminders Button */}
          <div className="mt-4 p-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-lg">
            <h3 className="font-medium text-amber-900 flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5" />
              Тест на Scheduled Reminders
            </h3>
            <p className="text-sm text-amber-700 mb-3">
              Ръчно задейства processReminders функцията.
              <br />
              Проверява за: уроци след 1ч, плащания 2-3 дни, домашни 2-3 дни.
            </p>
            <button
              onClick={triggerRemindersManually}
              disabled={triggeringReminders}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors disabled:opacity-50"
            >
              {triggeringReminders ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Обработка...
                </>
              ) : (
                <>
                  <Clock className="w-5 h-5" />
                  Изпълни processReminders
                </>
              )}
            </button>
          </div>

          {/* Refresh Claims Button */}
          <div className="mt-4 p-4 bg-gradient-to-r from-gray-50 to-slate-50 border border-gray-200 rounded-lg">
            <h3 className="font-medium text-gray-900 flex items-center gap-2 mb-2">
              <UserCog className="w-5 h-5" />
              Обнови Custom Claims
            </h3>
            <p className="text-sm text-gray-600 mb-3">
              Ако получавате "permission-denied" грешки, обновете claims и излезте/влезте.
            </p>
            <button
              onClick={refreshClaims}
              disabled={refreshingClaims}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              {refreshingClaims ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Обновяване...
                </>
              ) : (
                <>
                  <UserCog className="w-5 h-5" />
                  Refresh Custom Claims
                </>
              )}
            </button>
          </div>
        </div>

        {/* Test Notifications */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Send className="w-5 h-5 text-gray-400" />
              Изпрати Тестова Нотификация
            </h2>
            <button
              onClick={refresh}
              disabled={notificationsLoading}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Обнови списъка"
            >
              <RefreshCw
                className={`w-5 h-5 text-gray-500 ${
                  notificationsLoading ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>

          <p className="text-sm text-gray-500 mb-4">
            Тези нотификации ще се появят в NotificationBell dropdown-а.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {testNotifications.map((template) => {
              const Icon = template.icon
              const isSending = sendingType === template.type
              return (
                <button
                  key={template.type}
                  onClick={() => sendTestNotification(template)}
                  disabled={isSending || !user}
                  className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:border-primary hover:bg-primary/5 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                    {isSending ? (
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    ) : (
                      <Icon className="w-5 h-5 text-gray-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm">
                      {template.type}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {template.title}
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      template.priority === 'critical'
                        ? 'bg-red-100 text-red-700'
                        : template.priority === 'high'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {template.priority}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Current Notifications */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-gray-400" />
            Текущи Нотификации
            {unreadCount > 0 && (
              <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">
                {unreadCount} непрочетени
              </span>
            )}
          </h2>

          {notificationsLoading ? (
            <div className="text-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400 mx-auto" />
              <p className="text-sm text-gray-500 mt-2">Зареждане...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-8">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">Няма нотификации</p>
              <p className="text-sm text-gray-400 mt-1">
                Изпратете тестова нотификация горе
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-lg border ${
                    n.isRead
                      ? 'bg-white border-gray-200'
                      : 'bg-blue-50 border-blue-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs bg-gray-100 px-2 py-0.5 rounded">
                          {n.type}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded ${
                            n.priority === 'critical'
                              ? 'bg-red-100 text-red-700'
                              : n.priority === 'high'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {n.priority}
                        </span>
                        {!n.isRead && (
                          <span className="w-2 h-2 bg-blue-500 rounded-full" />
                        )}
                      </div>
                      <p className="font-medium text-gray-900 mt-1">{n.title}</p>
                      <p className="text-sm text-gray-600">{n.body}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {n.createdAt?.toDate?.().toLocaleString('bg-BG') || 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold mb-4">Инструкции за тестване</h2>
          <ol className="list-decimal list-inside space-y-2 text-sm text-gray-600">
            <li>
              Проверете FCM статуса горе - всички индикатори трябва да са зелени
            </li>
            <li>
              Ако Permission е "Не е поискано", натиснете бутона за разрешение
            </li>
            <li>Изпратете тестова нотификация от секцията по-горе</li>
            <li>
              Проверете дали се появява в{' '}
              <strong>NotificationBell</strong> в header-а
            </li>
            <li>
              Проверете дали badge-ът показва правилен брой непрочетени
            </li>
            <li>Кликнете на нотификация за да я маркирате като прочетена</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
