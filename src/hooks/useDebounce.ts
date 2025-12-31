import { useState, useEffect } from 'react'

/**
 * Debounces a value by the specified delay.
 * Useful for search inputs to avoid excessive filtering/API calls.
 *
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @returns The debounced value
 *
 * @example
 * const [search, setSearch] = useState('')
 * const debouncedSearch = useDebounce(search, 300)
 *
 * // Use debouncedSearch for filtering instead of search
 * const filtered = useMemo(() =>
 *   items.filter(i => i.name.includes(debouncedSearch)),
 *   [items, debouncedSearch]
 * )
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(timer)
    }
  }, [value, delay])

  return debouncedValue
}
