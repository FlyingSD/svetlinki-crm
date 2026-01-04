import { useCallback } from 'react'
import { useSystemConfig } from './useSystemConfig'
import { formatCurrency } from '@/utils/formatters'

/**
 * Hook for currency formatting with dynamic system configuration
 *
 * AFTER MIGRATION: All amounts in database are now stored in EUR.
 * BGN is only shown as secondary currency for display purposes.
 *
 * @example
 * ```tsx
 * const { format, toBgn } = useCurrencyFormatter()
 *
 * // Format EUR amount (optionally shows BGN if enabled in settings)
 * <span>{format(100)}</span> // "€100.00" or "€100.00 (195.58 лв)"
 *
 * // Convert to BGN for display
 * const bgnAmount = toBgn(100) // 195.58
 * ```
 */
export function useCurrencyFormatter() {
  const { config, loading } = useSystemConfig()
  const { bgnToEurRate, showBothCurrencies } = config.currency

  /**
   * Format EUR amount with optional BGN display
   * This is the main formatting function to use everywhere.
   *
   * @param amountEUR - Amount in EUR (all database values are now in EUR)
   * @param _currency - DEPRECATED: Ignored, kept for backward compatibility
   * @returns Formatted string, e.g., "€100.00" or "€100.00 (195.58 лв)"
   *
   * @example
   * format(100) // "€100.00" (if showBothCurrencies is false)
   * format(100) // "€100.00 (195.58 лв)" (if showBothCurrencies is true)
   */
  const format = useCallback(
    (amountEUR: number, _currency?: 'BGN' | 'EUR') => {
      if (typeof amountEUR !== 'number' || isNaN(amountEUR)) {
        return formatCurrency(0, 'EUR')
      }

      const eurFormatted = formatCurrency(amountEUR, 'EUR')

      if (showBothCurrencies) {
        const bgnAmount = amountEUR * bgnToEurRate
        return `${eurFormatted} (${formatCurrency(bgnAmount, 'BGN')})`
      }

      return eurFormatted
    },
    [bgnToEurRate, showBothCurrencies]
  )

  /**
   * Format amount showing only EUR (ignores showBothCurrencies setting)
   */
  const formatEurOnly = useCallback((amountEUR: number) => {
    if (typeof amountEUR !== 'number' || isNaN(amountEUR)) {
      return formatCurrency(0, 'EUR')
    }
    return formatCurrency(amountEUR, 'EUR')
  }, [])

  /**
   * Format amount showing only BGN (for special cases)
   */
  const formatBgnOnly = useCallback(
    (amountEUR: number) => {
      if (typeof amountEUR !== 'number' || isNaN(amountEUR)) {
        return formatCurrency(0, 'BGN')
      }
      const bgnAmount = amountEUR * bgnToEurRate
      return formatCurrency(bgnAmount, 'BGN')
    },
    [bgnToEurRate]
  )

  /**
   * Convert EUR to BGN using configured rate
   */
  const toBgn = useCallback(
    (eur: number) => {
      if (typeof eur !== 'number' || isNaN(eur) || eur < 0) {
        return 0
      }
      return Number((eur * bgnToEurRate).toFixed(2))
    },
    [bgnToEurRate]
  )

  /**
   * Convert BGN to EUR using configured rate
   * (For legacy data or user input in BGN)
   */
  const toEur = useCallback(
    (bgn: number) => {
      if (typeof bgn !== 'number' || isNaN(bgn) || bgn < 0) {
        return 0
      }
      return Number((bgn / bgnToEurRate).toFixed(2))
    },
    [bgnToEurRate]
  )

  // ============================================================================
  // LEGACY COMPATIBILITY
  // These aliases exist for backward compatibility with existing code.
  // They all work the same way since all data is now in EUR.
  // ============================================================================

  /** @deprecated Use format() instead - all data is now in EUR */
  const formatWithConfig = format

  /** @deprecated Use format() instead - all data is now in EUR */
  const formatFromBGN = useCallback(
    (amountInBGN: number) => {
      // Convert BGN to EUR, then format
      const amountEUR = toEur(amountInBGN)
      return format(amountEUR)
    },
    [format, toEur]
  )

  /** @deprecated Use format() instead - all data is now in EUR */
  const formatDualStorage = useCallback(
    (_amountBGN: number, amountEUR?: number) => {
      // Prefer EUR if available, otherwise convert from BGN
      if (amountEUR !== undefined && amountEUR !== null) {
        return format(amountEUR)
      }
      return formatFromBGN(_amountBGN)
    },
    [format, formatFromBGN]
  )

  /** @deprecated Use format() instead */
  const formatDual = format

  return {
    // Main formatter (USE THIS)
    format,

    // Currency-specific formatters
    formatEurOnly,
    formatBgnOnly,

    // Converters
    toBgn,
    toEur,

    // Config values
    bgnToEurRate,
    showBothCurrencies,

    // Loading state
    loading,

    // Legacy aliases (for backward compatibility)
    formatWithConfig,
    formatFromBGN,
    formatDualStorage,
    formatDual,

    // Legacy: primaryCurrency is always EUR now
    primaryCurrency: 'EUR' as const,
  }
}
