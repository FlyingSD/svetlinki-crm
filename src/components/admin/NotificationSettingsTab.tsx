/**
 * NotificationSettingsTab - User notification preferences management
 *
 * @description Admin tab for managing user notification settings
 * Allows admins to view and configure notification preferences for users
 *
 * @features
 * - Channel toggles (Push, Email, InApp)
 * - Per-type notification preferences
 * - Quiet hours configuration
 * - Reset to defaults
 */

import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Bell,
  Mail,
  Smartphone,
  BellRing,
  Moon,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Calendar,
  CreditCard,
  FileText,
  Package,
  User,
  Search,
  AlertCircle,
  Settings,
  Plus,
  X,
  Clock,
  Send,
} from 'lucide-react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useNotificationPreferences } from '@/hooks/useNotificationPreferences'
import { useAuth } from '@/hooks/useAuth'
import { useUsers } from '@/hooks/useUsers'
import type {
  NotificationSystemConfig,
  NotificationPreferences,
  DigestConfig,
  NotificationType,
} from '@/types/notifications'
import { DEFAULT_NOTIFICATION_SYSTEM_CONFIG } from '@/types/notifications'
import toast from 'react-hot-toast'

// Days of week in Bulgarian
const DAYS_OF_WEEK = [
  { value: 0, label: 'Неделя' },
  { value: 1, label: 'Понеделник' },
  { value: 2, label: 'Вторник' },
  { value: 3, label: 'Сряда' },
  { value: 4, label: 'Четвъртък' },
  { value: 5, label: 'Петък' },
  { value: 6, label: 'Събота' },
]

// Notification types for digest
const DIGEST_NOTIFICATION_TYPES: { value: NotificationType; label: string }[] = [
  { value: 'lesson', label: 'Уроци' },
  { value: 'event', label: 'Събития' },
  { value: 'payment_reminder', label: 'Плащания' },
  { value: 'homework', label: 'Домашни' },
  { value: 'inventory_low', label: 'Инвентар' },
]

// Helper to format reminder time
function formatReminderTime(minutes: number): string {
  if (minutes >= 1440) {
    const days = Math.floor(minutes / 1440)
    return `${days} ${days === 1 ? 'ден' : 'дни'}`
  }
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60)
    return `${hours} ${hours === 1 ? 'час' : 'часа'}`
  }
  return `${minutes} мин`
}

// Toggle switch component
function ToggleSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <div
        className={`w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-light rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      />
    </label>
  )
}

// Section header component
function SectionHeader({
  icon: Icon,
  title,
  description,
  iconBg,
  iconColor,
  expanded,
  onToggle,
}: {
  icon: React.ElementType
  title: string
  description: string
  iconBg: string
  iconColor: string
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors rounded-lg"
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 ${iconBg} rounded-lg`}>
          <Icon className={`w-5 h-5 ${iconColor}`} />
        </div>
        <div className="text-left">
          <h4 className="font-medium text-gray-900">{title}</h4>
          <p className="text-sm text-gray-500">{description}</p>
        </div>
      </div>
      {expanded ? (
        <ChevronUp className="w-5 h-5 text-gray-400" />
      ) : (
        <ChevronDown className="w-5 h-5 text-gray-400" />
      )}
    </button>
  )
}

export default function NotificationSettingsTab() {
  const { user, userData } = useAuth()
  const { users } = useUsers()
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>(undefined)
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    channels: true,
    lessons: false,
    events: false,
    payments: false,
    homework: false,
    inventory: false,
    quietHours: false,
    systemConfig: false,
  })

  // System config state (loaded from Firestore)
  const [systemConfig, setSystemConfig] = useState<NotificationSystemConfig>(
    DEFAULT_NOTIFICATION_SYSTEM_CONFIG as NotificationSystemConfig
  )
  const [systemConfigLoading, setSystemConfigLoading] = useState(true)
  const [systemConfigSaving, setSystemConfigSaving] = useState(false)
  const [newOptionValue, setNewOptionValue] = useState<Record<string, string>>({})

  // Load system config from Firestore
  useEffect(() => {
    const loadSystemConfig = async () => {
      try {
        const docRef = doc(db, 'system_config', 'notifications')
        const docSnap = await getDoc(docRef)
        if (docSnap.exists()) {
          setSystemConfig(docSnap.data() as NotificationSystemConfig)
        }
      } catch (err) {
        console.error('Error loading system config:', err)
      } finally {
        setSystemConfigLoading(false)
      }
    }
    void loadSystemConfig()
  }, [])

  // Save system config to Firestore
  const saveSystemConfig = useCallback(
    async (updates: Partial<NotificationSystemConfig>) => {
      if (!user) {
        return
      }
      setSystemConfigSaving(true)
      try {
        const docRef = doc(db, 'system_config', 'notifications')
        const newConfig = {
          ...systemConfig,
          ...updates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        }
        await setDoc(docRef, newConfig, { merge: true })
        setSystemConfig(newConfig as NotificationSystemConfig)
        toast.success('Системните настройки бяха запазени')
      } catch (err) {
        console.error('Error saving system config:', err)
        toast.error('Грешка при запазване')
      } finally {
        setSystemConfigSaving(false)
      }
    },
    [systemConfig, user]
  )

  // Add option to a reminder array
  const addOption = (field: keyof NotificationSystemConfig, value: number) => {
    const currentOptions = (systemConfig[field] as number[]) || []
    if (!currentOptions.includes(value)) {
      const newOptions = [...currentOptions, value].sort((a, b) => a - b)
      void saveSystemConfig({ [field]: newOptions })
    }
    setNewOptionValue((prev) => ({ ...prev, [field]: '' }))
  }

  // Remove option from a reminder array
  const removeOption = (field: keyof NotificationSystemConfig, value: number) => {
    const currentOptions = (systemConfig[field] as number[]) || []
    const newOptions = currentOptions.filter((v) => v !== value)
    void saveSystemConfig({ [field]: newOptions })
  }

  // Get target user ID - either selected user or current user
  const targetUserId = selectedUserId || user?.uid

  const {
    settings,
    isLoading,
    isSaving,
    error,
    updateChannels,
    updatePreferences,
    updateQuietHours,
    resetToDefaults,
  } = useNotificationPreferences(targetUserId)

  // Filter users for selection dropdown
  const filteredUsers = useMemo(() => {
    if (!users) {
      return []
    }
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [users, searchQuery])

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }))
  }

  const handleReminderToggle = async (
    type: keyof NotificationPreferences,
    value: number,
    isActive: boolean,
    field: 'reminderMinutes' | 'reminderDays'
  ) => {
    if (!settings?.preferences) {
      return
    }

    const currentPrefs = settings.preferences[type] as any
    const currentValues = currentPrefs[field] || []

    let newValues: number[]
    if (isActive) {
      newValues = [...currentValues, value].sort((a, b) => b - a)
    } else {
      newValues = currentValues.filter((v: number) => v !== value)
    }

    await updatePreferences({
      [type]: {
        ...currentPrefs,
        [field]: newValues,
      },
    })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на настройки...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <p className="text-gray-900 font-medium mb-2">Грешка при зареждане</p>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Настройки за нотификации</h2>
          <p className="text-gray-600 mt-1">Управление на нотификациите за потребителите</p>
        </div>
        <button onClick={resetToDefaults} disabled={isSaving} className="btn btn-secondary">
          <RotateCcw className="w-4 h-4" />
          Възстанови по подразбиране
        </button>
      </div>

      {/* User Selection (for admins) */}
      {userData?.role === 'admin' && (
        <div className="card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 rounded-lg">
              <User className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Избор на потребител</h3>
              <p className="text-sm text-gray-500">
                Изберете потребител, чиито настройки искате да редактирате
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              className="input pl-10"
              placeholder="Търсене на потребител по име или имейл..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {searchQuery && (
            <div className="mt-2 max-h-48 overflow-y-auto border rounded-lg divide-y">
              {filteredUsers.slice(0, 10).map((u) => (
                <button
                  key={u.id}
                  className={`w-full px-4 py-2 text-left hover:bg-gray-50 transition-colors flex items-center gap-3 ${
                    selectedUserId === u.id ? 'bg-primary-light' : ''
                  }`}
                  onClick={() => {
                    setSelectedUserId(u.id)
                    setSearchQuery('')
                  }}
                >
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white font-medium">
                    {u.name?.charAt(0) || u.email?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{u.name || 'Без име'}</p>
                    <p className="text-sm text-gray-500">{u.email}</p>
                  </div>
                  <span
                    className={`ml-auto text-xs px-2 py-1 rounded-full ${
                      u.role === 'admin'
                        ? 'bg-purple-100 text-purple-700'
                        : u.role === 'teacher'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {u.role === 'admin' ? 'Админ' : u.role === 'teacher' ? 'Учител' : 'Родител'}
                  </span>
                </button>
              ))}
              {filteredUsers.length === 0 && (
                <p className="px-4 py-3 text-gray-500 text-center">Няма намерени потребители</p>
              )}
            </div>
          )}

          {selectedUserId && (
            <div className="mt-3 p-3 bg-primary-light rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <span className="text-sm text-gray-700">
                  Редактиране на настройки за:{' '}
                  <strong>
                    {users?.find((u) => u.id === selectedUserId)?.name || 'Потребител'}
                  </strong>
                </span>
              </div>
              <button
                className="text-sm text-primary hover:underline"
                onClick={() => setSelectedUserId(undefined)}
              >
                Изчисти
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Channels */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Bell className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">Канали за нотификации</h3>
          </div>

          <div className="space-y-4">
            {/* Push notifications */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Smartphone className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="font-medium text-gray-900">Push нотификации</p>
                  <p className="text-sm text-gray-500">Получавайте известия в браузъра</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings?.channels?.push ?? true}
                onChange={(checked) => updateChannels({ push: checked })}
                disabled={isSaving}
              />
            </div>

            {/* Email */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="font-medium text-gray-900">Имейл нотификации</p>
                  <p className="text-sm text-gray-500">Получавайте имейли за важни събития</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings?.channels?.email ?? false}
                onChange={(checked) => updateChannels({ email: checked })}
                disabled={isSaving}
              />
            </div>

            {/* In-App */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <BellRing className="w-5 h-5 text-gray-600" />
                <div>
                  <p className="font-medium text-gray-900">В приложението</p>
                  <p className="text-sm text-gray-500">Показване на известия в системата</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings?.channels?.inApp ?? true}
                onChange={(checked) => updateChannels({ inApp: checked })}
                disabled={isSaving}
              />
            </div>
          </div>
        </div>

        {/* Quiet Hours */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-indigo-50 rounded-lg">
              <Moon className="w-6 h-6 text-indigo-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900">Тихи часове</h3>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">Активирай тихи часове</p>
                <p className="text-sm text-gray-500">Без нотификации през нощта</p>
              </div>
              <ToggleSwitch
                checked={settings?.quietHours?.enabled ?? true}
                onChange={(checked) => updateQuietHours({ enabled: checked })}
                disabled={isSaving}
              />
            </div>

            {settings?.quietHours?.enabled && (
              <div className="p-4 bg-indigo-50 rounded-lg space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Начало</label>
                    <select
                      className="input"
                      value={settings?.quietHours?.startHour ?? 22}
                      onChange={(e) => updateQuietHours({ startHour: parseInt(e.target.value) })}
                      disabled={isSaving}
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>
                          {i.toString().padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Край</label>
                    <select
                      className="input"
                      value={settings?.quietHours?.endHour ?? 7}
                      onChange={(e) => updateQuietHours({ endHour: parseInt(e.target.value) })}
                      disabled={isSaving}
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>
                          {i.toString().padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-sm text-indigo-700">
                  Нотификациите ще бъдат задържани от{' '}
                  {settings?.quietHours?.startHour?.toString().padStart(2, '0')}:00 до{' '}
                  {settings?.quietHours?.endHour?.toString().padStart(2, '0')}:00
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Per-type Preferences */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-purple-50 rounded-lg">
            <Bell className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">Настройки по тип</h3>
            <p className="text-sm text-gray-500">Конфигурирайте напомняния за всеки тип събитие</p>
          </div>
        </div>

        <div className="divide-y">
          {/* Lessons */}
          <div>
            <SectionHeader
              icon={BookOpen}
              title="Уроци"
              description="Напомняния за предстоящи уроци"
              iconBg="bg-blue-50"
              iconColor="text-blue-600"
              expanded={expandedSections.lessons}
              onToggle={() => toggleSection('lessons')}
            />
            {expandedSections.lessons && (
              <div className="px-4 pb-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Активирани</span>
                  <ToggleSwitch
                    checked={settings?.preferences?.lessons?.enabled ?? true}
                    onChange={(checked) =>
                      updatePreferences({
                        lessons: {
                          enabled: checked,
                          reminderMinutes: settings?.preferences?.lessons?.reminderMinutes ?? [60],
                        },
                      })
                    }
                    disabled={isSaving}
                  />
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-2">Напомняне преди:</p>
                  <div className="flex flex-wrap gap-2">
                    {(systemConfig.lessonReminderOptions || [15, 30, 60, 120, 1440]).map((mins) => {
                      const isActive =
                        settings?.preferences?.lessons?.reminderMinutes?.includes(mins) ?? false
                      return (
                        <button
                          key={mins}
                          onClick={() =>
                            handleReminderToggle('lessons', mins, !isActive, 'reminderMinutes')
                          }
                          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                            isActive
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                          disabled={isSaving}
                        >
                          {formatReminderTime(mins)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Events */}
          <div>
            <SectionHeader
              icon={Calendar}
              title="Събития"
              description="Напомняния за събития и мероприятия"
              iconBg="bg-green-50"
              iconColor="text-green-600"
              expanded={expandedSections.events}
              onToggle={() => toggleSection('events')}
            />
            {expandedSections.events && (
              <div className="px-4 pb-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Активирани</span>
                  <ToggleSwitch
                    checked={settings?.preferences?.events?.enabled ?? true}
                    onChange={(checked) =>
                      updatePreferences({
                        events: {
                          enabled: checked,
                          reminderMinutes: settings?.preferences?.events?.reminderMinutes ?? [
                            1440, 60,
                          ],
                        },
                      })
                    }
                    disabled={isSaving}
                  />
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-2">Напомняне преди:</p>
                  <div className="flex flex-wrap gap-2">
                    {(systemConfig.eventReminderOptions || [60, 120, 1440, 10080]).map((mins) => {
                      const isActive =
                        settings?.preferences?.events?.reminderMinutes?.includes(mins) ?? false
                      return (
                        <button
                          key={mins}
                          onClick={() =>
                            handleReminderToggle('events', mins, !isActive, 'reminderMinutes')
                          }
                          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                            isActive
                              ? 'bg-green-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                          disabled={isSaving}
                        >
                          {formatReminderTime(mins)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Payments */}
          <div>
            <SectionHeader
              icon={CreditCard}
              title="Плащания"
              description="Напомняния за предстоящи плащания"
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
              expanded={expandedSections.payments}
              onToggle={() => toggleSection('payments')}
            />
            {expandedSections.payments && (
              <div className="px-4 pb-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Активирани</span>
                  <ToggleSwitch
                    checked={settings?.preferences?.payments?.enabled ?? true}
                    onChange={(checked) =>
                      updatePreferences({
                        payments: {
                          enabled: checked,
                          reminderDays: settings?.preferences?.payments?.reminderDays ?? [7, 3, 1],
                          overdueAlerts: settings?.preferences?.payments?.overdueAlerts ?? true,
                        },
                      })
                    }
                    disabled={isSaving}
                  />
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-2">Напомняне преди (дни):</p>
                  <div className="flex flex-wrap gap-2">
                    {(systemConfig.paymentReminderOptions || [1, 3, 7, 14]).map((days) => {
                      const isActive =
                        settings?.preferences?.payments?.reminderDays?.includes(days) ?? false
                      return (
                        <button
                          key={days}
                          onClick={() =>
                            handleReminderToggle('payments', days, !isActive, 'reminderDays')
                          }
                          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                            isActive
                              ? 'bg-amber-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                          disabled={isSaving}
                        >
                          {days} {days === 1 ? 'ден' : 'дни'}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm text-gray-600">Известия за просрочени плащания</span>
                  <ToggleSwitch
                    checked={settings?.preferences?.payments?.overdueAlerts ?? true}
                    onChange={(checked) =>
                      updatePreferences({
                        payments: {
                          enabled: settings?.preferences?.payments?.enabled ?? true,
                          reminderDays: settings?.preferences?.payments?.reminderDays ?? [7, 3, 1],
                          overdueAlerts: checked,
                        },
                      })
                    }
                    disabled={isSaving}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Homework */}
          <div>
            <SectionHeader
              icon={FileText}
              title="Домашни"
              description="Напомняния за крайни срокове"
              iconBg="bg-rose-50"
              iconColor="text-rose-600"
              expanded={expandedSections.homework}
              onToggle={() => toggleSection('homework')}
            />
            {expandedSections.homework && (
              <div className="px-4 pb-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Активирани</span>
                  <ToggleSwitch
                    checked={settings?.preferences?.homework?.enabled ?? true}
                    onChange={(checked) =>
                      updatePreferences({
                        homework: {
                          enabled: checked,
                          reminderDays: settings?.preferences?.homework?.reminderDays ?? [2, 1],
                        },
                      })
                    }
                    disabled={isSaving}
                  />
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-2">Напомняне преди (дни):</p>
                  <div className="flex flex-wrap gap-2">
                    {(systemConfig.homeworkReminderOptions || [1, 2, 3]).map((days) => {
                      const isActive =
                        settings?.preferences?.homework?.reminderDays?.includes(days) ?? false
                      return (
                        <button
                          key={days}
                          onClick={() =>
                            handleReminderToggle('homework', days, !isActive, 'reminderDays')
                          }
                          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                            isActive
                              ? 'bg-rose-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                          disabled={isSaving}
                        >
                          {days} {days === 1 ? 'ден' : 'дни'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Inventory (admin only) */}
          {userData?.role === 'admin' && (
            <div>
              <SectionHeader
                icon={Package}
                title="Инвентар"
                description="Известия за ниски наличности"
                iconBg="bg-cyan-50"
                iconColor="text-cyan-600"
                expanded={expandedSections.inventory}
                onToggle={() => toggleSection('inventory')}
              />
              {expandedSections.inventory && (
                <div className="px-4 pb-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Активирани</span>
                    <ToggleSwitch
                      checked={settings?.preferences?.inventory?.enabled ?? true}
                      onChange={(checked) =>
                        updatePreferences({
                          inventory: { enabled: checked },
                        })
                      }
                      disabled={isSaving}
                    />
                  </div>
                  <p className="text-sm text-gray-500">
                    Ще получавате известия, когато наличността на артикул падне под минимума.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* System Config (admin only) */}
      {userData?.role === 'admin' && (
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-gray-100 rounded-lg">
              <Settings className="w-6 h-6 text-gray-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Системни настройки</h3>
              <p className="text-sm text-gray-500">Конфигурирайте наличните опции за напомняния</p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Lesson Reminder Options */}
            <div>
              <label className="label">Опции за напомняне - Уроци (минути)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(systemConfig.lessonReminderOptions || []).map((mins) => (
                  <span
                    key={mins}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-100 text-blue-800 rounded-full text-sm"
                  >
                    {formatReminderTime(mins)}
                    <button
                      onClick={() => removeOption('lessonReminderOptions', mins)}
                      className="hover:text-blue-600"
                      disabled={systemConfigSaving}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  className="input w-32"
                  placeholder="Минути"
                  value={newOptionValue.lessonReminderOptions || ''}
                  onChange={(e) =>
                    setNewOptionValue((prev) => ({
                      ...prev,
                      lessonReminderOptions: e.target.value,
                    }))
                  }
                />
                <button
                  onClick={() => {
                    const val = parseInt(newOptionValue.lessonReminderOptions || '0')
                    if (val > 0) {
                      addOption('lessonReminderOptions', val)
                    }
                  }}
                  className="btn btn-secondary"
                  disabled={systemConfigSaving}
                >
                  <Plus className="w-4 h-4" />
                  Добави
                </button>
              </div>
            </div>

            {/* Event Reminder Options */}
            <div>
              <label className="label">Опции за напомняне - Събития (минути)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(systemConfig.eventReminderOptions || []).map((mins) => (
                  <span
                    key={mins}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-800 rounded-full text-sm"
                  >
                    {formatReminderTime(mins)}
                    <button
                      onClick={() => removeOption('eventReminderOptions', mins)}
                      className="hover:text-green-600"
                      disabled={systemConfigSaving}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  className="input w-32"
                  placeholder="Минути"
                  value={newOptionValue.eventReminderOptions || ''}
                  onChange={(e) =>
                    setNewOptionValue((prev) => ({ ...prev, eventReminderOptions: e.target.value }))
                  }
                />
                <button
                  onClick={() => {
                    const val = parseInt(newOptionValue.eventReminderOptions || '0')
                    if (val > 0) {
                      addOption('eventReminderOptions', val)
                    }
                  }}
                  className="btn btn-secondary"
                  disabled={systemConfigSaving}
                >
                  <Plus className="w-4 h-4" />
                  Добави
                </button>
              </div>
            </div>

            {/* Payment Reminder Options */}
            <div>
              <label className="label">Опции за напомняне - Плащания (дни)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(systemConfig.paymentReminderOptions || []).map((days) => (
                  <span
                    key={days}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-800 rounded-full text-sm"
                  >
                    {days} {days === 1 ? 'ден' : 'дни'}
                    <button
                      onClick={() => removeOption('paymentReminderOptions', days)}
                      className="hover:text-amber-600"
                      disabled={systemConfigSaving}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  className="input w-32"
                  placeholder="Дни"
                  value={newOptionValue.paymentReminderOptions || ''}
                  onChange={(e) =>
                    setNewOptionValue((prev) => ({
                      ...prev,
                      paymentReminderOptions: e.target.value,
                    }))
                  }
                />
                <button
                  onClick={() => {
                    const val = parseInt(newOptionValue.paymentReminderOptions || '0')
                    if (val > 0) {
                      addOption('paymentReminderOptions', val)
                    }
                  }}
                  className="btn btn-secondary"
                  disabled={systemConfigSaving}
                >
                  <Plus className="w-4 h-4" />
                  Добави
                </button>
              </div>
            </div>

            {/* Homework Reminder Options */}
            <div>
              <label className="label">Опции за напомняне - Домашни (дни)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {(systemConfig.homeworkReminderOptions || []).map((days) => (
                  <span
                    key={days}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-100 text-rose-800 rounded-full text-sm"
                  >
                    {days} {days === 1 ? 'ден' : 'дни'}
                    <button
                      onClick={() => removeOption('homeworkReminderOptions', days)}
                      className="hover:text-rose-600"
                      disabled={systemConfigSaving}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  className="input w-32"
                  placeholder="Дни"
                  value={newOptionValue.homeworkReminderOptions || ''}
                  onChange={(e) =>
                    setNewOptionValue((prev) => ({
                      ...prev,
                      homeworkReminderOptions: e.target.value,
                    }))
                  }
                />
                <button
                  onClick={() => {
                    const val = parseInt(newOptionValue.homeworkReminderOptions || '0')
                    if (val > 0) {
                      addOption('homeworkReminderOptions', val)
                    }
                  }}
                  className="btn btn-secondary"
                  disabled={systemConfigSaving}
                >
                  <Plus className="w-4 h-4" />
                  Добави
                </button>
              </div>
            </div>

            <p className="text-sm text-gray-500 mt-4">
              Промените се запазват автоматично и се прилагат за всички потребители.
            </p>
          </div>
        </div>
      )}

      {/* Email Digest Configuration (admin only) */}
      {userData?.role === 'admin' && (
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Send className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Email Digest</h3>
              <p className="text-sm text-gray-500">
                Автоматични обобщени имейли с предстоящи събития
              </p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Daily Digest */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-blue-600" />
                  <div>
                    <h4 className="font-medium text-gray-900">Дневен Digest</h4>
                    <p className="text-sm text-gray-500">Изпраща се всеки ден</p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={systemConfig.dailyDigest?.enabled ?? false}
                  onChange={(checked) =>
                    saveSystemConfig({
                      dailyDigest: {
                        ...systemConfig.dailyDigest,
                        enabled: checked,
                        hour: systemConfig.dailyDigest?.hour ?? 8,
                        types: systemConfig.dailyDigest?.types ?? [
                          'lesson',
                          'payment_reminder',
                          'homework',
                        ],
                      },
                    })
                  }
                  disabled={systemConfigSaving}
                />
              </div>

              {systemConfig.dailyDigest?.enabled && (
                <div className="space-y-4 pt-4 border-t">
                  <div>
                    <label className="label">Час на изпращане</label>
                    <select
                      className="input w-40"
                      value={systemConfig.dailyDigest?.hour ?? 8}
                      onChange={(e) =>
                        saveSystemConfig({
                          dailyDigest: {
                            ...systemConfig.dailyDigest,
                            enabled: true,
                            hour: parseInt(e.target.value),
                            types: systemConfig.dailyDigest?.types ?? [],
                          },
                        })
                      }
                      disabled={systemConfigSaving}
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>
                          {i.toString().padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label">Какво да включва</label>
                    <div className="flex flex-wrap gap-2">
                      {DIGEST_NOTIFICATION_TYPES.map((type) => {
                        const isActive =
                          systemConfig.dailyDigest?.types?.includes(type.value) ?? false
                        return (
                          <button
                            key={type.value}
                            onClick={() => {
                              const currentTypes = systemConfig.dailyDigest?.types ?? []
                              const newTypes = isActive
                                ? currentTypes.filter((t) => t !== type.value)
                                : [...currentTypes, type.value]
                              void saveSystemConfig({
                                dailyDigest: {
                                  ...systemConfig.dailyDigest,
                                  enabled: true,
                                  hour: systemConfig.dailyDigest?.hour ?? 8,
                                  types: newTypes,
                                },
                              })
                            }}
                            className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                              isActive
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                            disabled={systemConfigSaving}
                          >
                            {type.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Weekly Digest */}
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-green-600" />
                  <div>
                    <h4 className="font-medium text-gray-900">Седмичен Digest</h4>
                    <p className="text-sm text-gray-500">Изпраща се веднъж седмично</p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={systemConfig.weeklyDigest?.enabled ?? false}
                  onChange={(checked) =>
                    saveSystemConfig({
                      weeklyDigest: {
                        ...systemConfig.weeklyDigest,
                        enabled: checked,
                        hour: systemConfig.weeklyDigest?.hour ?? 9,
                        dayOfWeek: systemConfig.weeklyDigest?.dayOfWeek ?? 1,
                        types: systemConfig.weeklyDigest?.types ?? [
                          'lesson',
                          'payment_reminder',
                          'homework',
                          'event',
                        ],
                      },
                    })
                  }
                  disabled={systemConfigSaving}
                />
              </div>

              {systemConfig.weeklyDigest?.enabled && (
                <div className="space-y-4 pt-4 border-t">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label">Ден от седмицата</label>
                      <select
                        className="input"
                        value={systemConfig.weeklyDigest?.dayOfWeek ?? 1}
                        onChange={(e) =>
                          saveSystemConfig({
                            weeklyDigest: {
                              ...systemConfig.weeklyDigest,
                              enabled: true,
                              dayOfWeek: parseInt(e.target.value),
                              hour: systemConfig.weeklyDigest?.hour ?? 9,
                              types: systemConfig.weeklyDigest?.types ?? [],
                            },
                          })
                        }
                        disabled={systemConfigSaving}
                      >
                        {DAYS_OF_WEEK.map((day) => (
                          <option key={day.value} value={day.value}>
                            {day.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Час на изпращане</label>
                      <select
                        className="input"
                        value={systemConfig.weeklyDigest?.hour ?? 9}
                        onChange={(e) =>
                          saveSystemConfig({
                            weeklyDigest: {
                              ...systemConfig.weeklyDigest,
                              enabled: true,
                              hour: parseInt(e.target.value),
                              dayOfWeek: systemConfig.weeklyDigest?.dayOfWeek ?? 1,
                              types: systemConfig.weeklyDigest?.types ?? [],
                            },
                          })
                        }
                        disabled={systemConfigSaving}
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>
                            {i.toString().padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="label">Какво да включва</label>
                    <div className="flex flex-wrap gap-2">
                      {DIGEST_NOTIFICATION_TYPES.map((type) => {
                        const isActive =
                          systemConfig.weeklyDigest?.types?.includes(type.value) ?? false
                        return (
                          <button
                            key={type.value}
                            onClick={() => {
                              const currentTypes = systemConfig.weeklyDigest?.types ?? []
                              const newTypes = isActive
                                ? currentTypes.filter((t) => t !== type.value)
                                : [...currentTypes, type.value]
                              void saveSystemConfig({
                                weeklyDigest: {
                                  ...systemConfig.weeklyDigest,
                                  enabled: true,
                                  hour: systemConfig.weeklyDigest?.hour ?? 9,
                                  dayOfWeek: systemConfig.weeklyDigest?.dayOfWeek ?? 1,
                                  types: newTypes,
                                },
                              })
                            }}
                            className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                              isActive
                                ? 'bg-green-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                            disabled={systemConfigSaving}
                          >
                            {type.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <p className="text-sm text-gray-500">
              Digest имейлите се изпращат на всички потребители с включен Email канал. Съдържат
              обобщение на предстоящите уроци, плащания и събития.
            </p>
          </div>
        </div>
      )}

      {/* Saving indicator */}
      {(isSaving || systemConfigSaving) && (
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4 right-4 bg-white shadow-lg rounded-lg px-4 py-3 flex items-center gap-3 border z-50">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-600">Запазване...</span>
        </div>
      )}
    </div>
  )
}
