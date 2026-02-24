import { useState, useEffect } from 'react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { CURRENCY } from '@/constants/appConstants'
import { useAuth } from './useAuth'
import toast from 'react-hot-toast'

/**
 * Financial Settings interface
 */
export interface FinancialSettings {
  // Currency Settings
  defaultCurrency: 'BGN' | 'EUR'
  exchangeRateBGNToEUR: number
  exchangeRateEURToBGN: number
  exchangeRateLastUpdated: Date | null

  // VAT Settings
  vatRate: number // Percentage (0-100)
  vatEnabled: boolean
  vatNumber: string

  // Invoice Settings
  invoicePrefix: string
  currentInvoiceNumber: number

  // Financial Year
  financialYearStart: Date | null
  financialYearEnd: Date | null

  // Metadata
  updatedBy?: string
  updatedAt?: any
}

// Default financial settings
export const DEFAULT_FINANCIAL_SETTINGS: FinancialSettings = {
  defaultCurrency: 'BGN',
  exchangeRateBGNToEUR: CURRENCY.BGN_TO_EUR_RATE,
  exchangeRateEURToBGN: parseFloat((1 / CURRENCY.BGN_TO_EUR_RATE).toFixed(4)),
  exchangeRateLastUpdated: new Date(),
  vatRate: 20,
  vatEnabled: true,
  vatNumber: '',
  invoicePrefix: 'INV-',
  currentInvoiceNumber: 1,
  financialYearStart: new Date(new Date().getFullYear(), 0, 1), // Jan 1st
  financialYearEnd: new Date(new Date().getFullYear(), 11, 31), // Dec 31st
}

/**
 * Hook for managing financial settings
 *
 * Features:
 * - Fetches financial settings from Firestore
 * - Provides update function for admins
 * - Auto-calculates inverse exchange rates
 * - Validates VAT rate and exchange rates
 *
 * Usage:
 * ```tsx
 * const { settings, loading, updateSettings } = useFinancialSettings()
 *
 * // Update currency
 * await updateSettings({ defaultCurrency: 'EUR' })
 *
 * // Update exchange rate (auto-calculates inverse)
 * await updateSettings({ exchangeRateBGNToEUR: 1.95 })
 * ```
 */
export function useFinancialSettings() {
  const { user, userData } = useAuth()
  const [settings, setSettings] = useState<FinancialSettings>(DEFAULT_FINANCIAL_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  // Fetch settings from Firestore
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true)
        const docRef = doc(db, COLLECTIONS.SETTINGS, 'financial')
        const docSnap = await getDoc(docRef)

        if (docSnap.exists()) {
          const data = docSnap.data()
          setSettings({
            defaultCurrency: data.defaultCurrency || DEFAULT_FINANCIAL_SETTINGS.defaultCurrency,
            exchangeRateBGNToEUR:
              data.exchangeRateBGNToEUR || DEFAULT_FINANCIAL_SETTINGS.exchangeRateBGNToEUR,
            exchangeRateEURToBGN:
              data.exchangeRateEURToBGN || DEFAULT_FINANCIAL_SETTINGS.exchangeRateEURToBGN,
            exchangeRateLastUpdated:
              data.exchangeRateLastUpdated?.toDate() ||
              DEFAULT_FINANCIAL_SETTINGS.exchangeRateLastUpdated,
            vatRate: data.vatRate || DEFAULT_FINANCIAL_SETTINGS.vatRate,
            vatEnabled:
              data.vatEnabled !== undefined
                ? data.vatEnabled
                : DEFAULT_FINANCIAL_SETTINGS.vatEnabled,
            vatNumber: data.vatNumber || DEFAULT_FINANCIAL_SETTINGS.vatNumber,
            invoicePrefix: data.invoicePrefix || DEFAULT_FINANCIAL_SETTINGS.invoicePrefix,
            currentInvoiceNumber:
              data.currentInvoiceNumber || DEFAULT_FINANCIAL_SETTINGS.currentInvoiceNumber,
            financialYearStart:
              data.financialYearStart?.toDate() || DEFAULT_FINANCIAL_SETTINGS.financialYearStart,
            financialYearEnd:
              data.financialYearEnd?.toDate() || DEFAULT_FINANCIAL_SETTINGS.financialYearEnd,
            updatedBy: data.updatedBy,
            updatedAt: data.updatedAt,
          })
        } else {
          console.log('No financial settings found in Firestore, using defaults')
          setSettings(DEFAULT_FINANCIAL_SETTINGS)
        }
      } catch (err) {
        console.error('Error fetching financial settings:', err)
        setError(err as Error)
        setSettings(DEFAULT_FINANCIAL_SETTINGS)
      } finally {
        setLoading(false)
      }
    }

    void fetchSettings()
  }, [])

  /**
   * Update financial settings
   * Validates inputs and auto-calculates inverse exchange rates
   *
   * @param updates - Partial settings to update
   * @returns Promise that resolves when update is complete
   */
  const updateSettings = async (updates: Partial<FinancialSettings>) => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    // Defense-in-depth: only admins can modify financial settings
    if (userData?.role !== 'admin') {
      toast.error('Нямате права за промяна на финансовите настройки')
      throw new Error('Unauthorized: admin role required')
    }

    try {
      // Validation
      if (updates.vatRate !== undefined) {
        if (updates.vatRate < 0 || updates.vatRate > 100) {
          toast.error('ДДС процентът трябва да е между 0 и 100')
          throw new Error('Invalid VAT rate')
        }
      }

      if (updates.exchangeRateBGNToEUR !== undefined) {
        if (updates.exchangeRateBGNToEUR <= 0) {
          toast.error('Обменният курс трябва да е по-голям от 0')
          throw new Error('Invalid exchange rate')
        }
      }

      if (updates.exchangeRateEURToBGN !== undefined) {
        if (updates.exchangeRateEURToBGN <= 0) {
          toast.error('Обменният курс трябва да е по-голям от 0')
          throw new Error('Invalid exchange rate')
        }
      }

      if (updates.currentInvoiceNumber !== undefined) {
        if (updates.currentInvoiceNumber < 1) {
          toast.error('Номерът на фактурата трябва да е поне 1')
          throw new Error('Invalid invoice number')
        }
      }

      // Auto-calculate inverse exchange rate
      const finalUpdates = { ...updates }

      if (updates.exchangeRateBGNToEUR !== undefined) {
        finalUpdates.exchangeRateEURToBGN = parseFloat(
          (1 / updates.exchangeRateBGNToEUR).toFixed(4)
        )
        finalUpdates.exchangeRateLastUpdated = new Date()
      } else if (updates.exchangeRateEURToBGN !== undefined) {
        finalUpdates.exchangeRateBGNToEUR = parseFloat(
          (1 / updates.exchangeRateEURToBGN).toFixed(4)
        )
        finalUpdates.exchangeRateLastUpdated = new Date()
      }

      const docRef = doc(db, COLLECTIONS.SETTINGS, 'financial')

      await setDoc(
        docRef,
        {
          ...finalUpdates,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )

      // Update local state
      setSettings((prev) => ({
        ...prev,
        ...finalUpdates,
        updatedBy: user.uid,
      }))

      toast.success('Финансовите настройки са актуализирани')
    } catch (err) {
      console.error('Error updating financial settings:', err)
      const errorMessage =
        err instanceof Error ? err.message : 'Грешка при актуализиране на настройките'
      if (!errorMessage.includes('Invalid')) {
        toast.error(errorMessage)
      }
      throw err
    }
  }

  /**
   * Reset invoice counter with confirmation
   */
  const resetInvoiceCounter = async () => {
    if (!user) {
      toast.error('Трябва да сте влезли в системата')
      throw new Error('User not authenticated')
    }

    const confirmed = window.confirm(
      'Сигурни ли сте, че искате да нулирате броя на фактурите?\n\nСледващата фактура ще бъде ' +
        settings.invoicePrefix +
        '1'
    )

    if (!confirmed) {
      return
    }

    await updateSettings({ currentInvoiceNumber: 1 })
    toast.success('Броячът на фактурите е нулиран')
  }

  return {
    settings,
    loading,
    error,
    updateSettings,
    resetInvoiceCounter,
  }
}
