/**
 * Parent Notification Cloud Functions
 *
 * Real-time triggers for parent notifications:
 * - Homework verification -> Parent notification
 * - Token awards -> Parent notification
 * - Teacher notes -> Parent notification
 *
 * Uses dynamic templates from Firestore (admin-configurable)
 */

import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import { renderNotificationFromTemplate } from './templateHelper'

// Cache for system config (5 minute TTL)
let configCache: {
  disabledTemplates: string[]
  timestamp: number
} = {
  disabledTemplates: [],
  timestamp: 0,
}
const CONFIG_CACHE_TTL = 5 * 60 * 1000 // 5 minutes

/**
 * Check if a notification template is enabled
 * Fetches disabledTemplates from system_config/notifications with caching
 */
async function isTemplateEnabled(templateKey: string): Promise<boolean> {
  const now = Date.now()

  // Refresh cache if expired
  if (now - configCache.timestamp > CONFIG_CACHE_TTL) {
    try {
      const configDoc = await admin
        .firestore()
        .collection('system_config')
        .doc('notifications')
        .get()

      configCache = {
        disabledTemplates: configDoc.exists ? configDoc.data()?.disabledTemplates || [] : [],
        timestamp: now,
      }
    } catch (error) {
      functions.logger.error('Error fetching notification config:', error)
      // Keep using cached data on error
    }
  }

  const isEnabled = !configCache.disabledTemplates.includes(templateKey)
  if (!isEnabled) {
    functions.logger.info(`Template ${templateKey} is disabled, skipping notification`)
  }
  return isEnabled
}

/**
 * Resolve parent document IDs to Firebase Auth user IDs
 * Uses batch read for efficiency
 *
 * @param parentDocIds - Array of parent Firestore document IDs
 * @returns Array of Firebase Auth user IDs (only for registered parents)
 */
export async function resolveParentUserIds(parentDocIds: string[]): Promise<string[]> {
  if (parentDocIds.length === 0) return []

  const db = admin.firestore()
  const authUserIds: string[] = []

  try {
    // Batch read all parent documents
    const parentRefs = parentDocIds.map((id) => db.collection('parents').doc(id))
    const parentDocs = await db.getAll(...parentRefs)

    for (const doc of parentDocs) {
      if (!doc.exists) {
        functions.logger.warn(`Parent document ${doc.id} not found`)
        continue
      }

      const data = doc.data()
      const userId = data?.userId

      if (userId && data?.hasAccount === true) {
        // Parent has registered account - can receive notifications
        authUserIds.push(userId)
      } else {
        // Parent hasn't registered yet - skip silently (normal case)
        functions.logger.debug(`Parent ${doc.id} has no account yet, skipping notification`)
      }
    }

    return authUserIds
  } catch (error) {
    functions.logger.error('Error resolving parent user IDs:', error)
    return []
  }
}

// Helper: Create notification document using templates
async function createParentNotificationFromTemplate(params: {
  userId: string
  type: string
  variant?: string
  variables: Record<string, string | number>
  fallback: { title: string; body: string }
  referenceType?: string
  referenceId?: string
}): Promise<string> {
  // Get rendered template
  const rendered = await renderNotificationFromTemplate(
    params.type,
    params.variant || 'default',
    params.variables,
    params.fallback
  )

  const notificationRef = admin.firestore().collection('notifications').doc()

  await notificationRef.set({
    id: notificationRef.id,
    userId: params.userId,
    type: params.type,
    title: rendered.title,
    body: rendered.body,
    emailSubject: rendered.emailSubject || null,
    priority: rendered.priority,
    referenceType: params.referenceType || null,
    referenceId: params.referenceId || null,
    isRead: false,
    readAt: null,
    channels: rendered.channels,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  functions.logger.info(`Parent notification created: ${params.type} for ${params.userId}`)
  return notificationRef.id
}

// Helper: Check if notification was recently sent (prevent duplicates)
async function wasNotificationSentRecently(
  userId: string,
  type: string,
  referenceId: string,
  hoursAgo: number = 24
): Promise<boolean> {
  const cutoff = new Date()
  cutoff.setHours(cutoff.getHours() - hoursAgo)

  const existing = await admin
    .firestore()
    .collection('notifications')
    .where('userId', '==', userId)
    .where('type', '==', type)
    .where('referenceId', '==', referenceId)
    .where('createdAt', '>=', admin.firestore.Timestamp.fromDate(cutoff))
    .limit(1)
    .get()

  return !existing.empty
}

/**
 * Trigger: Homework Verification -> Parent Notification
 * When teacher verifies homework (increases markedRows), notify parents
 */
export const onStudentHomeworkUpdate = functions
  .region('europe-west1')
  .firestore.document('students/{studentId}')
  .onUpdate(async (change, context) => {
    // Check if template is enabled FIRST (avoid unnecessary processing)
    if (!(await isTemplateEnabled('homework_verified_default'))) {
      return null
    }

    const before = change.before.data()
    const after = change.after.data()
    const studentId = context.params.studentId

    const beforeMarked = before.activeHomework?.markedRows || 0
    const afterMarked = after.activeHomework?.markedRows || 0

    // Only trigger if rows increased (teacher verified)
    if (afterMarked <= beforeMarked) {
      return null
    }

    const parentDocIds = after.parentIds || []
    if (parentDocIds.length === 0) {
      functions.logger.info(`No parents for student ${studentId}`)
      return null
    }

    // Resolve parent doc IDs to Auth user IDs
    const parentUserIds = await resolveParentUserIds(parentDocIds)
    if (parentUserIds.length === 0) {
      functions.logger.info(`No registered parents for student ${studentId}`)
      return null
    }

    const rowsVerified = afterMarked - beforeMarked

    for (const userId of parentUserIds) {
      try {
        if (await wasNotificationSentRecently(userId, 'homework_verified', studentId, 1)) {
          functions.logger.info(`Skipping duplicate homework_verified for ${userId}`)
          continue
        }

        await createParentNotificationFromTemplate({
          userId,
          type: 'homework_verified',
          variant: 'default',
          variables: {
            studentName: after.name || 'Ученик',
            rowsVerified,
          },
          fallback: {
            title: 'Домашното е проверено',
            body: `${after.name} - ${rowsVerified} реда одобрени`,
          },
          referenceType: 'student',
          referenceId: studentId,
        })
      } catch (error) {
        functions.logger.error(`Error notifying parent ${userId}:`, error)
      }
    }

    return null
  })

/**
 * Trigger: Token Transaction -> Parent Notification
 * When tokens are awarded (positive amount), notify parents
 */
export const onTokenTransaction = functions
  .region('europe-west1')
  .firestore.document('tokenTransactions/{transactionId}')
  .onCreate(async (snap, context) => {
    // Check if template is enabled FIRST
    if (!(await isTemplateEnabled('tokens_awarded_default'))) {
      return null
    }

    const transaction = snap.data()

    if (transaction.amount <= 0) {
      return null
    }

    const studentDoc = await admin
      .firestore()
      .collection('students')
      .doc(transaction.studentId)
      .get()

    if (!studentDoc.exists) {
      functions.logger.error(`Student ${transaction.studentId} not found`)
      return null
    }

    const student = studentDoc.data()!
    const parentDocIds = student.parentIds || []

    if (parentDocIds.length === 0) {
      functions.logger.info(`No parents for student ${transaction.studentId}`)
      return null
    }

    // Resolve parent doc IDs to Auth user IDs
    const parentUserIds = await resolveParentUserIds(parentDocIds)
    if (parentUserIds.length === 0) {
      functions.logger.info(`No registered parents for student ${transaction.studentId}`)
      return null
    }

    for (const userId of parentUserIds) {
      try {
        await createParentNotificationFromTemplate({
          userId,
          type: 'tokens_awarded',
          variant: 'default',
          variables: {
            studentName: student.name || 'Ученик',
            tokenAmount: transaction.amount,
          },
          fallback: {
            title: '🪙 Токените са получени',
            body: `${student.name} получи +${transaction.amount} токена`,
          },
          referenceType: 'student',
          referenceId: transaction.studentId,
        })
      } catch (error) {
        functions.logger.error(`Error notifying parent ${userId}:`, error)
      }
    }

    return null
  })

/**
 * Trigger: Teacher Note Added -> Parent Notification
 * When a new note is added to parentNotes array, notify parents
 */
export const onParentNoteAdded = functions
  .region('europe-west1')
  .firestore.document('students/{studentId}')
  .onUpdate(async (change, context) => {
    // Check if template is enabled FIRST
    if (!(await isTemplateEnabled('teacher_note_default'))) {
      return null
    }

    const before = change.before.data()
    const after = change.after.data()
    const studentId = context.params.studentId

    const beforeNotes = before.parentNotes?.length || 0
    const afterNotes = after.parentNotes?.length || 0

    if (afterNotes <= beforeNotes) {
      return null
    }

    const parentDocIds = after.parentIds || []
    if (parentDocIds.length === 0) {
      return null
    }

    // Resolve parent doc IDs to Auth user IDs
    const parentUserIds = await resolveParentUserIds(parentDocIds)
    if (parentUserIds.length === 0) {
      functions.logger.info(`No registered parents for student ${studentId}`)
      return null
    }

    const newNote = after.parentNotes[afterNotes - 1]
    const noteText = newNote.text || ''
    const notePreview = noteText.length > 50 ? noteText.substring(0, 50) + '...' : noteText

    for (const userId of parentUserIds) {
      try {
        await createParentNotificationFromTemplate({
          userId,
          type: 'teacher_note',
          variant: 'default',
          variables: {
            studentName: after.name || 'Ученик',
            teacherName: newNote.createdByName || 'Учител',
            notePreview,
          },
          fallback: {
            title: '📬 Имате нова бележка от учителя',
            body: `${newNote.createdByName}: ${notePreview}`,
          },
          referenceType: 'student',
          referenceId: studentId,
        })
      } catch (error) {
        functions.logger.error(`Error notifying parent ${userId}:`, error)
      }
    }

    return null
  })
