/**
 * Error Tracking System
 * Captures and logs errors to Firestore for system health monitoring
 */

import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'

export interface ErrorContext {
  page?: string
  user?: string
  userName?: string
  action?: string
  component?: string
  additionalData?: Record<string, any>
}

export interface ErrorLog {
  id?: string
  message: string
  stack?: string
  type: 'error' | 'promise_rejection' | 'network' | 'firestore' | 'auth' | 'validation'
  severity: 'low' | 'medium' | 'high' | 'critical'
  context: ErrorContext
  userAgent: string
  url: string
  timestamp: any
  resolved: boolean
}

/**
 * Log error to Firestore 'system_errors' collection
 */
export async function logError(
  error: Error,
  context?: ErrorContext,
  type: ErrorLog['type'] = 'error',
  severity: ErrorLog['severity'] = 'medium'
): Promise<void> {
  try {
    const errorData: Omit<ErrorLog, 'id'> = {
      message: error.message || 'Unknown error',
      stack: error.stack,
      type,
      severity,
      context: {
        page: context?.page || window.location.pathname,
        user: context?.user,
        userName: context?.userName,
        action: context?.action,
        component: context?.component,
        additionalData: context?.additionalData,
      },
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: serverTimestamp(),
      resolved: false,
    }

    // Only log to Firestore if not in development mode to avoid spam
    if (process.env.NODE_ENV === 'production') {
      await addDoc(collection(db, COLLECTIONS.SYSTEM_ERRORS), errorData)
    }

    // Always log to console for development
    console.error('[ErrorTracker]', {
      type,
      severity,
      message: error.message,
      context,
      stack: error.stack,
    })
  } catch (loggingError) {
    // Prevent infinite loop if error logging fails
    console.error('[ErrorTracker] Failed to log error:', loggingError)
  }
}

/**
 * Log Firestore-specific errors
 */
export function logFirestoreError(
  error: Error,
  collection: string,
  operation: 'read' | 'write' | 'update' | 'delete',
  context?: ErrorContext
): Promise<void> {
  return logError(
    error,
    {
      ...context,
      action: `Firestore ${operation} on ${collection}`,
    },
    'firestore',
    'high'
  )
}

/**
 * Log authentication errors
 */
export function logAuthError(error: Error, action: string, context?: ErrorContext): Promise<void> {
  return logError(
    error,
    {
      ...context,
      action: `Auth: ${action}`,
    },
    'auth',
    'high'
  )
}

/**
 * Log network errors
 */
export function logNetworkError(error: Error, url: string, context?: ErrorContext): Promise<void> {
  return logError(
    error,
    {
      ...context,
      action: `Network request to ${url}`,
    },
    'network',
    'medium'
  )
}

/**
 * Log validation errors
 */
export function logValidationError(
  error: Error,
  field: string,
  context?: ErrorContext
): Promise<void> {
  return logError(
    error,
    {
      ...context,
      action: `Validation failed for ${field}`,
    },
    'validation',
    'low'
  )
}

// Global error handler for uncaught errors
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    void logError(
      event.error || new Error(event.message),
      {
        page: window.location.pathname,
        component: event.filename,
      },
      'error',
      'high'
    )
  })

  // Promise rejection handler
  window.addEventListener('unhandledrejection', (event) => {
    void logError(
      event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
      {
        page: window.location.pathname,
      },
      'promise_rejection',
      'high'
    )
  })
}

/**
 * Create a boundary-safe error wrapper
 * Use this in React Error Boundaries
 */
export function createBoundaryError(error: Error, componentStack?: string): Error {
  const boundaryError = new Error(error.message)
  boundaryError.name = 'React Error Boundary'
  boundaryError.stack = componentStack || error.stack
  return boundaryError
}

/**
 * Performance tracking helper
 */
export function trackPerformance(operation: string, duration: number, context?: ErrorContext) {
  if (duration > 5000) {
    // Log slow operations (>5s)
    void logError(
      new Error(`Slow operation detected: ${operation} took ${duration}ms`),
      {
        ...context,
        action: operation,
        additionalData: { duration },
      },
      'error',
      'low'
    )
  }
}

/**
 * Batch error logging utility
 */
export class ErrorBatcher {
  private errors: Array<{ error: Error; context?: ErrorContext }> = []
  private batchSize = 10
  private flushInterval = 30000 // 30 seconds

  constructor() {
    if (typeof window !== 'undefined') {
      setInterval(() => this.flush(), this.flushInterval)
    }
  }

  add(error: Error, context?: ErrorContext) {
    this.errors.push({ error, context })

    if (this.errors.length >= this.batchSize) {
      void this.flush()
    }
  }

  async flush() {
    if (this.errors.length === 0) {
      return
    }

    const batch = [...this.errors]
    this.errors = []

    // Log all errors in parallel
    await Promise.allSettled(batch.map(({ error, context }) => logError(error, context)))
  }
}

// Export singleton instance
export const errorBatcher = new ErrorBatcher()
