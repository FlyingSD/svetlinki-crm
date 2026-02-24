/**
 * Audit Logger - Centralized logging for all CRUD operations
 *
 * @description This utility provides a centralized way to log all data changes
 * to the activity_logs collection in Firestore. All hooks should use this
 * utility to ensure consistent audit trail.
 *
 * @security Non-blocking - Uses try/catch to prevent logging errors from breaking app
 */

import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import type { ActivityLog } from '@/types'

/**
 * Log parameters interface
 */
export interface LogActivityParams {
  action: 'create' | 'update' | 'delete' | 'read' | 'export' | 'restore'
  entity:
    | 'student'
    | 'payment'
    | 'expense'
    | 'event'
    | 'discount'
    | 'parent'
    | 'inventory'
    | 'invoice'
    | 'group'
    | 'homework'
    | 'attendance'
    | 'data-explorer'
    | 'backup'
  entityId: string
  description: string
  metadata?: Record<string, any> // Additional details like changed fields, old values, etc.
  severity?: 'info' | 'warning' | 'error' // Defaults to 'info'
  userId: string // Current user ID
  userName: string // Current user name
}

/**
 * Log an activity to the activity_logs collection
 *
 * @description Creates an audit log entry in Firestore with timestamp and user info.
 * This function is non-blocking and will not throw errors to prevent disrupting the main flow.
 *
 * @param params - Log parameters
 * @returns Promise<void> - Resolves when log is created, catches all errors internally
 *
 * @example
 * ```typescript
 * await logActivity({
 *   action: 'create',
 *   entity: 'student',
 *   entityId: docRef.id,
 *   description: `Created student: ${data.name}`,
 *   metadata: { studentCode: data.studentCode, group: data.group },
 *   userId: user.uid,
 *   userName: user.displayName || user.email,
 * })
 * ```
 */
export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    const { action, entity, entityId, description, metadata, severity, userId, userName } = params

    // Validate required fields
    if (!action || !entity || !entityId || !description || !userId || !userName) {
      console.warn('Audit log skipped: Missing required fields', params)
      return
    }

    // Get user IP address (if available in browser)
    let ipAddress: string | undefined
    try {
      // Note: This will only work if you have an API endpoint to fetch IP
      // For now, we'll leave it undefined. Can be enhanced later.
      ipAddress = undefined
    } catch {
      ipAddress = undefined
    }

    // Create log entry - 🔧 FIX: Don't include ipAddress if undefined (Firebase doesn't accept undefined)
    const logEntry: Omit<ActivityLog, 'id'> = {
      userId,
      userName,
      action,
      entity,
      entityId,
      description,
      metadata: metadata || {},
      severity: severity || 'info',
      timestamp: serverTimestamp() as any, // Firestore will set server timestamp
    }

    // Only add ipAddress if it has a value
    if (ipAddress) {
      ;(logEntry as any).ipAddress = ipAddress
    }

    // Write to Firestore (non-blocking)
    await addDoc(collection(db, COLLECTIONS.ACTIVITY_LOG), logEntry)

    // Optional: Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log('[AUDIT LOG]', {
        action,
        entity,
        entityId,
        description,
        userName,
      })
    }
  } catch (error) {
    // Catch all errors to prevent breaking the main flow
    console.error('Failed to create audit log:', error)
    // Do NOT throw - audit logging should never break the app
  }
}

/**
 * Helper function to log student-related actions
 */
export async function logStudentActivity(
  action: 'create' | 'update' | 'delete',
  studentId: string,
  studentName: string,
  userId: string,
  userName: string,
  metadata?: Record<string, any>
): Promise<void> {
  const actionVerbs = {
    create: 'Created',
    update: 'Updated',
    delete: 'Deleted',
  }

  await logActivity({
    action,
    entity: 'student',
    entityId: studentId,
    description: `${actionVerbs[action]} student: ${studentName}`,
    metadata,
    severity: action === 'delete' ? 'warning' : 'info',
    userId,
    userName,
  })
}

/**
 * Helper function to log payment-related actions
 */
export async function logPaymentActivity(
  action: 'create' | 'update' | 'delete',
  paymentId: string,
  studentName: string,
  amount: number,
  userId: string,
  userName: string,
  metadata?: Record<string, any>
): Promise<void> {
  const actionVerbs = {
    create: 'Created',
    update: 'Updated',
    delete: 'Deleted',
  }

  await logActivity({
    action,
    entity: 'payment',
    entityId: paymentId,
    description: `${actionVerbs[action]} payment: ${amount} BGN for ${studentName}`,
    metadata,
    severity: action === 'delete' ? 'warning' : 'info',
    userId,
    userName,
  })
}

/**
 * Helper function to log expense-related actions
 */
export async function logExpenseActivity(
  action: 'create' | 'update' | 'delete',
  expenseId: string,
  category: string,
  amount: number,
  userId: string,
  userName: string,
  metadata?: Record<string, any>
): Promise<void> {
  const actionVerbs = {
    create: 'Created',
    update: 'Updated',
    delete: 'Deleted',
  }

  await logActivity({
    action,
    entity: 'expense',
    entityId: expenseId,
    description: `${actionVerbs[action]} expense: ${category} - ${amount} BGN`,
    metadata,
    severity: action === 'delete' ? 'warning' : 'info',
    userId,
    userName,
  })
}

/**
 * Helper function to log parent-related actions
 */
export async function logParentActivity(
  action: 'create' | 'update' | 'delete',
  parentId: string,
  parentName: string,
  userId: string,
  userName: string,
  metadata?: Record<string, any>
): Promise<void> {
  const actionVerbs = {
    create: 'Created',
    update: 'Updated',
    delete: 'Deleted',
  }

  await logActivity({
    action,
    entity: 'parent',
    entityId: parentId,
    description: `${actionVerbs[action]} parent: ${parentName}`,
    metadata,
    severity: action === 'delete' ? 'warning' : 'info',
    userId,
    userName,
  })
}
