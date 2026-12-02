/**
 * Utility to clean expired discounts and restore original prices
 *
 * @description This function checks all students with active discounts
 * and removes expired ones, restoring the original baseFee price.
 */

import { collection, getDocs, doc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'

export interface CleanExpiredDiscountsResult {
  cleanedCount: number
  errors: string[]
}

/**
 * Clean expired discounts from all students
 *
 * @param userId - Current user ID for audit trail
 * @returns Result with count of cleaned discounts and any errors
 */
export async function cleanExpiredDiscounts(userId: string): Promise<CleanExpiredDiscountsResult> {
  const result: CleanExpiredDiscountsResult = {
    cleanedCount: 0,
    errors: [],
  }

  try {
    // Get all students
    const studentsSnapshot = await getDocs(collection(db, COLLECTIONS.STUDENTS))
    const now = new Date()

    for (const studentDoc of studentsSnapshot.docs) {
      const student = studentDoc.data()

      // Skip students without discounts
      if (!student.discountId) {
        continue
      }

      try {
        // Fetch the discount
        const discountRef = doc(db, COLLECTIONS.DISCOUNTS, student.discountId)
        const discountDoc = await getDoc(discountRef)

        if (!discountDoc.exists()) {
          // Discount not found - remove from student
          console.warn(`Student ${studentDoc.id} has invalid discountId: ${student.discountId}`)
          await removeDiscountFromStudent(studentDoc.id, student, userId)
          result.cleanedCount++
          continue
        }

        const discount = discountDoc.data()

        // Convert Firestore Timestamp to Date
        const endDate = discount.endDate?.toDate
          ? discount.endDate.toDate()
          : new Date(discount.endDate)

        // Check if discount is expired or inactive
        if (!discount.isActive || endDate < now) {
          console.log(
            `Cleaning expired discount from student ${studentDoc.id}: ${discount.value}% (expired: ${endDate.toISOString()})`
          )

          // Restore original price and remove discount
          await removeDiscountFromStudent(studentDoc.id, student, userId)

          // Deactivate the discount
          await updateDoc(discountRef, {
            isActive: false,
            updatedAt: serverTimestamp(),
          })

          result.cleanedCount++
        }
      } catch (error) {
        const errorMsg = `Failed to clean discount for student [ID redacted]: ${error instanceof Error ? error.message : 'Unknown error'}`
        console.error(errorMsg)
        result.errors.push(errorMsg)
      }
    }

    return result
  } catch (error) {
    console.error('Failed to clean expired discounts:', error)
    throw error
  }
}

/**
 * Remove discount from student and restore original price
 */
async function removeDiscountFromStudent(
  studentId: string,
  student: any,
  userId: string
): Promise<void> {
  const studentRef = doc(db, COLLECTIONS.STUDENTS, studentId)

  // Restore original price (baseFee → fee)
  const originalFee = student.baseFee || student.fee

  await updateDoc(studentRef, {
    fee: originalFee, // Restore to original price
    baseFee: null, // Clear baseFee
    discountId: null, // Remove discount link
    updatedAt: serverTimestamp(),
    updatedBy: userId,
  })

  console.log(`Restored student ${studentId} to original price`)
}
