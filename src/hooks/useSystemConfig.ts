import { useEffect, useState } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { useAuth } from './useAuth'
import toast from 'react-hot-toast'

// One-time fix flag (persists across component remounts but not page reloads)
let currencyFixApplied = false

// Currency configuration
export interface CurrencyConfig {
  primaryCurrency: 'BGN' | 'EUR'
  bgnToEurRate: number
  showBothCurrencies: boolean
}

// System Config interface - Dropdown options that can be configured
export interface SystemConfig {
  id: string
  paymentMethods: string[]
  paymentArticles: string[]
  expenseCategories: string[]
  eventTypes: string[]
  inventoryCategories: string[]
  stockReasons: string[]
  studyTypes: string[]
  relationshipTypes: string[]
  currency: CurrencyConfig
  updatedBy?: string
  updatedAt?: any
}

// Default currency config
export const DEFAULT_CURRENCY_CONFIG: CurrencyConfig = {
  primaryCurrency: 'BGN',
  bgnToEurRate: 1.95583, // Fixed rate by Bulgarian National Bank
  showBothCurrencies: false,
}

// Default fallback values (backward compatibility)
export const DEFAULT_SYSTEM_CONFIG: Omit<SystemConfig, 'id'> = {
  paymentMethods: ['Кеш', 'ПОС', 'Банков път', 'Фактура'],
  paymentArticles: ['Такса', 'Абакус', 'Учебна тетрадка', 'Материали', 'Други'],
  expenseCategories: [
    'Наем',
    'Ток',
    'Вода',
    'Интернет',
    'Заплати',
    'Материали',
    'Реклама',
    'Други',
  ],
  eventTypes: ['Урок', 'Събитие', 'Ваканция', 'Друго'],
  inventoryCategories: ['Абакуси', 'Учебници', 'Тетрадки', 'Материали', 'Други'],
  stockReasons: ['Покупка от доставчик', 'Продажба на ученик', 'Брак', 'Инвентаризация', 'Друго'],
  studyTypes: ['Групово', 'Индивидуално'],
  relationshipTypes: ['Майка', 'Баща', 'Настойник', 'Друго'],
  currency: DEFAULT_CURRENCY_CONFIG,
}

/**
 * Hook for managing system configuration (dropdown options)
 *
 * Features:
 * - Fetches config from Firestore on mount
 * - Falls back to hardcoded defaults if config doesn't exist
 * - Provides updateConfig function for admins
 * - Real-time updates when config changes
 *
 * Usage:
 * ```tsx
 * const { config, loading, updateConfig } = useSystemConfig()
 *
 * // Use in dropdowns
 * <select>
 *   {config.paymentMethods.map(method => (
 *     <option key={method} value={method}>{method}</option>
 *   ))}
 * </select>
 *
 * // Update config (admins only)
 * await updateConfig({ paymentMethods: [...config.paymentMethods, 'New Method'] })
 * ```
 */
export function useSystemConfig() {
  const { user, userData } = useAuth()
  const [config, setConfig] = useState<SystemConfig>({
    id: 'dropdowns',
    ...DEFAULT_SYSTEM_CONFIG,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  // Fetch config from Firestore
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        setLoading(true)
        const docRef = doc(db, COLLECTIONS.SYSTEM_CONFIG, 'dropdowns')
        const docSnap = await getDoc(docRef)

        if (docSnap.exists()) {
          const data = docSnap.data()

          // 🔧 AUTO-FIX: If currency config is wrong (EUR primary or showBoth=false), fix it once
          const needsFix =
            !currencyFixApplied &&
            (data.currency?.primaryCurrency === 'EUR' ||
              data.currency?.showBothCurrencies === false)

          if (needsFix) {
            console.log('🔧 Auto-fixing currency config: setting BGN primary + showBothCurrencies')
            currencyFixApplied = true

            // Fix the config in Firestore
            await setDoc(
              docRef,
              {
                currency: {
                  primaryCurrency: 'BGN',
                  bgnToEurRate: 1.95583,
                  showBothCurrencies: true,
                },
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            )

            // Use fixed values
            setConfig({
              id: docSnap.id,
              paymentMethods: data.paymentMethods || DEFAULT_SYSTEM_CONFIG.paymentMethods,
              paymentArticles: data.paymentArticles || DEFAULT_SYSTEM_CONFIG.paymentArticles,
              expenseCategories: data.expenseCategories || DEFAULT_SYSTEM_CONFIG.expenseCategories,
              eventTypes: data.eventTypes || DEFAULT_SYSTEM_CONFIG.eventTypes,
              inventoryCategories:
                data.inventoryCategories || DEFAULT_SYSTEM_CONFIG.inventoryCategories,
              stockReasons: data.stockReasons || DEFAULT_SYSTEM_CONFIG.stockReasons,
              studyTypes: data.studyTypes || DEFAULT_SYSTEM_CONFIG.studyTypes,
              relationshipTypes: data.relationshipTypes || DEFAULT_SYSTEM_CONFIG.relationshipTypes,
              currency: {
                primaryCurrency: 'BGN',
                bgnToEurRate: 1.95583,
                showBothCurrencies: true,
              },
              updatedBy: data.updatedBy,
              updatedAt: data.updatedAt,
            })
            return
          }

          setConfig({
            id: docSnap.id,
            paymentMethods: data.paymentMethods || DEFAULT_SYSTEM_CONFIG.paymentMethods,
            paymentArticles: data.paymentArticles || DEFAULT_SYSTEM_CONFIG.paymentArticles,
            expenseCategories: data.expenseCategories || DEFAULT_SYSTEM_CONFIG.expenseCategories,
            eventTypes: data.eventTypes || DEFAULT_SYSTEM_CONFIG.eventTypes,
            inventoryCategories:
              data.inventoryCategories || DEFAULT_SYSTEM_CONFIG.inventoryCategories,
            stockReasons: data.stockReasons || DEFAULT_SYSTEM_CONFIG.stockReasons,
            studyTypes: data.studyTypes || DEFAULT_SYSTEM_CONFIG.studyTypes,
            relationshipTypes: data.relationshipTypes || DEFAULT_SYSTEM_CONFIG.relationshipTypes,
            currency: {
              primaryCurrency:
                data.currency?.primaryCurrency || DEFAULT_CURRENCY_CONFIG.primaryCurrency,
              bgnToEurRate: data.currency?.bgnToEurRate || DEFAULT_CURRENCY_CONFIG.bgnToEurRate,
              showBothCurrencies:
                data.currency?.showBothCurrencies ?? DEFAULT_CURRENCY_CONFIG.showBothCurrencies,
            },
            updatedBy: data.updatedBy,
            updatedAt: data.updatedAt,
          })
        } else {
          // No config in Firestore - use defaults
          console.log('No system config found in Firestore, using defaults')
          setConfig({
            id: 'dropdowns',
            ...DEFAULT_SYSTEM_CONFIG,
          })
        }
      } catch (err) {
        console.error('Error fetching system config:', err)
        setError(err as Error)
        // Fall back to defaults on error
        setConfig({
          id: 'dropdowns',
          ...DEFAULT_SYSTEM_CONFIG,
        })
      } finally {
        setLoading(false)
      }
    }

    void fetchConfig()
  }, [])

  /**
   * Update system configuration
   * Only admins should call this function
   *
   * @param updates - Partial config to update
   * @returns Promise that resolves when update is complete
   */
  const updateConfig = async (updates: Partial<Omit<SystemConfig, 'id'>>) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    // Defense-in-depth: only admins can modify system config
    if (userData?.role !== 'admin') {
      toast.error('Нямате права за промяна на системните настройки')
      throw new Error('Unauthorized: admin role required')
    }

    try {
      const docRef = doc(db, COLLECTIONS.SYSTEM_CONFIG, 'dropdowns')

      // Validate that arrays are not empty
      for (const [key, value] of Object.entries(updates)) {
        if (Array.isArray(value) && value.length === 0) {
          toast.error(`Полето "${key}" не може да бъде празно`)
          throw new Error(`Cannot set empty array for ${key}`)
        }
        // Validate that all values are non-empty strings
        if (Array.isArray(value)) {
          const hasEmpty = value.some((item) => !item || item.trim() === '')
          if (hasEmpty) {
            toast.error(`Всички стойности в "${key}" трябва да са непразни`)
            throw new Error(`Empty values not allowed in ${key}`)
          }
        }
      }

      await setDoc(
        docRef,
        {
          ...updates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      // Update local state
      setConfig((prev) => ({
        ...prev,
        ...updates,
        updatedBy: user.uid,
      }))

      toast.success('Конфигурацията е актуализирана успешно')
    } catch (err) {
      console.error('Error updating system config:', err)
      const errorMessage =
        err instanceof Error ? err.message : 'Грешка при актуализиране на конфигурацията'
      toast.error(errorMessage)
      throw err
    }
  }

  return {
    config,
    loading,
    error,
    updateConfig,
  }
}
