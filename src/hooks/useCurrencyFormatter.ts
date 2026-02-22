import { useCallback } from 'react'
import { useSystemConfig } from './useSystemConfig'
import { formatCurrency, formatCurrencyDual, bgnToEur, eurToBgn } from '@/utils/formatters'

/**
 * Hook for currency formatting with dynamic system configuration
 *
 * Uses the currency settings from useSystemConfig to:
 * - Format amounts in the primary currency
 * - Optionally show both currencies
 * - Convert between BGN and EUR using the configured rate
 *
 * @example
 * ```tsx
 * const { format, formatDual, toEur, toBgn } = useCurrencyFormatter()
 *
 * // Format in primary currency
 * <span>{format(100)}</span> // "100.00 лв" or "€100.00"
 *
 * // Format with both currencies if enabled
 * <span>{formatWithConfig(100)}</span> // "100.00 лв (€51.13)" if showBothCurrencies
 *
 * // Convert amounts
 * const eurAmount = toEur(195.58) // 100.00
 * const bgnAmount = toBgn(100) // 195.58
 * ```
 */
export function useCurrencyFormatter() {
  const { config, loading } = useSystemConfig()
  const { primaryCurrency, bgnToEurRate, showBothCurrencies } = config.currency

  /**
   * Format amount in the specified currency (defaults to primary currency)
   */
  const format = useCallback(
    (amount: number, currency?: 'BGN' | 'EUR') => {
      return formatCurrency(amount, currency ?? primaryCurrency)
    },
    [primaryCurrency]
  )

  /**
   * Format amount with both currencies shown
   */
  const formatDual = useCallback(
    (amount: number, currency?: 'BGN' | 'EUR') => {
      return formatCurrencyDual(amount, currency ?? primaryCurrency, bgnToEurRate)
    },
    [primaryCurrency, bgnToEurRate]
  )

  /**
   * Format amount based on system config
   * If showBothCurrencies is enabled, shows dual format
   * Otherwise shows primary currency only
   */
  const formatWithConfig = useCallback(
    (amount: number, currency?: 'BGN' | 'EUR') => {
      if (showBothCurrencies) {
        return formatCurrencyDual(amount, currency ?? primaryCurrency, bgnToEurRate)
      }
      return formatCurrency(amount, currency ?? primaryCurrency)
    },
    [primaryCurrency, bgnToEurRate, showBothCurrencies]
  )

  /**
   * Convert BGN to EUR using configured rate
   */
  const toEur = useCallback(
    (bgn: number) => {
      if (bgn < 0) {
        return 0
      }
      return Number((bgn / bgnToEurRate).toFixed(2))
    },
    [bgnToEurRate]
  )

  /**
   * Convert EUR to BGN using configured rate
   */
  const toBgn = useCallback(
    (eur: number) => {
      if (eur < 0) {
        return 0
      }
      return Number((eur * bgnToEurRate).toFixed(2))
    },
    [bgnToEurRate]
  )

  return {
    // Formatters
    format,
    formatDual,
    formatWithConfig,

    // Converters
    toEur,
    toBgn,

    // Config values (for direct access)
    primaryCurrency,
    bgnToEurRate,
    showBothCurrencies,

    // Loading state
    loading,
  }
}
