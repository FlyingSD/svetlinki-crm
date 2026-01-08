import { useState, useEffect } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from './useAuth'
import toast from 'react-hot-toast'
import { renderTemplate } from '@/utils/templateVariables'

/**
 * Email Template interface
 */
export interface EmailTemplate {
  name: string
  subject: string
  body: string
}

/**
 * SMS Template interface
 */
export interface SMSTemplate {
  name: string
  body: string
}

/**
 * PDF Template interface
 */
export interface PDFTemplate {
  name: string
  text: string
}

/**
 * Notification Template interface
 * Used for push notifications, in-app notifications, and email notifications
 */
export interface NotificationTemplate {
  /** Display name for admin UI */
  name: string
  /** Notification title with {placeholders} */
  title: string
  /** Notification body with {placeholders} */
  body: string
  /** Email subject (optional, for email channel) */
  emailSubject?: string
  /** Delivery channels */
  channels: {
    push: boolean
    email: boolean
    inApp: boolean
  }
  /** Notification priority */
  priority: 'low' | 'medium' | 'high' | 'critical'
  /** Available placeholder names for this template */
  placeholders: string[]
}

/**
 * All notification templates keyed by "{type}_{variant}"
 */
export type NotificationTemplates = Record<string, NotificationTemplate>

/**
 * All Templates interface
 */
export interface Templates {
  emailTemplates: {
    paymentReceipt: EmailTemplate
    homeworkNotification: EmailTemplate
    eventReminder: EmailTemplate
    latePayment: EmailTemplate
  }
  smsTemplates: {
    paymentConfirmation: SMSTemplate
    eventReminder: SMSTemplate
  }
  pdfTemplates: {
    invoiceHeader: PDFTemplate
    invoiceFooter: PDFTemplate
    receiptFormat: PDFTemplate
  }
  /** Push/In-App notification templates */
  notificationTemplates: NotificationTemplates
  updatedBy?: string
  updatedAt?: any
}

// Default templates with Bulgarian text
export const DEFAULT_TEMPLATES: Templates = {
  emailTemplates: {
    paymentReceipt: {
      name: 'Потвърждение за плащане (Email)',
      subject: 'Потвърждение за плащане - {schoolName}',
      body: `Здравейте {studentName},

Благодарим Ви за плащането!

Детайли:
- Сума: {amount} лв.
- Метод: {method}
- Дата: {date}
- Номер на разписка: {receiptNumber}

При въпроси, моля свържете се с нас.

С уважение,
{schoolName}
{schoolEmail}
{schoolPhone}`,
    },
    homeworkNotification: {
      name: 'Известие за домашна работа (Email)',
      subject: 'Нова домашна работа - {title}',
      body: `Здравейте {studentName},

Имате нова домашна работа:

Заглавие: {title}
Краен срок: {dueDate}
Описание: {description}

Моля предайте навреме.

Успех!
{schoolName}`,
    },
    eventReminder: {
      name: 'Напомняне за събитие (Email)',
      subject: 'Напомняне: {eventTitle}',
      body: `Здравейте {studentName},

Напомняме Ви за предстоящо събитие:

Събитие: {eventTitle}
Дата и час: {startTime}
Местоположение: {location}

Очакваме Ви!

{schoolName}`,
    },
    latePayment: {
      name: 'Напомняне за забавено плащане (Email)',
      subject: 'Напомняне за плащане - {schoolName}',
      body: `Здравейте {studentName},

Напомняме Ви, че имате неплатена такса:

Сума: {amount} лв.
Краен срок: {dueDate}

Моля извършете плащането при най-ранна възможност.

При въпроси, свържете се с нас.

С уважение,
{schoolName}
{schoolEmail}
{schoolPhone}`,
    },
  },
  smsTemplates: {
    paymentConfirmation: {
      name: 'Потвърждение за плащане (SMS)',
      body: 'Потвърждение: Получихме плащането Ви от {amount} лв. на {date}. Благодарим! {schoolName}',
    },
    eventReminder: {
      name: 'Напомняне за събитие (SMS)',
      body: 'Напомняне: {eventTitle} на {startTime}. Местоположение: {location}. {schoolName}',
    },
  },
  pdfTemplates: {
    invoiceHeader: {
      name: 'Хедър на фактура',
      text: `{schoolName}
{schoolAddress}
ДДС: {vatNumber}
Тел: {schoolPhone}
Email: {schoolEmail}`,
    },
    invoiceFooter: {
      name: 'Футър на фактура',
      text: `Благодарим Ви за доверието!

Условия:
- Плащането се извършва в 14-дневен срок
- При забава се начислява лихва 0.1% на ден

{schoolName} | {schoolEmail} | {schoolPhone}`,
    },
    receiptFormat: {
      name: 'Формат на разписка',
      text: `РАЗПИСКА #{receiptNumber}

Получени от: {studentName}
Сума: {amount} лв.
Метод: {method}
Дата: {date}

Издадена от: {schoolName}`,
    },
  },
  // Notification templates for push/in-app/email notifications
  notificationTemplates: {
    // Lesson reminders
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
    // Parent notifications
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
    // Payment notifications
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
    payment_overdue_1day: {
      name: 'Просрочено 1 ден',
      title: '⚠️ Просрочено плащане',
      body: '{studentName} - {amount} просрочено с 1 ден',
      emailSubject: 'Светлинки: Просрочено плащане',
      channels: { push: true, email: false, inApp: true },
      priority: 'high',
      placeholders: ['studentName', 'amount', 'daysOverdue'],
    },
    payment_overdue_3days: {
      name: 'Просрочено 3 дни',
      title: '⚠️ Просрочено плащане',
      body: '{studentName} - {amount} просрочено с 3 дни',
      emailSubject: 'Светлинки: Просрочено плащане',
      channels: { push: true, email: true, inApp: true },
      priority: 'high',
      placeholders: ['studentName', 'amount', 'daysOverdue'],
    },
    payment_overdue_7days: {
      name: 'Просрочено 7 дни',
      title: '🚨 Критично просрочено плащане',
      body: '{studentName} - {amount} просрочено с 7 дни',
      emailSubject: 'Светлинки: Критично просрочено плащане',
      channels: { push: true, email: true, inApp: true },
      priority: 'critical',
      placeholders: ['studentName', 'amount', 'daysOverdue'],
    },
    // Homework reminders
    homework_reminder_2days: {
      name: 'Домашно след 2 дни',
      title: 'Домашно до 2 дни',
      body: '{studentName} - {homeworkTitle}',
      channels: { push: true, email: false, inApp: true },
      priority: 'low',
      placeholders: ['studentName', 'homeworkTitle', 'dueDate'],
    },
    homework_reminder_1day: {
      name: 'Домашно утре',
      title: 'Домашно до утре!',
      body: '{studentName} - {homeworkTitle}',
      channels: { push: true, email: false, inApp: true },
      priority: 'medium',
      placeholders: ['studentName', 'homeworkTitle', 'dueDate'],
    },
    // Event notifications
    event_reminder_1day: {
      name: 'Събитие утре',
      title: 'Събитие утре',
      body: '{eventTitle} в {time}',
      emailSubject: 'Светлинки: Напомняне за събитие',
      channels: { push: true, email: false, inApp: true },
      priority: 'medium',
      placeholders: ['eventTitle', 'time', 'location'],
    },
    event_reminder_1h: {
      name: 'Събитие след 1 час',
      title: 'Събитие след 1 час',
      body: '{eventTitle} в {time}',
      channels: { push: true, email: false, inApp: true },
      priority: 'high',
      placeholders: ['eventTitle', 'time', 'location'],
    },
    event_rescheduled_default: {
      name: 'Събитие преместено',
      title: '📅 Събитие преместено',
      body: '{eventTitle} - нова дата: {newDate}',
      emailSubject: 'Светлинки: Събитие преместено',
      channels: { push: true, email: true, inApp: true },
      priority: 'high',
      placeholders: ['eventTitle', 'oldDate', 'newDate', 'newTime'],
    },
    // Inventory
    inventory_low_default: {
      name: 'Ниска наличност',
      title: '📦 Ниска наличност',
      body: '{itemName}: {currentStock}/{minStock}',
      channels: { push: true, email: false, inApp: true },
      priority: 'high',
      placeholders: ['itemName', 'currentStock', 'minStock'],
    },
    // System
    system_default: {
      name: 'Системно известие',
      title: '{title}',
      body: '{message}',
      channels: { push: true, email: false, inApp: true },
      priority: 'medium',
      placeholders: ['title', 'message'],
    },
  },
}

/**
 * Hook for managing email/SMS/PDF templates
 *
 * Features:
 * - Fetches templates from Firestore
 * - Provides update function for individual templates
 * - Preview template with sample data
 * - Reset to default templates
 *
 * Usage:
 * ```tsx
 * const { templates, loading, updateTemplate, previewTemplate, resetTemplate } = useTemplates()
 *
 * // Update a template
 * await updateTemplate('emailTemplates', 'paymentReceipt', {
 *   subject: 'New subject',
 *   body: 'New body with {variables}'
 * })
 *
 * // Preview template
 * const rendered = previewTemplate(templates.emailTemplates.paymentReceipt.body, {
 *   studentName: 'Иван Иванов',
 *   amount: '80.00'
 * })
 * ```
 */
export function useTemplates() {
  const { user } = useAuth()
  const [templates, setTemplates] = useState<Templates>(DEFAULT_TEMPLATES)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  // Fetch templates from Firestore
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        setLoading(true)
        const docRef = doc(db, COLLECTIONS.SETTINGS, 'templates')
        const docSnap = await getDoc(docRef)

        if (docSnap.exists()) {
          const data = docSnap.data()
          setTemplates({
            emailTemplates: data.emailTemplates || DEFAULT_TEMPLATES.emailTemplates,
            smsTemplates: data.smsTemplates || DEFAULT_TEMPLATES.smsTemplates,
            pdfTemplates: data.pdfTemplates || DEFAULT_TEMPLATES.pdfTemplates,
            notificationTemplates: {
              ...DEFAULT_TEMPLATES.notificationTemplates,
              ...(data.notificationTemplates || {}),
            },
            updatedBy: data.updatedBy,
            updatedAt: data.updatedAt,
          })
        } else {
          console.log('No templates found in Firestore, using defaults')
          setTemplates(DEFAULT_TEMPLATES)
        }
      } catch (err) {
        console.error('Error fetching templates:', err)
        setError(err as Error)
        setTemplates(DEFAULT_TEMPLATES)
      } finally {
        setLoading(false)
      }
    }

    void fetchTemplates()
  }, [])

  /**
   * Update a specific template
   *
   * @param category - Template category (emailTemplates, smsTemplates, pdfTemplates)
   * @param templateKey - Specific template key
   * @param updates - Template updates
   */
  const updateTemplate = async (
    category: 'emailTemplates' | 'smsTemplates' | 'pdfTemplates',
    templateKey: string,
    updates: Partial<EmailTemplate | SMSTemplate | PDFTemplate>
  ) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    try {
      const docRef = doc(db, COLLECTIONS.SETTINGS, 'templates')

      const currentCategoryTemplates = templates[category]
      const currentTemplate =
        currentCategoryTemplates[templateKey as keyof typeof currentCategoryTemplates]

      const updatedTemplates = {
        ...templates,
        [category]: {
          ...(typeof currentCategoryTemplates === 'object' && currentCategoryTemplates !== null
            ? currentCategoryTemplates
            : {}),
          [templateKey]: {
            ...(typeof currentTemplate === 'object' && currentTemplate !== null
              ? currentTemplate
              : {}),
            ...updates,
          },
        },
      }

      await setDoc(
        docRef,
        {
          ...updatedTemplates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      setTemplates(updatedTemplates)
      toast.success('Шаблонът е актуализиран')
    } catch (err) {
      console.error('Error updating template:', err)
      toast.error('Грешка при актуализиране на шаблона')
      throw err
    }
  }

  /**
   * Reset a template to default
   *
   * @param category - Template category
   * @param templateKey - Specific template key
   */
  const resetTemplate = async (
    category: 'emailTemplates' | 'smsTemplates' | 'pdfTemplates',
    templateKey: string
  ) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    const confirmed = window.confirm(
      'Сигурни ли сте, че искате да върнете шаблона към настройките по подразбиране?'
    )

    if (!confirmed) {
      return
    }

    try {
      const defaultTemplate =
        DEFAULT_TEMPLATES[category][
          templateKey as keyof (typeof DEFAULT_TEMPLATES)[typeof category]
        ]
      await updateTemplate(category, templateKey, defaultTemplate)
      toast.success('Шаблонът е върнат към настройките по подразбиране')
    } catch (err) {
      console.error('Error resetting template:', err)
      toast.error('Грешка при нулиране на шаблона')
      throw err
    }
  }

  /**
   * Preview template with sample data
   *
   * @param templateText - Template text with variables
   * @param variables - Variable values to substitute
   * @returns Rendered template
   */
  const previewTemplate = (templateText: string, variables: Record<string, any>): string => {
    return renderTemplate(templateText, variables)
  }

  /**
   * Test send template (placeholder - actual implementation would send email/SMS)
   *
   * @param category - Template category
   * @param templateKey - Specific template key
   * @param testRecipient - Test recipient (email or phone)
   */
  const testTemplate = async (
    category: 'emailTemplates' | 'smsTemplates',
    templateKey: string,
    testRecipient: string
  ) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    // TODO: Implement actual email/SMS sending via Firebase Functions or third-party service
    console.log('Test template:', { category, templateKey, testRecipient })
    toast.success(`Тестово съобщение изпратено до ${testRecipient} (симулация)`)
  }

  // ============================================================================
  // NOTIFICATION TEMPLATES METHODS
  // ============================================================================

  /**
   * Get a notification template by type and variant
   *
   * @param type - Notification type (lesson, payment_reminder, etc.)
   * @param variant - Template variant (1h, 1day, default, etc.)
   * @returns NotificationTemplate or undefined
   */
  const getNotificationTemplate = (
    type: string,
    variant: string = 'default'
  ): NotificationTemplate | undefined => {
    const key = `${type}_${variant}`
    return templates.notificationTemplates[key]
  }

  /**
   * Get all notification templates as array with their keys
   */
  const getNotificationTemplatesArray = (): Array<{ key: string } & NotificationTemplate> => {
    return Object.entries(templates.notificationTemplates).map(([key, template]) => ({
      key,
      ...template,
    }))
  }

  /**
   * Update a notification template
   *
   * @param key - Template key (e.g., "lesson_1h", "homework_verified_default")
   * @param updates - Partial template updates
   */
  const updateNotificationTemplate = async (
    key: string,
    updates: Partial<NotificationTemplate>
  ) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    try {
      const docRef = doc(db, COLLECTIONS.SETTINGS, 'templates')
      const currentTemplate = templates.notificationTemplates[key]

      const updatedNotificationTemplates = {
        ...templates.notificationTemplates,
        [key]: {
          ...(currentTemplate || {}),
          ...updates,
        },
      }

      const updatedTemplates = {
        ...templates,
        notificationTemplates: updatedNotificationTemplates,
      }

      await setDoc(
        docRef,
        {
          ...updatedTemplates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      setTemplates(updatedTemplates)
      toast.success('Шаблонът за известие е актуализиран')
    } catch (err) {
      console.error('Error updating notification template:', err)
      toast.error('Грешка при актуализиране на шаблона')
      throw err
    }
  }

  /**
   * Add a new notification template
   *
   * @param key - Template key (e.g., "custom_reminder")
   * @param template - Full template object
   */
  const addNotificationTemplate = async (key: string, template: NotificationTemplate) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    if (templates.notificationTemplates[key]) {
      toast.error('Шаблон с този ключ вече съществува')
      throw new Error('Template key already exists')
    }

    try {
      const docRef = doc(db, COLLECTIONS.SETTINGS, 'templates')

      const updatedNotificationTemplates = {
        ...templates.notificationTemplates,
        [key]: template,
      }

      const updatedTemplates = {
        ...templates,
        notificationTemplates: updatedNotificationTemplates,
      }

      await setDoc(
        docRef,
        {
          ...updatedTemplates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      setTemplates(updatedTemplates)
      toast.success('Нов шаблон за известие е добавен')
    } catch (err) {
      console.error('Error adding notification template:', err)
      toast.error('Грешка при добавяне на шаблона')
      throw err
    }
  }

  /**
   * Delete a notification template
   * Note: Cannot delete default templates that exist in DEFAULT_TEMPLATES
   *
   * @param key - Template key to delete
   */
  const deleteNotificationTemplate = async (key: string) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    // Check if it's a default template
    if (DEFAULT_TEMPLATES.notificationTemplates[key]) {
      toast.error('Системните шаблони не могат да бъдат изтрити')
      throw new Error('Cannot delete default template')
    }

    const confirmed = window.confirm('Сигурни ли сте, че искате да изтриете този шаблон?')
    if (!confirmed) {
      return
    }

    try {
      const docRef = doc(db, COLLECTIONS.SETTINGS, 'templates')

      const { [key]: _deleted, ...remainingTemplates } = templates.notificationTemplates

      const updatedTemplates = {
        ...templates,
        notificationTemplates: remainingTemplates,
      }

      await setDoc(
        docRef,
        {
          ...updatedTemplates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      setTemplates(updatedTemplates)
      toast.success('Шаблонът е изтрит')
    } catch (err) {
      console.error('Error deleting notification template:', err)
      toast.error('Грешка при изтриване на шаблона')
      throw err
    }
  }

  /**
   * Reset a notification template to its default
   *
   * @param key - Template key to reset
   */
  const resetNotificationTemplate = async (key: string) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    const defaultTemplate = DEFAULT_TEMPLATES.notificationTemplates[key]
    if (!defaultTemplate) {
      toast.error('Няма стойност по подразбиране за този шаблон')
      throw new Error('No default template found')
    }

    const confirmed = window.confirm(
      'Сигурни ли сте, че искате да върнете шаблона към настройките по подразбиране?'
    )
    if (!confirmed) {
      return
    }

    try {
      await updateNotificationTemplate(key, defaultTemplate)
      toast.success('Шаблонът е върнат към настройките по подразбиране')
    } catch (err) {
      console.error('Error resetting notification template:', err)
      throw err
    }
  }

  /**
   * Preview a notification template with variables
   *
   * @param key - Template key
   * @param variables - Variable values to substitute
   * @returns Rendered title and body
   */
  const previewNotificationTemplate = (
    key: string,
    variables: Record<string, string>
  ): { title: string; body: string; emailSubject?: string } | null => {
    const template = templates.notificationTemplates[key]
    if (!template) {
      return null
    }

    return {
      title: renderTemplate(template.title, variables),
      body: renderTemplate(template.body, variables),
      emailSubject: template.emailSubject
        ? renderTemplate(template.emailSubject, variables)
        : undefined,
    }
  }

  return {
    templates,
    loading,
    error,
    // Original methods
    updateTemplate,
    resetTemplate,
    previewTemplate,
    testTemplate,
    // Notification template methods
    getNotificationTemplate,
    getNotificationTemplatesArray,
    updateNotificationTemplate,
    addNotificationTemplate,
    deleteNotificationTemplate,
    resetNotificationTemplate,
    previewNotificationTemplate,
  }
}
