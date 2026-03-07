/**
 * 🔒 GDPR Hard Delete (чл.17 Right to Erasure)
 *
 * Каскадно изтриване/анонимизиране на данни на ученик от всички колекции.
 * Извиква се само за ученици, които вече са soft-deleted (isDeleted === true).
 *
 * Колекции за ИЗТРИВАНЕ: gameProfile, lessons, attendance, homework (+rows +storage),
 *   grades, tokenTransactions, paymentPlans, discounts, stockTransactions
 * Колекции за АНОНИМИЗИРАНЕ: payments, paymentItems, activity_logs
 * Колекции за ОБНОВЯВАНЕ: invoices, parents, users (remove studentId from arrays)
 * Последно: students/{id} документът се изтрива
 *
 * @security Admin only. Rate limited (sensitive). Audit log преди изтриване.
 */

import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import { checkRateLimit } from './rateLimiter'

// Collection names (mirror of src/lib/collections.ts)
const COL = {
  STUDENTS: 'students',
  ATTENDANCE: 'attendance',
  HOMEWORK: 'homework',
  GRADES: 'grades',
  TOKEN_TRANSACTIONS: 'tokenTransactions',
  PAYMENT_PLANS: 'paymentPlans',
  DISCOUNTS: 'discounts',
  STOCK_TRANSACTIONS: 'stockTransactions',
  PAYMENTS: 'payments',
  PAYMENT_ITEMS: 'paymentItems',
  INVOICES: 'invoices',
  PARENTS: 'parents',
  USERS: 'users',
  ACTIVITY_LOG: 'activity_logs',
  DELETION_REQUESTS: 'deletion_requests',
} as const

interface GdprDeleteRequest {
  studentId: string
  reason?: string
  deletionRequestId?: string
}

interface GdprDeleteResult {
  success: boolean
  studentId: string
  summary: Record<string, number>
  errors: string[]
}

/**
 * Chunk array into groups of max size
 */
function chunk<T>(arr: T[], size: number): T[][] {
  const result: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size))
  }
  return result
}

/**
 * Delete all documents from a query, returns count
 */
async function deleteQueryDocs(
  db: admin.firestore.Firestore,
  queryRef: admin.firestore.Query,
  errors: string[],
  collectionName: string
): Promise<number> {
  try {
    const snapshot = await queryRef.get()
    if (snapshot.empty) return 0

    const batches = chunk(snapshot.docs, 450)
    for (const batchDocs of batches) {
      const batch = db.batch()
      batchDocs.forEach((doc) => batch.delete(doc.ref))
      await batch.commit()
    }
    return snapshot.size
  } catch (error) {
    errors.push(`${collectionName}: ${error instanceof Error ? error.message : String(error)}`)
    return 0
  }
}

/**
 * Core GDPR hard delete logic
 */
export async function executeHardDelete(
  db: admin.firestore.Firestore,
  studentId: string,
  adminUid: string,
  reason?: string
): Promise<GdprDeleteResult> {
  const summary: Record<string, number> = {}
  const errors: string[] = []

  // ── Phase 0: Audit log BEFORE deletion (no PII — only IDs) ──
  try {
    await db.collection(COL.ACTIVITY_LOG).add({
      action: 'gdpr_hard_delete_started',
      entityId: studentId,
      entityType: 'student',
      performedBy: adminUid,
      reason: reason || 'GDPR чл.17 заявка',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    })
  } catch (error) {
    errors.push(`audit_log_pre: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 1: Read student document ──
  const studentRef = db.collection(COL.STUDENTS).doc(studentId)
  const studentDoc = await studentRef.get()
  if (!studentDoc.exists) {
    return { success: false, studentId, summary, errors: ['Ученикът не съществува'] }
  }

  studentDoc.data()!

  // ── Phase 2: Delete subcollections ──

  // gameProfile subcollection
  const gameProfileQuery = studentRef.collection('gameProfile')
  summary.gameProfile = await deleteQueryDocs(db, gameProfileQuery, errors, 'gameProfile')

  // lessons subcollection
  const lessonsQuery = studentRef.collection('lessons')
  summary.lessons = await deleteQueryDocs(db, lessonsQuery, errors, 'lessons')

  // ── Phase 3: Delete related top-level collections ──

  // attendance
  summary.attendance = await deleteQueryDocs(
    db,
    db.collection(COL.ATTENDANCE).where('studentId', '==', studentId),
    errors,
    'attendance'
  )

  // homework (+ rows subcollection + storage attachments)
  try {
    const homeworkSnap = await db.collection(COL.HOMEWORK).where('studentId', '==', studentId).get()

    let homeworkCount = 0
    let storageCount = 0
    const bucket = admin.storage().bucket()

    for (const hwDoc of homeworkSnap.docs) {
      // Delete rows subcollection
      const rowsSnap = await hwDoc.ref.collection('rows').get()
      if (!rowsSnap.empty) {
        const rowBatches = chunk(rowsSnap.docs, 450)
        for (const batchDocs of rowBatches) {
          const batch = db.batch()
          batchDocs.forEach((doc) => batch.delete(doc.ref))
          await batch.commit()
        }
      }

      // Delete storage attachments
      const hwData = hwDoc.data()
      if (hwData.attachments && Array.isArray(hwData.attachments)) {
        for (const url of hwData.attachments) {
          try {
            // Extract storage path from URL
            const match = String(url).match(/o\/(.+?)\?/)
            if (match) {
              const filePath = decodeURIComponent(match[1])
              await bucket.file(filePath).delete()
              storageCount++
            }
          } catch {
            // File may already be deleted, skip
          }
        }
      }

      // Delete the homework document itself
      await hwDoc.ref.delete()
      homeworkCount++
    }
    summary.homework = homeworkCount
    summary.storageFiles = storageCount
  } catch (error) {
    errors.push(`homework: ${error instanceof Error ? error.message : String(error)}`)
  }

  // grades
  summary.grades = await deleteQueryDocs(
    db,
    db.collection(COL.GRADES).where('studentId', '==', studentId),
    errors,
    'grades'
  )

  // tokenTransactions
  summary.tokenTransactions = await deleteQueryDocs(
    db,
    db.collection(COL.TOKEN_TRANSACTIONS).where('studentId', '==', studentId),
    errors,
    'tokenTransactions'
  )

  // paymentPlans
  summary.paymentPlans = await deleteQueryDocs(
    db,
    db.collection(COL.PAYMENT_PLANS).where('studentId', '==', studentId),
    errors,
    'paymentPlans'
  )

  // discounts
  summary.discounts = await deleteQueryDocs(
    db,
    db.collection(COL.DISCOUNTS).where('studentId', '==', studentId),
    errors,
    'discounts'
  )

  // stockTransactions
  summary.stockTransactions = await deleteQueryDocs(
    db,
    db.collection(COL.STOCK_TRANSACTIONS).where('relatedStudentId', '==', studentId),
    errors,
    'stockTransactions'
  )

  // ── Phase 4: Anonymize payments ──
  try {
    const paymentsSnap = await db.collection(COL.PAYMENTS).where('studentId', '==', studentId).get()

    if (!paymentsSnap.empty) {
      const paymentIds: string[] = []
      const paymentBatches = chunk(paymentsSnap.docs, 450)

      for (const batchDocs of paymentBatches) {
        const batch = db.batch()
        batchDocs.forEach((doc) => {
          paymentIds.push(doc.id)
          batch.update(doc.ref, {
            studentName: '[ИЗТРИТ]',
            studentId: `deleted_${studentId}`,
          })
        })
        await batch.commit()
      }
      summary.paymentsAnonymized = paymentsSnap.size

      // Anonymize related paymentItems (chunk by 10 for 'in' query)
      let paymentItemsCount = 0
      const idChunks = chunk(paymentIds, 10)
      for (const idChunk of idChunks) {
        const itemsSnap = await db
          .collection(COL.PAYMENT_ITEMS)
          .where('paymentId', 'in', idChunk)
          .get()

        if (!itemsSnap.empty) {
          const itemBatches = chunk(itemsSnap.docs, 450)
          for (const batchDocs of itemBatches) {
            const batch = db.batch()
            batchDocs.forEach((doc) => {
              batch.update(doc.ref, { studentName: '[ИЗТРИТ]' })
            })
            await batch.commit()
          }
          paymentItemsCount += itemsSnap.size
        }
      }
      summary.paymentItemsAnonymized = paymentItemsCount
    }
  } catch (error) {
    errors.push(`payments: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 5: Update invoices (remove studentId from arrays) ──
  try {
    const invoicesSnap = await db
      .collection(COL.INVOICES)
      .where('studentIds', 'array-contains', studentId)
      .get()

    if (!invoicesSnap.empty) {
      const batch = db.batch()
      invoicesSnap.docs.forEach((doc) => {
        batch.update(doc.ref, {
          studentIds: admin.firestore.FieldValue.arrayRemove(studentId),
        })
      })
      await batch.commit()
      summary.invoicesUpdated = invoicesSnap.size
    }
  } catch (error) {
    errors.push(`invoices: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 6: Update parents (remove studentId from arrays) ──
  try {
    const parentsSnap = await db
      .collection(COL.PARENTS)
      .where('studentIds', 'array-contains', studentId)
      .get()

    if (!parentsSnap.empty) {
      const batch = db.batch()
      parentsSnap.docs.forEach((doc) => {
        batch.update(doc.ref, {
          studentIds: admin.firestore.FieldValue.arrayRemove(studentId),
        })
      })
      await batch.commit()
      summary.parentsUpdated = parentsSnap.size
    }
  } catch (error) {
    errors.push(`parents: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 7: Update users + custom claims (remove studentId) ──
  try {
    const usersSnap = await db
      .collection(COL.USERS)
      .where('studentIds', 'array-contains', studentId)
      .get()

    if (!usersSnap.empty) {
      const batch = db.batch()

      for (const userDoc of usersSnap.docs) {
        batch.update(userDoc.ref, {
          studentIds: admin.firestore.FieldValue.arrayRemove(studentId),
        })

        // Update custom claims
        try {
          const userData = userDoc.data()
          const currentStudentIds: string[] = userData.studentIds || []
          const newStudentIds = currentStudentIds.filter((id: string) => id !== studentId)

          const claims: Record<string, unknown> = {
            role: userData.role || 'parent',
          }
          if (userData.assignedGroups?.length) {
            claims.groups = userData.assignedGroups
          }
          if (newStudentIds.length > 0) {
            claims.studentIds = newStudentIds
          }

          await admin.auth().setCustomUserClaims(userDoc.id, claims)
        } catch (claimsError) {
          errors.push(
            `claims_${userDoc.id}: ${claimsError instanceof Error ? claimsError.message : String(claimsError)}`
          )
        }
      }

      await batch.commit()
      summary.usersUpdated = usersSnap.size
    }
  } catch (error) {
    errors.push(`users: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 8: Anonymize activity logs ──
  try {
    const logsSnap = await db.collection(COL.ACTIVITY_LOG).where('entityId', '==', studentId).get()

    if (!logsSnap.empty) {
      const logBatches = chunk(logsSnap.docs, 450)
      for (const batchDocs of logBatches) {
        const batch = db.batch()
        batchDocs.forEach((doc) => {
          batch.update(doc.ref, {
            description: '[GDPR изтрит запис]',
            entityId: `deleted_${studentId}`,
          })
        })
        await batch.commit()
      }
      summary.activityLogsAnonymized = logsSnap.size
    }
  } catch (error) {
    errors.push(`activity_logs: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 9: Delete student document (LAST) ──
  try {
    await studentRef.delete()
    summary.studentDeleted = 1
  } catch (error) {
    errors.push(`student_delete: ${error instanceof Error ? error.message : String(error)}`)
  }

  // ── Phase 10: Final audit log ──
  try {
    await db.collection(COL.ACTIVITY_LOG).add({
      action: 'gdpr_hard_delete_completed',
      entityId: `deleted_${studentId}`,
      entityType: 'student',
      performedBy: adminUid,
      summary,
      errors: errors.length > 0 ? errors : null,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    })
  } catch {
    // Best effort
  }

  return {
    success: errors.length === 0,
    studentId,
    summary,
    errors,
  }
}

/**
 * Callable Cloud Function: GDPR Hard Delete Student
 *
 * @param data.studentId - ID на ученика за изтриване
 * @param data.reason - Причина (по избор)
 * @param data.deletionRequestId - ID на заявка за изтриване (ако идва от parent request)
 */
export const gdprHardDeleteStudent = functions
  .region('europe-west1')
  .https.onCall(async (data: GdprDeleteRequest, context) => {
    // Auth check
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Трябва да сте автентикиран')
    }

    // Rate limit
    await checkRateLimit(context, 'gdprHardDeleteStudent', 'sensitive')

    // Admin check
    const callerToken = context.auth.token
    if (callerToken?.role !== 'admin') {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Само администратори могат да изтриват данни по GDPR'
      )
    }

    // Validate input
    if (!data?.studentId || typeof data.studentId !== 'string') {
      throw new functions.https.HttpsError('invalid-argument', 'studentId е задължителен')
    }

    const db = admin.firestore()

    // Verify student exists and is soft-deleted
    const studentDoc = await db.collection(COL.STUDENTS).doc(data.studentId).get()
    if (!studentDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'Ученикът не съществува')
    }

    const studentData = studentDoc.data()!
    if (!studentData.isDeleted) {
      throw new functions.https.HttpsError(
        'failed-precondition',
        'Ученикът трябва първо да бъде soft-deleted (преместен в архива)'
      )
    }

    // Execute hard delete
    const result = await executeHardDelete(db, data.studentId, context.auth.uid, data.reason)

    // Update deletion request if provided
    if (data.deletionRequestId) {
      try {
        await db.collection(COL.DELETION_REQUESTS).doc(data.deletionRequestId).update({
          status: 'completed',
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
          processedBy: context.auth.uid,
        })
      } catch {
        // Best effort
      }
    }

    functions.logger.info(
      `GDPR hard delete ${result.success ? 'completed' : 'completed with errors'} for student ${data.studentId} by ${context.auth.uid}`,
      { summary: result.summary, errors: result.errors }
    )

    return result
  })
