import { useCallback, useMemo } from 'react'
import { useSystemConfig } from './useSystemConfig'

/**
 * Hook for getting amounts in the primary currency
 *
 * This hook makes currency switching easy:
 * - When primaryCurrency is 'BGN', uses .amount fields
 * - When primaryCurrency is 'EUR', uses .amountEUR fields (with fallback conversion)
 *
 * Benefits:
 * - Single source of truth for amount selection
 * - Easy switching between BGN and EUR as primary
 * - Automatic fallback if EUR field is missing
 *
 * @example
 * ```tsx
 * const { getAmount, sumAmounts, primaryField } = usePrimaryAmount()
 *
 * // Get single amount
 * const amount = getAmount(payment) // Returns .amount or .amountEUR based on config
 *
 * // Sum multiple amounts
 * const total = sumAmounts(payments, p => getAmount(p))
 *
 * // Or use primaryField for simple access
 * const total = payments.reduce((sum, p) => sum + (p[primaryField] ?? 0), 0)
 * ```
 */
export function usePrimaryAmount() {
  const { config } = useSystemConfig()
  const { primaryCurrency, bgnToEurRate } = config.currency

  /**
   * Field name to use for primary amount
   * 'amount' for BGN, 'amountEUR' for EUR
   */
  const primaryField = useMemo(() => {
    return primaryCurrency === 'EUR' ? 'amountEUR' : 'amount'
  }, [primaryCurrency])

  /**
   * Field name for fee (students)
   */
  const feeField = useMemo(() => {
    return primaryCurrency === 'EUR' ? 'feeEUR' : 'fee'
  }, [primaryCurrency])

  /**
   * Field name for price (groups)
   */
  const priceField = useMemo(() => {
    return primaryCurrency === 'EUR' ? 'priceEUR' : 'price'
  }, [primaryCurrency])

  /**
   * Get amount from payment/expense in primary currency
   * Falls back to conversion if primary field is missing
   */
  const getAmount = useCallback(
    (item: { amount?: number; amountEUR?: number } | null | undefined): number => {
      if (!item) {
        return 0
      }

      if (primaryCurrency === 'EUR') {
        // EUR primary: prefer amountEUR, fallback to converted amount
        if (typeof item.amountEUR === 'number') {
          return item.amountEUR
        }
        if (typeof item.amount === 'number') {
          return Number((item.amount / bgnToEurRate).toFixed(2))
        }
        return 0
      } else {
        // BGN primary: prefer amount, fallback to converted amountEUR
        if (typeof item.amount === 'number') {
          return item.amount
        }
        if (typeof item.amountEUR === 'number') {
          return Number((item.amountEUR * bgnToEurRate).toFixed(2))
        }
        return 0
      }
    },
    [primaryCurrency, bgnToEurRate]
  )

  /**
   * Get fee from student in primary currency
   */
  const getFee = useCallback(
    (student: { fee?: number; feeEUR?: number } | null | undefined): number => {
      if (!student) {
        return 0
      }

      if (primaryCurrency === 'EUR') {
        if (typeof student.feeEUR === 'number') {
          return student.feeEUR
        }
        if (typeof student.fee === 'number') {
          return Number((student.fee / bgnToEurRate).toFixed(2))
        }
        return 0
      } else {
        if (typeof student.fee === 'number') {
          return student.fee
        }
        if (typeof student.feeEUR === 'number') {
          return Number((student.feeEUR * bgnToEurRate).toFixed(2))
        }
        return 0
      }
    },
    [primaryCurrency, bgnToEurRate]
  )

  /**
   * Get price from group in primary currency
   */
  const getPrice = useCallback(
    (group: { price?: number; priceEUR?: number } | null | undefined): number => {
      if (!group) {
        return 0
      }

      if (primaryCurrency === 'EUR') {
        if (typeof group.priceEUR === 'number') {
          return group.priceEUR
        }
        if (typeof group.price === 'number') {
          return Number((group.price / bgnToEurRate).toFixed(2))
        }
        return 0
      } else {
        if (typeof group.price === 'number') {
          return group.price
        }
        if (typeof group.priceEUR === 'number') {
          return Number((group.priceEUR * bgnToEurRate).toFixed(2))
        }
        return 0
      }
    },
    [primaryCurrency, bgnToEurRate]
  )

  /**
   * Sum amounts from array of items
   */
  const sumAmounts = useCallback(
    <T extends { amount?: number; amountEUR?: number }>(items: T[] | undefined): number => {
      if (!items?.length) {
        return 0
      }
      return items.reduce((sum, item) => sum + getAmount(item), 0)
    },
    [getAmount]
  )

  return {
    // Field names for direct access
    primaryField,
    feeField,
    priceField,

    // Getter functions with fallback conversion
    getAmount,
    getFee,
    getPrice,

    // Aggregation helpers
    sumAmounts,

    // Config values
    primaryCurrency,
    bgnToEurRate,
  }
}
