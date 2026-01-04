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

  const existing = await admin.firestore()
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
export const onStudentHomeworkUpdate = functions.firestore
  .document('students/{studentId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data()
    const after = change.after.data()
    const studentId = context.params.studentId

    const beforeMarked = before.activeHomework?.markedRows || 0
    const afterMarked = after.activeHomework?.markedRows || 0

    // Only trigger if rows increased (teacher verified)
    if (afterMarked <= beforeMarked) {
      return null
    }

    const parentIds = after.parentIds || []
    if (parentIds.length === 0) {
      functions.logger.info(`No parents for student ${studentId}`)
      return null
    }

    const rowsVerified = afterMarked - beforeMarked

    for (const parentId of parentIds) {
      try {
        if (await wasNotificationSentRecently(parentId, 'homework_verified', studentId, 1)) {
          functions.logger.info(`Skipping duplicate homework_verified for ${parentId}`)
          continue
        }

        await createParentNotificationFromTemplate({
          userId: parentId,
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
        functions.logger.error(`Error notifying parent ${parentId}:`, error)
      }
    }

    return null
  })

/**
 * Trigger: Token Transaction -> Parent Notification
 * When tokens are awarded (positive amount), notify parents
 */
export const onTokenTransaction = functions.firestore
  .document('tokenTransactions/{transactionId}')
  .onCreate(async (snap, context) => {
    const transaction = snap.data()

    if (transaction.amount <= 0) {
      return null
    }

    const studentDoc = await admin.firestore()
      .collection('students')
      .doc(transaction.studentId)
      .get()

    if (!studentDoc.exists) {
      functions.logger.error(`Student ${transaction.studentId} not found`)
      return null
    }

    const student = studentDoc.data()!
    const parentIds = student.parentIds || []

    if (parentIds.length === 0) {
      functions.logger.info(`No parents for student ${transaction.studentId}`)
      return null
    }

    for (const parentId of parentIds) {
      try {
        await createParentNotificationFromTemplate({
          userId: parentId,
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
        functions.logger.error(`Error notifying parent ${parentId}:`, error)
      }
    }

    return null
  })

/**
 * Trigger: Teacher Note Added -> Parent Notification
 * When a new note is added to parentNotes array, notify parents
 */
export const onParentNoteAdded = functions.firestore
  .document('students/{studentId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data()
    const after = change.after.data()
    const studentId = context.params.studentId

    const beforeNotes = before.parentNotes?.length || 0
    const afterNotes = after.parentNotes?.length || 0

    if (afterNotes <= beforeNotes) {
      return null
    }

    const parentIds = after.parentIds || []
    if (parentIds.length === 0) {
      return null
    }

    const newNote = after.parentNotes[afterNotes - 1]
    const noteText = newNote.text || ''
    const notePreview = noteText.length > 50
      ? noteText.substring(0, 50) + '...'
      : noteText

    for (const parentId of parentIds) {
      try {
        await createParentNotificationFromTemplate({
          userId: parentId,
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
        functions.logger.error(`Error notifying parent ${parentId}:`, error)
      }
    }

    return null
  })
