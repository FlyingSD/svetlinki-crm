/**
 * Template Helper for Cloud Functions
 *
 * Provides template fetching and rendering for notifications.
 * Features:
 * - 5-minute caching to reduce Firestore reads
 * - Fallback to hardcoded defaults if template not found
 * - Variable substitution using {placeholder} syntax
 */

import * as admin from 'firebase-admin'
import * as functions from 'firebase-functions'

// Cache for templates (5 minute TTL)
let templatesCache: {
  data: Record<string, NotificationTemplate> | null
  timestamp: number
} = {
  data: null,
  timestamp: 0,
}

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

/**
 * Notification Template interface
 */
export interface NotificationTemplate {
  name: string
  title: string
  body: string
  emailSubject?: string
  channels: {
    push: boolean
    email: boolean
    inApp: boolean
  }
  priority: 'low' | 'medium' | 'high' | 'critical'
  placeholders: string[]
}

/**
 * Default templates (fallback if Firestore is unavailable)
 */
const DEFAULT_TEMPLATES: Record<string, NotificationTemplate> = {
  lesson_1h: {
    name: 'Урок след 1 час',
    title: 'Урок след 1 час',
    body: '{studentName} - {groupName} в {time}',
    emailSubject: 'Светлинки: Напомняне за урок',
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
    placeholders: ['studentName', 'groupName', 'time', 'timeUntil'],
  },
  lesson_3h: {
    name: 'Урок след 3 часа',
    title: 'Урок след 3 часа',
    body: '{studentName} - {groupName} в {time}',
    emailSubject: 'Светлинки: Напомняне за урок',
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
    placeholders: ['studentName', 'groupName', 'time'],
  },
  lesson_1day: {
    name: 'Урок утре',
    title: 'Имате урок утре',
    body: '{studentName} - {groupName} в {time}',
    emailSubject: 'Светлинки: Напомняне за урок утре',
    channels: { push: true, email: false, inApp: true },
    priority: 'low',
    placeholders: ['studentName', 'groupName', 'time'],
  },
  homework_verified_default: {
    name: 'Домашно проверено',
    title: 'Домашното е проверено',
    body: '{studentName} - {rowsVerified} реда одобрени',
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
    placeholders: ['studentName', 'rowsVerified'],
  },
  tokens_awarded_default: {
    name: 'Токени получени',
    title: '🪙 Токените са получени',
    body: '{studentName} получи +{tokenAmount} токена',
    channels: { push: true, email: false, inApp: true },
    priority: 'low',
    placeholders: ['studentName', 'tokenAmount'],
  },
  teacher_note_default: {
    name: 'Бележка от учител',
    title: '📬 Нова бележка от учителя',
    body: '{teacherName}: {notePreview}',
    emailSubject: 'Светлинки: Нова бележка от учителя',
    channels: { push: true, email: true, inApp: true },
    priority: 'high',
    placeholders: ['teacherName', 'notePreview', 'studentName'],
  },
  payment_reminder_7days: {
    name: 'Плащане след 7 дни',
    title: 'Плащане след 7 дни',
    body: '{studentName} - {amount} до {dueDate}',
    emailSubject: 'Светлинки: Напомняне за плащане',
    channels: { push: true, email: false, inApp: true },
    priority: 'low',
    placeholders: ['studentName', 'amount', 'dueDate', 'daysUntil'],
  },
  payment_reminder_3days: {
    name: 'Плащане след 3 дни',
    title: 'Плащане след 3 дни',
    body: '{studentName} - {amount} до {dueDate}',
    emailSubject: 'Светлинки: Напомняне за плащане',
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
    placeholders: ['studentName', 'amount', 'dueDate', 'daysUntil'],
  },
  payment_reminder_1day: {
    name: 'Плащане утре',
    title: 'Плащане утре!',
    body: '{studentName} - {amount} до {dueDate}',
    emailSubject: 'Светлинки: Спешно напомняне за плащане',
    channels: { push: true, email: true, inApp: true },
    priority: 'high',
    placeholders: ['studentName', 'amount', 'dueDate'],
  },
  payment_overdue_default: {
    name: 'Просрочено плащане',
    title: '⚠️ Просрочено плащане',
    body: '{studentName} - {amount} просрочено с {daysOverdue} дни',
    emailSubject: 'Светлинки: Просрочено плащане',
    channels: { push: true, email: true, inApp: true },
    priority: 'critical',
    placeholders: ['studentName', 'amount', 'daysOverdue'],
  },
  payment_overdue_1day: {
    name: 'Просрочено 1 ден',
    title: '⚠️ Просрочено плащане',
    body: '{studentName} - {amount} лв. просрочено с 1 ден',
    emailSubject: 'Светлинки: Просрочено плащане',
    channels: { push: true, email: true, inApp: true },
    priority: 'high',
    placeholders: ['studentName', 'amount', 'daysOverdue'],
  },
  payment_overdue_3days: {
    name: 'Просрочено 3 дни',
    title: '⚠️ Просрочено плащане',
    body: '{studentName} - {amount} лв. просрочено с 3 дни',
    emailSubject: 'Светлинки: Просрочено плащане',
    channels: { push: true, email: true, inApp: true },
    priority: 'high',
    placeholders: ['studentName', 'amount', 'daysOverdue'],
  },
  payment_overdue_7days: {
    name: 'Просрочено 7 дни',
    title: '🚨 Критично просрочено плащане',
    body: '{studentName} - {amount} лв. просрочено със 7 дни!',
    emailSubject: 'Светлинки: Критично просрочено плащане',
    channels: { push: true, email: true, inApp: true },
    priority: 'critical',
    placeholders: ['studentName', 'amount', 'daysOverdue'],
  },
  inventory_low_default: {
    name: 'Ниска наличност',
    title: '📦 Ниска наличност',
    body: '{itemName}: {currentStock}/{minStock}',
    channels: { push: true, email: false, inApp: true },
    priority: 'high',
    placeholders: ['itemName', 'currentStock', 'minStock'],
  },
  system_default: {
    name: 'Системно известие',
    title: '{title}',
    body: '{message}',
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
    placeholders: ['title', 'message'],
  },
  password_reset_default: {
    name: 'Възстановяване на парола',
    title: 'Възстановяване на парола',
    body: 'Използвайте този линк за да възстановите паролата си: {resetLink}',
    emailSubject: 'Светлинки: Възстановяване на парола',
    channels: { push: false, email: true, inApp: false },
    priority: 'critical',
    placeholders: ['resetLink', 'userName', 'expiresIn'],
  },
}

/**
 * Fetch all notification templates from Firestore with caching
 */
async function fetchTemplates(): Promise<Record<string, NotificationTemplate>> {
  const now = Date.now()

  // Return cached data if still valid
  if (templatesCache.data && now - templatesCache.timestamp < CACHE_TTL_MS) {
    return templatesCache.data
  }

  try {
    const docRef = admin.firestore().collection('settings').doc('templates')
    const docSnap = await docRef.get()

    if (docSnap.exists) {
      const data = docSnap.data()
      const notificationTemplates = data?.notificationTemplates || {}

      // Merge with defaults
      const merged = { ...DEFAULT_TEMPLATES, ...notificationTemplates }

      // Update cache
      templatesCache = {
        data: merged,
        timestamp: now,
      }

      return merged
    }
  } catch (error) {
    functions.logger.error('Error fetching templates from Firestore:', error)
  }

  // Return defaults if Firestore fetch failed
  return DEFAULT_TEMPLATES
}

/**
 * Get a notification template by type and variant
 *
 * @param type - Notification type (lesson, payment_reminder, etc.)
 * @param variant - Template variant (1h, 1day, default, etc.)
 * @returns NotificationTemplate or null
 */
export async function getNotificationTemplate(
  type: string,
  variant: string = 'default'
): Promise<NotificationTemplate | null> {
  const templates = await fetchTemplates()
  const key = `${type}_${variant}`
  return templates[key] || null
}

/**
 * Render a template string with variable substitution
 *
 * @param template - Template string with {placeholder} syntax
 * @param variables - Object with variable values
 * @returns Rendered string
 */
export function renderTemplate(
  template: string,
  variables: Record<string, string | number>
): string {
  let result = template

  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`\\{${key}\\}`, 'g')
    result = result.replace(regex, String(value))
  }

  return result
}

/**
 * Render notification from template with fallback
 *
 * @param type - Notification type
 * @param variant - Template variant
 * @param variables - Variable values to substitute
 * @param fallback - Fallback title and body if template not found
 * @returns Rendered notification data
 */
export async function renderNotificationFromTemplate(
  type: string,
  variant: string,
  variables: Record<string, string | number>,
  fallback: { title: string; body: string }
): Promise<{
  title: string
  body: string
  emailSubject?: string
  channels: { push: boolean; email: boolean; inApp: boolean }
  priority: 'low' | 'medium' | 'high' | 'critical'
}> {
  const template = await getNotificationTemplate(type, variant)

  if (template) {
    return {
      title: renderTemplate(template.title, variables),
      body: renderTemplate(template.body, variables),
      emailSubject: template.emailSubject
        ? renderTemplate(template.emailSubject, variables)
        : undefined,
      channels: template.channels,
      priority: template.priority,
    }
  }

  // Use fallback
  functions.logger.warn(`Template not found: ${type}_${variant}, using fallback`)
  return {
    title: renderTemplate(fallback.title, variables),
    body: renderTemplate(fallback.body, variables),
    channels: { push: true, email: false, inApp: true },
    priority: 'medium',
  }
}

/**
 * Invalidate template cache (call after template updates)
 */
export function invalidateTemplateCache(): void {
  templatesCache = {
    data: null,
    timestamp: 0,
  }
  functions.logger.info('Template cache invalidated')
}

/**
 * Get template channels (for quick check without rendering)
 */
export async function getTemplateChannels(
  type: string,
  variant: string = 'default'
): Promise<{ push: boolean; email: boolean; inApp: boolean }> {
  const template = await getNotificationTemplate(type, variant)
  return template?.channels || { push: true, email: false, inApp: true }
}
