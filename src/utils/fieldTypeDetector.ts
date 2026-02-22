/**
 * Field Type Detector - Automatically detect field types from values
 *
 * @description Detects data types from Firestore document values to enable
 * appropriate filtering and editing UI components.
 */

import { Timestamp } from 'firebase/firestore'

export type FieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'timestamp'
  | 'array'
  | 'object'
  | 'null'
  | 'undefined'

export interface FilterOption {
  value: string
  label: string
}

/**
 * Detect the type of a field value
 *
 * @param value - The value to analyze
 * @returns The detected field type
 *
 * @example
 * ```ts
 * detectFieldType('hello') // 'string'
 * detectFieldType(123) // 'number'
 * detectFieldType(true) // 'boolean'
 * detectFieldType(new Date()) // 'date'
 * detectFieldType(Timestamp.now()) // 'timestamp'
 * detectFieldType([1, 2, 3]) // 'array'
 * detectFieldType({ a: 1 }) // 'object'
 * ```
 */
export function detectFieldType(value: any): FieldType {
  // Handle null and undefined
  if (value === null) {
    return 'null'
  }
  if (value === undefined) {
    return 'undefined'
  }

  // Handle Firestore Timestamp
  if (value instanceof Timestamp || (value?.toDate && typeof value.toDate === 'function')) {
    return 'timestamp'
  }

  // Handle Date objects
  if (value instanceof Date) {
    return 'date'
  }

  // Handle primitive types
  if (typeof value === 'boolean') {
    return 'boolean'
  }
  if (typeof value === 'number') {
    return 'number'
  }
  if (typeof value === 'string') {
    return 'string'
  }

  // Handle arrays
  if (Array.isArray(value)) {
    return 'array'
  }

  // Handle objects (must be after all other object checks)
  if (typeof value === 'object') {
    return 'object'
  }

  // Fallback
  return 'string'
}

/**
 * Get available filter options based on field type
 *
 * @param type - The field type
 * @returns Array of filter options for this type
 *
 * @example
 * ```ts
 * getFilterOptionsForType('string')
 * // [{ value: 'contains', label: 'Contains' }, ...]
 * ```
 */
export function getFilterOptionsForType(type: FieldType): FilterOption[] {
  switch (type) {
    case 'string':
      return [
        { value: 'contains', label: 'Contains' },
        { value: 'equals', label: 'Equals' },
        { value: 'startsWith', label: 'Starts with' },
        { value: 'endsWith', label: 'Ends with' },
        { value: 'notContains', label: 'Does not contain' },
      ]

    case 'number':
      return [
        { value: 'equals', label: '=' },
        { value: 'notEquals', label: '!=' },
        { value: 'greaterThan', label: '>' },
        { value: 'lessThan', label: '<' },
        { value: 'greaterThanOrEqual', label: '>=' },
        { value: 'lessThanOrEqual', label: '<=' },
        { value: 'between', label: 'Between' },
      ]

    case 'boolean':
      return [
        { value: 'true', label: 'True' },
        { value: 'false', label: 'False' },
        { value: 'any', label: 'Any' },
      ]

    case 'date':
    case 'timestamp':
      return [
        { value: 'before', label: 'Before' },
        { value: 'after', label: 'After' },
        { value: 'between', label: 'Between' },
        { value: 'today', label: 'Today' },
        { value: 'thisWeek', label: 'This Week' },
        { value: 'thisMonth', label: 'This Month' },
        { value: 'lastWeek', label: 'Last Week' },
        { value: 'lastMonth', label: 'Last Month' },
      ]

    case 'array':
      return [
        { value: 'contains', label: 'Contains' },
        { value: 'isEmpty', label: 'Is Empty' },
        { value: 'isNotEmpty', label: 'Is Not Empty' },
      ]

    default:
      return [{ value: 'exists', label: 'Exists' }]
  }
}

/**
 * Format value for display in table cell
 *
 * @param value - The value to format
 * @param type - The field type
 * @returns Formatted string for display
 *
 * @example
 * ```ts
 * formatValueForDisplay(Timestamp.now(), 'timestamp') // '15.11.2025 14:30'
 * formatValueForDisplay([1, 2, 3], 'array') // '[1, 2, 3]'
 * formatValueForDisplay(true, 'boolean') // '✓'
 * ```
 */
export function formatValueForDisplay(value: any, type: FieldType): string {
  if (value === null || value === undefined) {
    return '-'
  }

  switch (type) {
    case 'timestamp':
      try {
        const date = value.toDate ? value.toDate() : value
        return new Intl.DateTimeFormat('bg-BG', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(date)
      } catch {
        return String(value)
      }

    case 'date':
      try {
        return new Intl.DateTimeFormat('bg-BG', {
          dateStyle: 'short',
        }).format(value)
      } catch {
        return String(value)
      }

    case 'boolean':
      return value ? '✓' : '✗'

    case 'array':
      if (!Array.isArray(value)) {
        return '-'
      }
      if (value.length === 0) {
        return '(empty)'
      }
      if (value.length > 3) {
        return `[${value.slice(0, 3).join(', ')}, ...]`
      }
      return `[${value.join(', ')}]`

    case 'object':
      try {
        const keys = Object.keys(value)
        if (keys.length === 0) {
          return '{}'
        }
        if (keys.length > 3) {
          return `{${keys.slice(0, 3).join(', ')}, ...}`
        }
        return `{${keys.join(', ')}}`
      } catch {
        return String(value)
      }

    case 'number':
      return new Intl.NumberFormat('bg-BG').format(value)

    default:
      return String(value)
  }
}

/**
 * Determine if a field should be editable
 *
 * @param fieldName - The name of the field
 * @returns True if field can be edited
 */
export function isFieldEditable(fieldName: string): boolean {
  const systemFields = ['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'timestamp']

  return !systemFields.includes(fieldName)
}

/**
 * Extract unique field names from a collection of documents
 *
 * @param documents - Array of Firestore documents
 * @returns Array of unique field names
 */
export function extractFieldNames(documents: any[]): string[] {
  const fieldSet = new Set<string>()

  documents.forEach((doc) => {
    Object.keys(doc).forEach((key) => {
      if (key !== 'id') {
        // id is always present, but we add it manually first
        fieldSet.add(key)
      }
    })
  })

  // Always show id first, then the rest alphabetically
  return ['id', ...Array.from(fieldSet).sort()]
}

/**
 * Get a sample value from documents for a field (for type detection)
 *
 * @param documents - Array of documents
 * @param fieldName - The field to sample
 * @returns A non-null value for this field, or undefined
 */
export function getSampleValue(documents: any[], fieldName: string): any {
  for (const doc of documents) {
    const value = doc[fieldName]
    if (value !== null && value !== undefined) {
      return value
    }
  }
  return undefined
}
