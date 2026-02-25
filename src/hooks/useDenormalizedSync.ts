import { collection, query, where, getDocs, doc, writeBatch, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import toast from 'react-hot-toast'
import { SUCCESS_MESSAGES, ERROR_MESSAGES } from '@/constants/messages'
import { Parent } from '@/types'

const FIRESTORE_BATCH_LIMIT = 499 // Firestore max 500 operations per batch, leave 1 margin

/**
 * 🎯 SSOT (Single Source of Truth) - Denormalized Data Sync
 *
 * Maintains data integrity for denormalized fields.
 * When primary data changes (e?.g., Student?.name), automatically updates all copies (e?.g., Payment?.studentName).
 *
 * Denormalized fields in the system:
 * - Payment?.studentName (copy of Student?.name)
 * - Discount?.studentName (copy of Student?.name)
 * - StockTransaction?.inventoryItemName (copy of InventoryItem?.name)
 *
 * Without this sync mechanism, historical data would become incorrect and inconsistent.
 */

/**
 * Updates all payments when a student's name changes
 *
 * @param studentId - ID of the student whose name changed
 * @param newStudentName - New name of the student
 *
 * @example
 * // After updating student name from "Иван Петров" to "Иван Георгиев"
 * await syncStudentNameInPayments(studentId, "Иван Георгиев")
 * // All payments for this student now show "Иван Георгиев"
 */
export async function syncStudentNameInPayments(
  studentId: string,
  newStudentName: string
): Promise<number> {
  try {
    // Find all payments for this student
    const paymentsQuery = query(
      collection(db, COLLECTIONS?.PAYMENTS),
      where('studentId', '==', studentId)
    )

    const paymentsSnapshot = await getDocs(paymentsQuery)

    if (paymentsSnapshot?.empty) {
      console.log(`No payments found for student ${studentId}`)
      return 0
    }

    // Use batches for efficient updates (max 500 per batch)
    let batch = writeBatch(db)
    let updateCount = 0
    let batchCount = 0

    for (const paymentDoc of paymentsSnapshot.docs) {
      const paymentRef = doc(db, COLLECTIONS?.PAYMENTS, paymentDoc?.id)
      batch.update(paymentRef, { studentName: newStudentName })
      updateCount++
      batchCount++

      if (batchCount >= FIRESTORE_BATCH_LIMIT) {
        await batch.commit()
        batch = writeBatch(db)
        batchCount = 0
      }
    }

    if (batchCount > 0) {
      await batch.commit()
    }

    console.log(`✅ Updated studentName in ${updateCount} payments`)
    return updateCount
  } catch (error) {
    console.error('Error syncing student name in payments:', error)
    throw error
  }
}

/**
 * Updates all discounts when a student's name changes
 */
export async function syncStudentNameInDiscounts(
  studentId: string,
  newStudentName: string
): Promise<number> {
  try {
    const discountsQuery = query(
      collection(db, COLLECTIONS?.DISCOUNTS),
      where('studentId', '==', studentId)
    )

    const discountsSnapshot = await getDocs(discountsQuery)

    if (discountsSnapshot?.empty) {
      console.log(`No discounts found for student ${studentId}`)
      return 0
    }

    let batch = writeBatch(db)
    let updateCount = 0
    let batchCount = 0

    for (const discountDoc of discountsSnapshot.docs) {
      const discountRef = doc(db, COLLECTIONS?.DISCOUNTS, discountDoc?.id)
      batch.update(discountRef, { studentName: newStudentName })
      updateCount++
      batchCount++

      if (batchCount >= FIRESTORE_BATCH_LIMIT) {
        await batch.commit()
        batch = writeBatch(db)
        batchCount = 0
      }
    }

    if (batchCount > 0) {
      await batch.commit()
    }

    console.log(`✅ Updated studentName in ${updateCount} discounts`)
    return updateCount
  } catch (error) {
    console.error('Error syncing student name in discounts:', error)
    throw error
  }
}

/**
 * Updates all stock transactions when an inventory item's name changes
 */
export async function syncInventoryNameInTransactions(
  inventoryItemId: string,
  newItemName: string
): Promise<number> {
  try {
    const transactionsQuery = query(
      collection(db, COLLECTIONS?.STOCK_TRANSACTIONS),
      where('inventoryItemId', '==', inventoryItemId)
    )

    const transactionsSnapshot = await getDocs(transactionsQuery)

    if (transactionsSnapshot?.empty) {
      console.log(`No transactions found for inventory item ${inventoryItemId}`)
      return 0
    }

    let batch = writeBatch(db)
    let updateCount = 0
    let batchCount = 0

    for (const transactionDoc of transactionsSnapshot.docs) {
      const transactionRef = doc(db, COLLECTIONS?.STOCK_TRANSACTIONS, transactionDoc?.id)
      batch.update(transactionRef, { inventoryItemName: newItemName })
      updateCount++
      batchCount++

      if (batchCount >= FIRESTORE_BATCH_LIMIT) {
        await batch.commit()
        batch = writeBatch(db)
        batchCount = 0
      }
    }

    if (batchCount > 0) {
      await batch.commit()
    }

    console.log(`✅ Updated inventoryItemName in ${updateCount} stock transactions`)
    return updateCount
  } catch (error) {
    console.error('Error syncing inventory name in transactions:', error)
    throw error
  }
}

/**
 * 🎯 MASTER SYNC FUNCTION
 *
 * Syncs all denormalized data for a student
 * Call this after updating a student's name
 *
 * @example
 * // In useUpdateStudent hook, after successful update:
 * if (data?.name) {
 *   await syncAllStudentData(id, data?.name)
 * }
 */
export async function syncAllStudentData(studentId: string, newStudentName: string): Promise<void> {
  try {
    const [paymentsUpdated, discountsUpdated] = await Promise?.all([
      syncStudentNameInPayments(studentId, newStudentName),
      syncStudentNameInDiscounts(studentId, newStudentName),
    ])

    const totalUpdated = paymentsUpdated + discountsUpdated

    if (totalUpdated > 0) {
      toast?.success(SUCCESS_MESSAGES?.DATA_SYNCED(totalUpdated), { duration: 3000 })
    }

    console.log(`✅ Student data sync complete: ${totalUpdated} records updated`)
  } catch (error) {
    console.error('Error syncing student data:', error)
    toast?.error(ERROR_MESSAGES?.SYNC_DATA_ERROR)
    throw error
  }
}

/**
 * 🎯 MASTER SYNC FUNCTION
 *
 * Syncs all denormalized data for an inventory item
 * Call this after updating an inventory item's name
 *
 * @example
 * // In useUpdateInventoryItem hook, after successful update:
 * if (data?.name) {
 *   await syncAllInventoryData(id, data?.name)
 * }
 */
export async function syncAllInventoryData(
  inventoryItemId: string,
  newItemName: string
): Promise<void> {
  try {
    const transactionsUpdated = await syncInventoryNameInTransactions(inventoryItemId, newItemName)

    if (transactionsUpdated > 0) {
      toast?.success(SUCCESS_MESSAGES?.INVENTORY_SYNCED(transactionsUpdated), { duration: 3000 })
    }

    console.log(`✅ Inventory data sync complete: ${transactionsUpdated} records updated`)
  } catch (error) {
    console.error('Error syncing inventory data:', error)
    toast?.error(ERROR_MESSAGES?.SYNC_DATA_ERROR)
    throw error
  }
}

/**
 * 🆕 PRIТЕТ 2.2: Student ↔ Parent M:N Relationship Auto-Sync
 *
 * Maintains bidirectional sync between Student.parentIds[] and Parent.studentIds[]
 *
 * When a student's parentIds changes:
 * - Add studentId to new parents' studentIds[]
 * - Remove studentId from removed parents' studentIds[]
 *
 * @param studentId - ID of the student
 * @param oldParentIds - Previous parent IDs
 * @param newParentIds - New parent IDs
 *
 * @example
 * // When updating student's parents from ["parent1"] to ["parent1", "parent2"]
 * await syncStudentParentRelationship(studentId, ["parent1"], ["parent1", "parent2"])
 * // parent2.studentIds now includes studentId
 */
export async function syncStudentParentRelationship(
  studentId: string,
  oldParentIds: string[],
  newParentIds: string[]
): Promise<void> {
  try {
    const oldSet = new Set(oldParentIds || [])
    const newSet = new Set(newParentIds || [])

    // Find added parents (in new but not in old)
    const addedParents = newParentIds.filter((id) => !oldSet.has(id))

    // Find removed parents (in old but not in new)
    const removedParents = oldParentIds.filter((id) => !newSet.has(id))

    if (addedParents.length === 0 && removedParents.length === 0) {
      console.log('No parent relationship changes detected')
      return
    }

    const batch = writeBatch(db)

    // Add studentId to new parents
    for (const parentId of addedParents) {
      const parentRef = doc(db, COLLECTIONS.PARENTS, parentId)
      const parentDoc = await getDoc(parentRef)

      if (parentDoc.exists()) {
        const parentData = parentDoc.data() as Parent
        const currentStudentIds = parentData.studentIds || []

        // Add studentId if not already present
        if (!currentStudentIds.includes(studentId)) {
          batch.update(parentRef, {
            studentIds: [...currentStudentIds, studentId],
          })
        }
      }
    }

    // Remove studentId from removed parents
    for (const parentId of removedParents) {
      const parentRef = doc(db, COLLECTIONS.PARENTS, parentId)
      const parentDoc = await getDoc(parentRef)

      if (parentDoc.exists()) {
        const parentData = parentDoc.data() as Parent
        const currentStudentIds = parentData.studentIds || []

        // Remove studentId
        batch.update(parentRef, {
          studentIds: currentStudentIds.filter((id) => id !== studentId),
        })
      }
    }

    await batch.commit()

    console.log(
      `✅ Parent sync complete: Added to ${addedParents.length} parents, removed from ${removedParents.length} parents`
    )
  } catch (error) {
    console.error('Error syncing student-parent relationship:', error)
    toast.error('Грешка при синхронизация на родители')
    throw error
  }
}
