/**
 * Group Student Count Synchronization Utility
 * Automatically updates group.currentStudents when students are added/removed/moved
 */

import {
  updateDoc,
  increment,
  writeBatch,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'

/**
 * Update group student count when adding a student
 * @param groupId - Group ID (can be group name like "Група 1")
 */
export async function incrementGroupCount(groupId: string) {
  if (!groupId) {
    return
  }

  try {
    // Find group document by name
    const groupsRef = collection(db, COLLECTIONS.GROUPS)
    const q = query(groupsRef, where('name', '==', groupId))
    const snapshot = await getDocs(q)

    if (!snapshot.empty) {
      const groupDoc = snapshot.docs[0]
      await updateDoc(groupDoc.ref, {
        currentStudents: increment(1),
      })
      console.log(`✅ Incremented group "${groupId}" count`)
    }
  } catch (error) {
    console.error(`Error incrementing group count for "${groupId}":`, error)
  }
}

/**
 * Update group student count when removing a student
 * @param groupId - Group ID (can be group name like "Група 1")
 */
export async function decrementGroupCount(groupId: string) {
  if (!groupId) {
    return
  }

  try {
    // Find group document by name
    const groupsRef = collection(db, COLLECTIONS.GROUPS)
    const q = query(groupsRef, where('name', '==', groupId))
    const snapshot = await getDocs(q)

    if (!snapshot.empty) {
      const groupDoc = snapshot.docs[0]
      const currentData = groupDoc.data()
      const newCount = Math.max(0, (currentData.currentStudents || 0) - 1)

      await updateDoc(groupDoc.ref, {
        currentStudents: newCount,
      })
      console.log(`✅ Decremented group "${groupId}" count`)
    }
  } catch (error) {
    console.error(`Error decrementing group count for "${groupId}":`, error)
  }
}

/**
 * Update group counts when a student moves from one group to another
 * @param oldGroupId - Previous group ID
 * @param newGroupId - New group ID
 */
export async function updateGroupCountsOnMove(
  oldGroupId: string | undefined,
  newGroupId: string | undefined
) {
  if (oldGroupId === newGroupId) {
    return
  } // No change

  const batch = writeBatch(db)

  try {
    // Decrement old group
    if (oldGroupId) {
      const groupsRef = collection(db, COLLECTIONS.GROUPS)
      const oldGroupQuery = query(groupsRef, where('name', '==', oldGroupId))
      const oldSnapshot = await getDocs(oldGroupQuery)

      if (!oldSnapshot.empty) {
        const oldGroupDoc = oldSnapshot.docs[0]
        const oldData = oldGroupDoc.data()
        const newCount = Math.max(0, (oldData.currentStudents || 0) - 1)
        batch.update(oldGroupDoc.ref, { currentStudents: newCount })
      }
    }

    // Increment new group
    if (newGroupId) {
      const groupsRef = collection(db, COLLECTIONS.GROUPS)
      const newGroupQuery = query(groupsRef, where('name', '==', newGroupId))
      const newSnapshot = await getDocs(newGroupQuery)

      if (!newSnapshot.empty) {
        const newGroupDoc = newSnapshot.docs[0]
        batch.update(newGroupDoc.ref, { currentStudents: increment(1) })
      }
    }

    await batch.commit()
    console.log(`✅ Updated group counts: "${oldGroupId}" → "${newGroupId}"`)
  } catch (error) {
    console.error('Error updating group counts:', error)
  }
}

/**
 * Update group count when a student's status changes
 * Only counts active students in the group
 * @param groupId - Group ID (can be group name like "Група 1")
 * @param oldStatus - Previous status ('active' | 'inactive')
 * @param newStatus - New status ('active' | 'inactive')
 */
export async function updateGroupCountOnStatusChange(
  groupId: string | undefined,
  oldStatus: 'active' | 'inactive',
  newStatus: 'active' | 'inactive'
) {
  if (!groupId || oldStatus === newStatus) {
    return
  } // No change

  try {
    // Find group document by name
    const groupsRef = collection(db, COLLECTIONS.GROUPS)
    const q = query(groupsRef, where('name', '==', groupId))
    const snapshot = await getDocs(q)

    if (!snapshot.empty) {
      const groupDoc = snapshot.docs[0]
      const currentData = groupDoc.data()
      let newCount = currentData.currentStudents || 0

      // If student became inactive, decrement
      if (oldStatus === 'active' && newStatus === 'inactive') {
        newCount = Math.max(0, newCount - 1)
      }
      // If student became active, increment
      else if (oldStatus === 'inactive' && newStatus === 'active') {
        newCount = newCount + 1
      }

      await updateDoc(groupDoc.ref, {
        currentStudents: newCount,
      })
      console.log(
        `✅ Updated group "${groupId}" count on status change: ${oldStatus} → ${newStatus}`
      )
    }
  } catch (error) {
    console.error(`Error updating group count on status change for "${groupId}":`, error)
  }
}

/**
 * Update group counts when student is updated with complex changes
 * Handles simultaneous group + status changes efficiently
 * @param oldGroupId - Previous group ID
 * @param newGroupId - New group ID
 * @param oldStatus - Previous status
 * @param newStatus - New status
 */
export async function updateGroupCountsOnStudentUpdate(
  oldGroupId: string | undefined,
  newGroupId: string | undefined,
  oldStatus: 'active' | 'inactive',
  newStatus: 'active' | 'inactive'
) {
  // No changes at all
  if (oldGroupId === newGroupId && oldStatus === newStatus) {
    return
  }

  const batch = writeBatch(db)

  try {
    // Case 1: Only status changed (same group)
    if (oldGroupId === newGroupId && oldStatus !== newStatus && oldGroupId) {
      const groupsRef = collection(db, COLLECTIONS.GROUPS)
      const groupQuery = query(groupsRef, where('name', '==', oldGroupId))
      const snapshot = await getDocs(groupQuery)

      if (!snapshot.empty) {
        const groupDoc = snapshot.docs[0]
        const currentData = groupDoc.data()
        let newCount = currentData.currentStudents || 0

        if (oldStatus === 'active' && newStatus === 'inactive') {
          newCount = Math.max(0, newCount - 1)
        } else if (oldStatus === 'inactive' && newStatus === 'active') {
          newCount = newCount + 1
        }

        batch.update(groupDoc.ref, { currentStudents: newCount })
      }
    }
    // Case 2: Only group changed (same status)
    else if (oldGroupId !== newGroupId && oldStatus === newStatus) {
      // If status is active, decrement old and increment new
      if (newStatus === 'active') {
        // Decrement old group
        if (oldGroupId) {
          const groupsRef = collection(db, COLLECTIONS.GROUPS)
          const oldGroupQuery = query(groupsRef, where('name', '==', oldGroupId))
          const oldSnapshot = await getDocs(oldGroupQuery)

          if (!oldSnapshot.empty) {
            const oldGroupDoc = oldSnapshot.docs[0]
            const oldData = oldGroupDoc.data()
            const newCount = Math.max(0, (oldData.currentStudents || 0) - 1)
            batch.update(oldGroupDoc.ref, { currentStudents: newCount })
          }
        }

        // Increment new group
        if (newGroupId) {
          const groupsRef = collection(db, COLLECTIONS.GROUPS)
          const newGroupQuery = query(groupsRef, where('name', '==', newGroupId))
          const newSnapshot = await getDocs(newGroupQuery)

          if (!newSnapshot.empty) {
            const newGroupDoc = newSnapshot.docs[0]
            batch.update(newGroupDoc.ref, { currentStudents: increment(1) })
          }
        }
      }
      // If status is inactive, no count changes needed (inactive students don't count)
    }
    // Case 3: Both group AND status changed
    else if (oldGroupId !== newGroupId && oldStatus !== newStatus) {
      // Decrement old group ONLY if student was active before
      if (oldGroupId && oldStatus === 'active') {
        const groupsRef = collection(db, COLLECTIONS.GROUPS)
        const oldGroupQuery = query(groupsRef, where('name', '==', oldGroupId))
        const oldSnapshot = await getDocs(oldGroupQuery)

        if (!oldSnapshot.empty) {
          const oldGroupDoc = oldSnapshot.docs[0]
          const oldData = oldGroupDoc.data()
          const newCount = Math.max(0, (oldData.currentStudents || 0) - 1)
          batch.update(oldGroupDoc.ref, { currentStudents: newCount })
        }
      }

      // Increment new group ONLY if student is active now
      if (newGroupId && newStatus === 'active') {
        const groupsRef = collection(db, COLLECTIONS.GROUPS)
        const newGroupQuery = query(groupsRef, where('name', '==', newGroupId))
        const newSnapshot = await getDocs(newGroupQuery)

        if (!newSnapshot.empty) {
          const newGroupDoc = newSnapshot.docs[0]
          batch.update(newGroupDoc.ref, { currentStudents: increment(1) })
        }
      }
    }

    await batch.commit()
    console.log(
      `✅ Updated group counts: [${oldGroupId}:${oldStatus}] → [${newGroupId}:${newStatus}]`
    )
  } catch (error) {
    console.error('Error updating group counts on student update:', error)
  }
}

/**
 * Recalculate all group student counts from scratch
 * Useful for fixing data inconsistencies
 * NOTE: Only counts ACTIVE students
 */
export async function recalculateAllGroupCounts() {
  try {
    // Get all students
    const studentsRef = collection(db, COLLECTIONS.STUDENTS)
    const studentsSnapshot = await getDocs(studentsRef)

    // Count ACTIVE students per group
    const groupCounts: Record<string, number> = {}
    studentsSnapshot.forEach((doc) => {
      const student = doc.data()
      const group = student.group || student.groups?.[0]
      const status = student.status

      // Only count active students
      if (group && status === 'active') {
        groupCounts[group] = (groupCounts[group] || 0) + 1
      }
    })

    // Update all groups
    const groupsRef = collection(db, COLLECTIONS.GROUPS)
    const groupsSnapshot = await getDocs(groupsRef)

    const batch = writeBatch(db)
    groupsSnapshot.forEach((groupDoc) => {
      const groupName = groupDoc.data().name
      const count = groupCounts[groupName] || 0
      batch.update(groupDoc.ref, { currentStudents: count })
    })

    await batch.commit()
    console.log('✅ Recalculated all group counts (active students only):', groupCounts)
    return groupCounts
  } catch (error) {
    console.error('Error recalculating group counts:', error)
    throw error
  }
}
