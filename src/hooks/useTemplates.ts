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

  return {
    templates,
    loading,
    error,
    updateTemplate,
    resetTemplate,
    previewTemplate,
    testTemplate,
  }
}
