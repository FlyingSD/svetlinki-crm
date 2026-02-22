/**
 * NotificationSettingsTab - Unified Bento Grid UI for Notifications
 *
 * Combines:
 * - Notification templates (text editing)
 * - Reminder timing settings
 * - Channel preferences
 * - Quiet hours & digest
 *
 * Design: "Don't Make Me Think" approach with tooltips
 */

import { useState, useEffect, useCallback } from 'react'
import {
  Bell,
  Mail,
  Smartphone,
  BellRing,
  Moon,
  Calendar,
  CreditCard,
  BookOpen,
  MessageSquare,
  Coins,
  Package,
  HelpCircle,
  X,
  Save,
  Eye,
  Loader2,
  Clock,
  Send,
  AlertCircle,
  Settings,
  Info,
  Plus,
} from 'lucide-react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useTemplates, type NotificationTemplate } from '@/hooks/useTemplates'
import { useNotificationPreferences } from '@/hooks/useNotificationPreferences'
import { useAuth } from '@/hooks/useAuth'
import type { NotificationSystemConfig } from '@/types/notifications'
import { DEFAULT_NOTIFICATION_SYSTEM_CONFIG } from '@/types/notifications'
import ManualEmailModal from './ManualEmailModal'
import toast from 'react-hot-toast'

// ============================================================================
// TOOLTIP COMPONENT
// ============================================================================
function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false)

  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow(!show)}
      >
        {children}
      </div>
      {show && (
        <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg shadow-lg max-w-xs whitespace-normal">
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  )
}

// ============================================================================
// TOGGLE SWITCH
// ============================================================================
function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean
  onChange: (val: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`relative w-11 h-6 rounded-full transition-colors ${
        checked ? 'bg-primary' : 'bg-gray-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

// ============================================================================
// SAMPLE VALUES FOR PREVIEW
// ============================================================================
const SAMPLE_VALUES: Record<string, string> = {
  studentName: 'Иван Иванов',
  groupName: 'Група A',
  time: '14:00',
  timeUntil: '1 час',
  amount: '80 лв',
  tokenAmount: '80', // Tokens without currency
  dueDate: '15.01.2026',
  daysUntil: '3',
  daysOverdue: '2',
  rowsVerified: '5',
  teacherName: 'г-жа Петрова',
  notePreview: 'Моля, носете тетрадка...',
  itemName: 'Маркери',
  currentStock: '5',
  minStock: '10',
}

function renderPreview(text: string): string {
  let result = text
  Object.entries(SAMPLE_VALUES).forEach(([key, value]) => {
    result = result.split(`{${key}}`).join(value)
  })
  return result
}

// ============================================================================
// NOTIFICATION CATEGORY DEFINITIONS
// ============================================================================
interface CategoryConfig {
  id: string
  name: string
  icon: React.ElementType
  color: string
  bgColor: string
  description: string
  tooltip: string
  templates: {
    key: string
    label: string
    tooltip: string
  }[]
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: 'lessons',
    name: 'Напомняне за урок',
    icon: BookOpen,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    description: 'Родителите получават напомняне преди урок',
    tooltip: 'Системата автоматично изпраща напомняния на родителите преди уроци на техните деца',
    templates: [
      {
        key: 'lesson_1h',
        label: '1 час преди',
        tooltip: 'Напомняне 1 час преди началото на урока',
      },
      {
        key: 'lesson_3h',
        label: '3 часа преди',
        tooltip: 'Напомняне 3 часа преди началото на урока',
      },
      { key: 'lesson_1day', label: '1 ден преди', tooltip: 'Напомняне 1 ден преди урока' },
    ],
  },
  {
    id: 'payments',
    name: 'Напомняне за плащане',
    icon: CreditCard,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    description: 'Родителите получават напомняне за предстоящи плащания',
    tooltip: 'Автоматични напомняния за месечни такси преди и след падежа',
    templates: [
      {
        key: 'payment_reminder_7days',
        label: '7 дни преди',
        tooltip: 'Първо напомняне - 7 дни преди падежа',
      },
      {
        key: 'payment_reminder_3days',
        label: '3 дни преди',
        tooltip: 'Второ напомняне - 3 дни преди падежа',
      },
      {
        key: 'payment_reminder_1day',
        label: '1 ден преди',
        tooltip: 'Спешно напомняне - 1 ден преди падежа',
      },
      {
        key: 'payment_overdue_1day',
        label: '1 ден просрочие',
        tooltip: 'Известие на първия ден след падежа',
      },
      {
        key: 'payment_overdue_3days',
        label: '3 дни просрочие',
        tooltip: 'Известие на третия ден след падежа',
      },
      {
        key: 'payment_overdue_7days',
        label: '7 дни просрочие',
        tooltip: 'Известие на седмия ден след падежа',
      },
    ],
  },
  {
    id: 'homework',
    name: 'Домашни работи',
    icon: BookOpen,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    description: 'Известие когато учител провери домашно',
    tooltip: 'Родителят получава известие когато учителят отбележи редове като проверени',
    templates: [
      {
        key: 'homework_verified_default',
        label: 'При проверка',
        tooltip: 'Когато учител провери домашна работа',
      },
    ],
  },
  {
    id: 'tokens',
    name: 'Токени',
    icon: Coins,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    description: 'Известие когато ученик получи токени',
    tooltip:
      'Родителят се известява когато детето му получи токени за добро представяне в GameCenter',
    templates: [
      {
        key: 'tokens_awarded_default',
        label: 'При получаване',
        tooltip: 'Когато ученик получи токени',
      },
    ],
  },
  {
    id: 'notes',
    name: 'Бележки от учител',
    icon: MessageSquare,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    description: 'Известие когато учител добави бележка',
    tooltip: 'Родителят получава известие когато учител напише бележка в профила на ученика',
    templates: [
      {
        key: 'teacher_note_default',
        label: 'При нова бележка',
        tooltip: 'Когато учител добави бележка за ученика',
      },
    ],
  },
  {
    id: 'inventory',
    name: 'Инвентар (само админи)',
    icon: Package,
    color: 'text-gray-600',
    bgColor: 'bg-gray-50',
    description: 'Известие при ниска наличност на материали',
    tooltip: 'Администраторите получават известие когато наличността на артикул падне под минимума',
    templates: [
      {
        key: 'inventory_low_default',
        label: 'Ниска наличност',
        tooltip: 'Когато наличността падне под минимума',
      },
    ],
  },
]

// ============================================================================
// PLACEHOLDER DESCRIPTIONS
// ============================================================================
const PLACEHOLDER_INFO: Record<string, { label: string; desc: string }> = {
  studentName: { label: 'Ученик', desc: 'Име на ученика' },
  groupName: { label: 'Група', desc: 'Име на групата' },
  time: { label: 'Час', desc: 'Час на урока' },
  timeUntil: { label: 'Време до', desc: '"1 час", "3 часа"' },
  amount: { label: 'Сума', desc: 'Сума в лева' },
  tokenAmount: { label: 'Токени', desc: 'Брой токени' },
  dueDate: { label: 'Падеж', desc: 'Дата на плащане' },
  daysUntil: { label: 'Дни до', desc: 'Дни до падежа' },
  daysOverdue: { label: 'Просрочие', desc: 'Дни просрочие' },
  rowsVerified: { label: 'Редове', desc: 'Проверени редове' },
  teacherName: { label: 'Учител', desc: 'Име на учител' },
  notePreview: { label: 'Бележка', desc: 'Текст на бележката' },
  itemName: { label: 'Артикул', desc: 'Име на артикул' },
  currentStock: { label: 'Налично', desc: 'Текуща наличност' },
  minStock: { label: 'Минимум', desc: 'Минимална наличност' },
}

// ============================================================================
// TEMPLATE EDITOR MODAL
// ============================================================================
function TemplateEditorModal({
  templateKey,
  template,
  category,
  onSave,
  onClose,
}: {
  templateKey: string
  template: NotificationTemplate
  category: CategoryConfig
  onSave: (key: string, updates: Partial<NotificationTemplate>) => Promise<void>
  onClose: () => void
}) {
  const [title, setTitle] = useState(template.title)
  const [body, setBody] = useState(template.body)
  const [channels, setChannels] = useState({ ...template.channels })
  const [saving, setSaving] = useState(false)
  const [showPlaceholders, setShowPlaceholders] = useState(false)

  const templateConfig = category.templates.find((t) => t.key === templateKey)
  const Icon = category.icon

  // Insert placeholder at cursor or end of body
  const insertPlaceholder = (placeholder: string) => {
    setBody((prev) => prev + `{${placeholder}}`)
    setShowPlaceholders(false)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave(templateKey, { title, body, channels })
      onClose()
    } catch (error) {
      console.error('Error saving:', error)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className={`${category.bgColor} px-6 py-5 flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 bg-white/80 rounded-xl flex items-center justify-center`}>
              <Icon className={`w-5 h-5 ${category.color}`} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {templateConfig?.label || template.name}
              </h2>
              <p className="text-sm text-gray-600">{category.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Заглавие
              <Tooltip text="Заглавието се показва като първи ред в известието">
                <HelpCircle className="w-4 h-4 text-gray-400 inline ml-1" />
              </Tooltip>
            </label>
            <input
              type="text"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Текст на съобщението
              <Tooltip text="Текстът в {скоби} се заменя автоматично с реални данни">
                <HelpCircle className="w-4 h-4 text-gray-400 inline ml-1" />
              </Tooltip>
            </label>
            <textarea
              className="input min-h-[80px]"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            {/* Placeholder dropdown */}
            <div className="mt-2 relative">
              <button
                type="button"
                onClick={() => setShowPlaceholders(!showPlaceholders)}
                className="text-sm text-primary hover:text-primary-dark flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Добави поле
              </button>
              {showPlaceholders && (
                <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 min-w-[200px]">
                  {template.placeholders?.map((ph) => {
                    const info = PLACEHOLDER_INFO[ph]
                    return (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => insertPlaceholder(ph)}
                        className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="font-medium text-gray-900">{info?.label || ph}</span>
                        <span className="text-gray-500 text-xs">{info?.desc || ''}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Preview */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <Eye className="w-4 h-4 inline mr-1" />
              Преглед
            </label>
            <div className="p-3 bg-gray-100 rounded-xl">
              <div className="bg-white rounded-lg shadow-sm p-3 max-w-xs">
                <div className="flex items-start gap-2">
                  <div
                    className={`w-8 h-8 ${category.bgColor} rounded-lg flex items-center justify-center flex-shrink-0`}
                  >
                    <Bell className={`w-4 h-4 ${category.color}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {renderPreview(title)}
                    </p>
                    <p className="text-gray-600 text-xs mt-0.5">{renderPreview(body)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Channels */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Как да се изпраща
              <Tooltip text="Изберете по кои канали да се изпраща това известие">
                <HelpCircle className="w-4 h-4 text-gray-400 inline ml-1" />
              </Tooltip>
            </label>
            <div className="space-y-2">
              <label className="flex items-center justify-between p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium">Push известие</span>
                </div>
                <Toggle
                  checked={channels.push}
                  onChange={(v) => setChannels({ ...channels, push: v })}
                />
              </label>
              <label className="flex items-center justify-between p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-green-600" />
                  <span className="text-sm font-medium">Имейл</span>
                </div>
                <Toggle
                  checked={channels.email}
                  onChange={(v) => setChannels({ ...channels, email: v })}
                />
              </label>
              <label className="flex items-center justify-between p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-purple-600" />
                  <span className="text-sm font-medium">В приложението</span>
                </div>
                <Toggle
                  checked={channels.inApp}
                  onChange={(v) => setChannels({ ...channels, inApp: v })}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Отказ
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !title || !body}
            className="btn btn-primary"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Запазване...' : 'Запази'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// NOTIFICATION CATEGORY CARD
// ============================================================================
function CategoryCard({
  category,
  templates,
  enabledTemplates,
  onToggleTemplate,
  onEditTemplate,
  saving,
}: {
  category: CategoryConfig
  templates: Record<string, NotificationTemplate>
  enabledTemplates: Set<string>
  onToggleTemplate: (key: string, enabled: boolean) => void
  onEditTemplate: (key: string) => void
  saving: boolean
}) {
  const Icon = category.icon

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Card Header */}
      <div className={`${category.bgColor} p-4 border-b border-gray-100`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
              <Icon className={`w-5 h-5 ${category.color}`} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{category.name}</h3>
              <p className="text-sm text-gray-600">{category.description}</p>
            </div>
          </div>
          <Tooltip text={category.tooltip}>
            <HelpCircle className="w-5 h-5 text-gray-400 cursor-help" />
          </Tooltip>
        </div>
      </div>

      {/* Templates List */}
      <div className="p-4 space-y-3">
        {category.templates.map((templateConfig) => {
          const template = templates[templateConfig.key]
          if (!template) {
            return null
          }

          const isEnabled = enabledTemplates.has(templateConfig.key)

          return (
            <div
              key={templateConfig.key}
              className={`p-3 rounded-xl border transition-colors ${
                isEnabled ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Toggle
                    checked={isEnabled}
                    onChange={(v) => onToggleTemplate(templateConfig.key, v)}
                    disabled={saving}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-medium ${isEnabled ? 'text-gray-900' : 'text-gray-500'}`}
                      >
                        {templateConfig.label}
                      </span>
                      <Tooltip text={templateConfig.tooltip}>
                        <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
                      </Tooltip>
                    </div>
                    {isEnabled && (
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        {renderPreview(template.body)}
                      </p>
                    )}
                  </div>
                </div>
                {isEnabled && (
                  <button
                    onClick={() => onEditTemplate(templateConfig.key)}
                    className="text-sm text-primary hover:underline whitespace-nowrap"
                  >
                    Редактирай
                  </button>
                )}
              </div>

              {/* Channel badges */}
              {isEnabled && (
                <div className="flex gap-1.5 mt-2 ml-14">
                  {template.channels.push && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">
                      <Smartphone className="w-3 h-3" /> Push
                    </span>
                  )}
                  {template.channels.email && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 rounded text-xs">
                      <Mail className="w-3 h-3" /> Email
                    </span>
                  )}
                  {template.channels.inApp && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-xs">
                      <BellRing className="w-3 h-3" /> Сайт
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ============================================================================
// SETTINGS CARD
// ============================================================================
function SettingsCard({
  systemConfig,
  onUpdateConfig,
  saving,
}: {
  systemConfig: NotificationSystemConfig
  onUpdateConfig: (updates: Partial<NotificationSystemConfig>) => Promise<void>
  saving: boolean
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Card Header */}
      <div className="bg-gray-50 p-4 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
              <Settings className="w-5 h-5 text-gray-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Общи настройки</h3>
              <p className="text-sm text-gray-600">Тихи часове и седмични обобщения</p>
            </div>
          </div>
          <Tooltip text="Глобални настройки, които се прилагат за всички известия">
            <HelpCircle className="w-5 h-5 text-gray-400 cursor-help" />
          </Tooltip>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Quiet Hours */}
        <div className="p-4 bg-indigo-50 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Moon className="w-5 h-5 text-indigo-600" />
              <span className="font-medium text-gray-900">Тихи часове</span>
              <Tooltip text="През това време не се изпращат push известия">
                <HelpCircle className="w-4 h-4 text-gray-400" />
              </Tooltip>
            </div>
            <Toggle
              checked={systemConfig.quietHoursEnabled ?? true}
              onChange={(v) => onUpdateConfig({ quietHoursEnabled: v })}
              disabled={saving}
            />
          </div>
          {systemConfig.quietHoursEnabled !== false && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-600">От</span>
              <select
                className="input w-24 py-1.5"
                value={systemConfig.quietHoursStart ?? 22}
                onChange={(e) => onUpdateConfig({ quietHoursStart: parseInt(e.target.value) })}
                disabled={saving}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <span className="text-gray-600">до</span>
              <select
                className="input w-24 py-1.5"
                value={systemConfig.quietHoursEnd ?? 7}
                onChange={(e) => onUpdateConfig({ quietHoursEnd: parseInt(e.target.value) })}
                disabled={saving}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Weekly Digest */}
        <div className="p-4 bg-green-50 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-green-600" />
              <span className="font-medium text-gray-900">Седмичен имейл</span>
              <Tooltip text="Обобщен имейл с предстоящи уроци и плащания">
                <HelpCircle className="w-4 h-4 text-gray-400" />
              </Tooltip>
            </div>
            <Toggle
              checked={systemConfig.weeklyDigest?.enabled ?? false}
              onChange={(v) =>
                onUpdateConfig({
                  weeklyDigest: {
                    ...systemConfig.weeklyDigest,
                    enabled: v,
                    hour: 9,
                    dayOfWeek: 1,
                    types: ['lesson', 'payment_reminder'],
                  },
                })
              }
              disabled={saving}
            />
          </div>
          {systemConfig.weeklyDigest?.enabled && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-600">Всеки</span>
              <select
                className="input w-32 py-1.5"
                value={systemConfig.weeklyDigest?.dayOfWeek ?? 1}
                onChange={(e) =>
                  onUpdateConfig({
                    weeklyDigest: {
                      ...systemConfig.weeklyDigest,
                      enabled: true,
                      dayOfWeek: parseInt(e.target.value),
                      hour: systemConfig.weeklyDigest?.hour ?? 9,
                      types: systemConfig.weeklyDigest?.types ?? [],
                    },
                  })
                }
                disabled={saving}
              >
                <option value={1}>Понеделник</option>
                <option value={2}>Вторник</option>
                <option value={3}>Сряда</option>
                <option value={4}>Четвъртък</option>
                <option value={5}>Петък</option>
                <option value={6}>Събота</option>
                <option value={0}>Неделя</option>
              </select>
              <span className="text-gray-600">в</span>
              <select
                className="input w-24 py-1.5"
                value={systemConfig.weeklyDigest?.hour ?? 9}
                onChange={(e) =>
                  onUpdateConfig({
                    weeklyDigest: {
                      ...systemConfig.weeklyDigest,
                      enabled: true,
                      hour: parseInt(e.target.value),
                      dayOfWeek: systemConfig.weeklyDigest?.dayOfWeek ?? 1,
                      types: systemConfig.weeklyDigest?.types ?? [],
                    },
                  })
                }
                disabled={saving}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Daily Digest */}
        <div className="p-4 bg-blue-50 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <span className="font-medium text-gray-900">Дневен имейл</span>
              <Tooltip text="Ежедневен имейл с днешните уроци и напомняния">
                <HelpCircle className="w-4 h-4 text-gray-400" />
              </Tooltip>
            </div>
            <Toggle
              checked={systemConfig.dailyDigest?.enabled ?? false}
              onChange={(v) =>
                onUpdateConfig({
                  dailyDigest: {
                    ...systemConfig.dailyDigest,
                    enabled: v,
                    hour: 8,
                    types: ['lesson', 'payment_reminder'],
                  },
                })
              }
              disabled={saving}
            />
          </div>
          {systemConfig.dailyDigest?.enabled && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-600">Всеки ден в</span>
              <select
                className="input w-24 py-1.5"
                value={systemConfig.dailyDigest?.hour ?? 8}
                onChange={(e) =>
                  onUpdateConfig({
                    dailyDigest: {
                      ...systemConfig.dailyDigest,
                      enabled: true,
                      hour: parseInt(e.target.value),
                      types: systemConfig.dailyDigest?.types ?? [],
                    },
                  })
                }
                disabled={saving}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {i.toString().padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export default function NotificationSettingsTab() {
  const { user, userData } = useAuth()
  const { templates, loading: templatesLoading, updateNotificationTemplate } = useTemplates()
  const { settings: userSettings, updatePreferences } = useNotificationPreferences(user?.uid)

  const [systemConfig, setSystemConfig] = useState<NotificationSystemConfig>(
    DEFAULT_NOTIFICATION_SYSTEM_CONFIG as NotificationSystemConfig
  )
  const [systemConfigLoading, setSystemConfigLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<{
    key: string
    category: CategoryConfig
  } | null>(null)

  // Track which templates are enabled
  const [enabledTemplates, setEnabledTemplates] = useState<Set<string>>(new Set())

  // Load system config
  useEffect(() => {
    const load = async () => {
      try {
        const docRef = doc(db, 'system_config', 'notifications')
        const snap = await getDoc(docRef)
        if (snap.exists()) {
          setSystemConfig(snap.data() as NotificationSystemConfig)
          // Load enabled templates
          const enabled = new Set<string>()
          const data = snap.data()
          Object.keys(templates.notificationTemplates || {}).forEach((key) => {
            // Check if explicitly disabled
            if (data.disabledTemplates?.includes(key)) {
              return
            }
            enabled.add(key)
          })
          setEnabledTemplates(enabled)
        } else {
          // All templates enabled by default
          setEnabledTemplates(new Set(Object.keys(templates.notificationTemplates || {})))
        }
      } catch (err) {
        console.error('Error loading config:', err)
      } finally {
        setSystemConfigLoading(false)
      }
    }
    if (!templatesLoading) {
      void load()
    }
  }, [templatesLoading, templates.notificationTemplates])

  // Save system config
  const saveSystemConfig = useCallback(
    async (updates: Partial<NotificationSystemConfig>) => {
      if (!user) {
        return
      }
      setSaving(true)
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
        toast.success('Настройките са запазени')
      } catch (err) {
        console.error('Error saving:', err)
        toast.error('Грешка при запазване')
      } finally {
        setSaving(false)
      }
    },
    [systemConfig, user]
  )

  // Toggle template enabled/disabled
  const handleToggleTemplate = async (key: string, enabled: boolean) => {
    setSaving(true)
    try {
      const newEnabled = new Set(enabledTemplates)
      if (enabled) {
        newEnabled.add(key)
      } else {
        newEnabled.delete(key)
      }
      setEnabledTemplates(newEnabled)

      // Save to Firestore
      const disabledTemplates = Object.keys(templates.notificationTemplates || {}).filter(
        (k) => !newEnabled.has(k)
      )
      await saveSystemConfig({ disabledTemplates })
    } finally {
      setSaving(false)
    }
  }

  // Handle template edit
  const handleEditTemplate = (key: string) => {
    const category = CATEGORIES.find((c) => c.templates.some((t) => t.key === key))
    if (category) {
      setEditingTemplate({ key, category })
    }
  }

  // Handle save template
  const handleSaveTemplate = async (key: string, updates: Partial<NotificationTemplate>) => {
    await updateNotificationTemplate(key, updates)
    toast.success('Шаблонът е запазен')
  }

  // Loading state
  if (templatesLoading || systemConfigLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на настройки...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Известия</h2>
          <p className="text-gray-600 mt-1">Настройте какво и кога получават родителите</p>
        </div>
        <button onClick={() => setShowEmailModal(true)} className="btn btn-primary">
          <Send className="w-4 h-4" />
          Изпрати имейл
        </button>
      </div>

      {/* Info box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex gap-3">
          <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-blue-900 font-medium">Как работят известията?</p>
            <p className="text-blue-700 text-sm mt-1">
              Включете или изключете различни видове известия с toggle бутоните. Кликнете
              "Редактирай" за да промените текста и каналите за изпращане. Задръжте курсора върху{' '}
              <HelpCircle className="w-4 h-4 inline text-blue-600" /> за повече информация.
            </p>
          </div>
        </div>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Cards */}
        {CATEGORIES.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            templates={templates.notificationTemplates || {}}
            enabledTemplates={enabledTemplates}
            onToggleTemplate={handleToggleTemplate}
            onEditTemplate={handleEditTemplate}
            saving={saving}
          />
        ))}

        {/* Settings Card */}
        {userData?.role === 'admin' && (
          <SettingsCard
            systemConfig={systemConfig}
            onUpdateConfig={saveSystemConfig}
            saving={saving}
          />
        )}
      </div>

      {/* Saving indicator */}
      {saving && (
        <div className="fixed bottom-4 right-4 bg-white shadow-lg rounded-lg px-4 py-3 flex items-center gap-3 border z-50">
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
          <span className="text-sm text-gray-600">Запазване...</span>
        </div>
      )}

      {/* Template Editor Modal */}
      {editingTemplate && templates.notificationTemplates[editingTemplate.key] && (
        <TemplateEditorModal
          templateKey={editingTemplate.key}
          template={templates.notificationTemplates[editingTemplate.key]}
          category={editingTemplate.category}
          onSave={handleSaveTemplate}
          onClose={() => setEditingTemplate(null)}
        />
      )}

      {/* Manual Email Modal */}
      <ManualEmailModal isOpen={showEmailModal} onClose={() => setShowEmailModal(false)} />
    </div>
  )
}
