import { useMutation, useQueryClient } from '@tanstack/react-query'
import { doc, getDoc, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Student, StudentFormValues } from '@/types'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'
import { COLLECTIONS } from '@/lib/collections'
import { syncAllStudentData, syncStudentParentRelationship } from './useDenormalizedSync'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import { validateDocumentGroupAccess, validateDocumentOwnership } from '@/utils/security'
import { toTimestamp } from '@/utils/date'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { generateStudentCode } from '@/utils/studentCode'
import { logStudentActivity } from '@/utils/auditLogger'
import {
  incrementGroupCount,
  decrementGroupCount,
  updateGroupCountsOnStudentUpdate,
} from '@/utils/groupSync'
import { studentsCollection, getGroupVideoProfileId, getStudentGroups } from './studentHelpers'

/**
 * Hook to add a new student
 *
 * @description Creates a new student record with automatic timestamp and ownership tracking.
 * Shows success/error toasts and invalidates the students query cache.
 *
 * @security Populates createdBy field with current user?.uid for ownership tracking
 */
export function useAddStudent() {
  const queryClient = useQueryClient()
  const { user, userData } = useAuth()

  return useMutation({
    mutationFn: async (studentData: StudentFormValues) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES?.NOT_LOGGED_IN)
      }

      // 🆕 Auto-generate studentCode if not provided
      const studentCode = studentData?.studentCode || generateStudentCode()

      // 🔧 FIX: Destructure to exclude baseFee/discountId if they're empty
      const { baseFee, discountId, ...cleanStudentData } = studentData

      // Convert dueDate to Timestamp if it's a Date
      // Convert dateOfBirth to Timestamp if it's a Date
      const data: Record<string, unknown> = {
        ...cleanStudentData,
        studentCode, // Add generated or provided studentCode
        group: studentData?.group?.trim() || null, // 🔧 FIX: Empty string → null
        groups: studentData?.group?.trim() ? [studentData.group.trim()] : [], // Sync groups[] on create
        notes: studentData?.notes?.trim() || null, // 🔧 FIX: Empty string → null
        dueDate: toTimestamp(studentData?.dueDate),
        dateOfBirth: studentData?.dateOfBirth ? toTimestamp(studentData?.dateOfBirth) : null,
        createdBy: user?.uid, // 🔒 SECURITY: Track who created this student
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      // ✅ Only add baseFee and discountId if they have valid values
      if (baseFee && baseFee > 0) {
        data.baseFee = baseFee
      }
      if (discountId && discountId !== '') {
        data.discountId = discountId
      }

      // 🎬 AUTO-ASSIGN: If student has no videoProfileId but has a group, inherit from group
      if (!studentData.videoProfileId && studentData?.group?.trim()) {
        const groupVideoProfileId = await getGroupVideoProfileId(studentData.group.trim())
        if (groupVideoProfileId) {
          data.videoProfileId = groupVideoProfileId
          console.log('🎬 Auto-assigned video profile from group:', groupVideoProfileId)
        }
      }

      const docRef = await addDoc(studentsCollection, data)

      // 🔍 AUDIT LOG: Log student creation
      await logStudentActivity(
        'create',
        docRef.id,
        studentData.name,
        user.uid,
        userData.name || userData.email,
        {
          studentCode,
          group: studentData.group,
          studyType: studentData.studyType,
        }
      )

      // 🆕 ПРИОРИТЕТ 2.2: Auto-sync Student ↔ Parent relationship for new students
      if (studentData.parentIds && studentData.parentIds.length > 0) {
        await syncStudentParentRelationship(docRef.id, [], studentData.parentIds)
      }

      return { id: docRef?.id, group: data.group as string | null, status: studentData.status }
    },
    onSuccess: (result) => {
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.discounts }) // 🆕 TASK 3: Invalidate discounts cache
      toast?.success(SUCCESS_MESSAGES?.STUDENT_ADDED)

      // 🔄 AUTO-SYNC: Increment group student count (only if student is active)
      if (result?.group && result?.status === 'active') {
        incrementGroupCount(result.group).catch(() => {
          // Silently handle group count sync failure
        })
      }
    },
    onError: (error: Error) => {
      console.error('Error adding student:', error)
      toast?.error(ERROR_MESSAGES?.ADD_STUDENT_ERROR + ': ' + error?.message)
    },
  })
}

/**
 * Hook to update a student
 *
 * @description Updates an existing student record with security validation and denormalized data sync.
 *
 * @security
 * - **Admins**: Can update any student
 * - **Teachers**: Can only update students in their assigned groups
 * - **Parents**: Cannot update students
 *
 * @sideEffects
 * - Syncs denormalized studentName across related collections if name changed
 * - Invalidates students and individual student query caches
 */
export function useUpdateStudent() {
  const queryClient = useQueryClient()
  const { user, userData } = useAuth()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<StudentFormValues> }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES?.NOT_LOGGED_IN)
      }

      // 🔒 SECURITY: Validate group access using centralized utility
      await validateDocumentGroupAccess(
        COLLECTIONS?.STUDENTS,
        id,
        userData,
        ERROR_MESSAGES?.STUDENT_NOT_FOUND
      )

      // 🔧 FIX: Destructure to exclude baseFee/discountId if they're empty
      const { baseFee, discountId, ...cleanData } = data

      // Convert dueDate to Timestamp if it's a Date
      const updateData: Record<string, unknown> = {
        ...cleanData,
        updatedAt: serverTimestamp(),
      }

      // ✅ Only add baseFee and discountId if they have valid values
      if (baseFee && baseFee > 0) {
        updateData.baseFee = baseFee
      }
      if (discountId && discountId !== '') {
        updateData.discountId = discountId
      }

      // 🔧 FIX: Convert empty strings to null for optional fields + sync group ↔ groups[]
      if (updateData.group !== undefined) {
        const trimmed = (updateData.group as string)?.trim() || null
        updateData.group = trimmed
        updateData.groups = trimmed ? [trimmed] : []
      }
      if (updateData.notes !== undefined) {
        updateData.notes = (updateData.notes as string)?.trim() || null
      }

      // 🔧 FIX: Convert dates to Timestamps
      if (updateData?.dueDate) {
        updateData.dueDate = toTimestamp(updateData?.dueDate as Date)
      }
      if (updateData?.dateOfBirth) {
        updateData.dateOfBirth = toTimestamp(updateData?.dateOfBirth as Date)
      }

      // 🆕 ПРИОРИТЕТ 2.2 & GROUP SYNC: Fetch old data before update
      let oldParentIds: string[] = []
      let oldGroup: string | undefined
      let oldStatus: 'active' | 'inactive' | undefined
      let studentName = data?.name || ''
      let currentVideoProfileId: string | undefined

      if (
        data?.parentIds !== undefined ||
        data?.group !== undefined ||
        data?.status !== undefined ||
        !studentName
      ) {
        const studentDoc = await getDoc(doc(db, COLLECTIONS?.STUDENTS, id))
        if (studentDoc.exists()) {
          const studentData = studentDoc.data()
          oldParentIds = studentData?.parentIds || []
          oldGroup = studentData?.group
          oldStatus = studentData?.status
          studentName = studentName || studentData?.name || ''
          currentVideoProfileId = studentData?.videoProfileId
        }
      }

      // 🎬 AUTO-ASSIGN: If student's group changed and has no videoProfileId, inherit from new group
      if (
        data?.group !== undefined &&
        data.group !== oldGroup &&
        !currentVideoProfileId &&
        !data.videoProfileId
      ) {
        const newGroupId = data.group?.trim()
        if (newGroupId) {
          const groupVideoProfileId = await getGroupVideoProfileId(newGroupId)
          if (groupVideoProfileId) {
            updateData.videoProfileId = groupVideoProfileId
            console.log('🎬 Auto-assigned video profile from new group:', groupVideoProfileId)
          }
        }
      }

      const docRef = doc(db, COLLECTIONS?.STUDENTS, id)
      await updateDoc(docRef, updateData)

      // 🔍 AUDIT LOG: Log student update
      await logStudentActivity(
        'update',
        id,
        studentName,
        user.uid,
        userData.name || userData.email,
        {
          updatedFields: Object.keys(data),
        }
      )

      // 🎯 SSOT: Sync denormalized data if name changed
      if (data?.name) {
        await syncAllStudentData(id, data?.name)
      }

      // 🆕 ПРИОРИТЕТ 2.2: Auto-sync Student ↔ Parent relationship
      if (data?.parentIds !== undefined) {
        await syncStudentParentRelationship(id, oldParentIds, data.parentIds)
      }

      // 🔄 AUTO-SYNC: Update group counts if group or status changed
      // This handles all cases: group change, status change, or both
      if (data?.group !== undefined || data?.status !== undefined) {
        const newGroup = data.group !== undefined ? data.group?.trim() || undefined : oldGroup
        const newStatus = data.status !== undefined ? data.status : oldStatus || 'active'
        const currentOldStatus = oldStatus || 'active'

        await updateGroupCountsOnStudentUpdate(oldGroup, newGroup, currentOldStatus, newStatus)
      }

      return { id, oldGroup, newGroup: data?.group }
    },
    onSuccess: (_, variables) => {
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.student(variables?.id) })
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.discounts }) // 🆕 TASK 3: Invalidate discounts cache
      toast?.success(SUCCESS_MESSAGES?.STUDENT_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating student:', error)
      toast?.error(ERROR_MESSAGES?.UPDATE_STUDENT_ERROR + ': ' + error?.message)
    },
  })
}

/**
 * Hook to delete a student
 *
 * @description Soft-deletes a student record after ownership validation.
 *
 * @security
 * - **Admins**: Can delete any student
 * - **Teachers**: Can only delete students THEY created (checks createdBy field)
 * - **Parents**: Cannot delete students
 */
export function useDeleteStudent() {
  const queryClient = useQueryClient()
  const { user, userData } = useAuth()

  return useMutation({
    mutationFn: async (studentId: string) => {
      if (!userData) {
        throw new Error(ERROR_MESSAGES?.NOT_LOGGED_IN)
      }

      // 🔒 SECURITY: Validate ownership using centralized utility
      await validateDocumentOwnership(
        COLLECTIONS?.STUDENTS,
        studentId,
        userData,
        ERROR_MESSAGES?.STUDENT_NOT_FOUND
      )

      // 🆕 SOFT DELETE: Instead of physically deleting, mark as deleted
      const studentRef = doc(db, COLLECTIONS?.STUDENTS, studentId)
      const studentSnap = await getDoc(studentRef)

      if (!studentSnap?.exists()) {
        throw new Error(ERROR_MESSAGES?.STUDENT_NOT_FOUND)
      }

      const studentData = studentSnap?.data()
      const studentName = studentData?.name || 'Unknown Student'

      // Check if already deleted
      if (studentData?.isDeleted) {
        throw new Error('Този ученик вече е изтрит')
      }

      // 🔄 AUTO-SYNC: Decrement group count when soft deleting (only if student was active)
      const studentStatus = studentData?.status
      if (studentStatus === 'active') {
        const groups = getStudentGroups(studentData as Student)
        for (const g of groups) {
          await decrementGroupCount(g)
        }
      }

      // Mark as deleted instead of physically deleting
      await updateDoc(studentRef, {
        isDeleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: user?.uid,
        deletedByName: userData?.name || userData?.email || 'Неизвестен', // 🆕 Store user name for display
        status: 'inactive', // Auto-set status to inactive when deleted
        updatedAt: serverTimestamp(),
      })

      // 🔍 AUDIT LOG: Log student deletion
      if (user && userData) {
        await logStudentActivity(
          'delete',
          studentId,
          studentName,
          user.uid,
          userData.name || userData.email,
          {
            studentCode: studentData?.studentCode,
            group: studentData?.group,
          }
        )
      }
    },
    onSuccess: () => {
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      toast?.success(SUCCESS_MESSAGES?.STUDENT_DELETED)
    },
    onError: (error: Error) => {
      console.error('Error deleting student:', error)
      toast?.error(ERROR_MESSAGES?.DELETE_STUDENT_ERROR + ': ' + error?.message)
    },
  })
}

/**
 * Hook to bulk add students (for CSV import)
 *
 * @description Creates multiple student records in a single operation.
 *
 * @security Each student record is stamped with current user?.uid as createdBy
 * @performance Uses Promise?.all for parallel writes to Firestore
 */
export function useBulkAddStudents() {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  return useMutation({
    mutationFn: async (students: Array<Omit<Student, 'id' | 'createdAt' | 'createdBy'>>) => {
      if (!user) {
        throw new Error(ERROR_MESSAGES?.NOT_LOGGED_IN)
      }

      const promises = students?.map((studentData) => {
        const data = {
          ...studentData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user?.uid, // 🔒 SECURITY: Track who imported these students
        }
        return addDoc(studentsCollection, data)
      })

      await Promise?.all(promises)
    },
    onSuccess: () => {
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      toast?.success(SUCCESS_MESSAGES?.STUDENTS_IMPORTED)
    },
    onError: (error: Error) => {
      console.error('Error bulk adding students:', error)
      toast?.error(ERROR_MESSAGES?.IMPORT_STUDENTS_ERROR + ': ' + error?.message)
    },
  })
}

/**
 * Hook to restore a soft-deleted student
 *
 * @description Restores a student that was previously soft-deleted by setting isDeleted to false.
 * Also restores the student's active status and increments group count.
 *
 * @security Only admins can restore deleted students (enforced via RBAC)
 */
export function useRestoreStudent() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (studentId: string) => {
      if (!userData) {
        throw new Error(ERROR_MESSAGES?.NOT_LOGGED_IN)
      }

      // 🔒 SECURITY: Only admins can restore deleted students
      if (!isAdmin) {
        throw new Error('Само администратори могат да възстановяват изтрити ученици')
      }

      // 🔒 SECURITY: Validate ownership using centralized utility
      await validateDocumentOwnership(
        COLLECTIONS?.STUDENTS,
        studentId,
        userData,
        ERROR_MESSAGES?.STUDENT_NOT_FOUND
      )

      const studentRef = doc(db, COLLECTIONS?.STUDENTS, studentId)
      const studentSnap = await getDoc(studentRef)

      if (!studentSnap?.exists()) {
        throw new Error(ERROR_MESSAGES?.STUDENT_NOT_FOUND)
      }

      const studentData = studentSnap?.data()
      const studentName = studentData?.name || 'Unknown Student'

      // Check if not deleted
      if (!studentData?.isDeleted) {
        throw new Error('Този ученик не е изтрит')
      }

      // Restore student
      await updateDoc(studentRef, {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        status: 'active', // Restore to active status
        updatedAt: serverTimestamp(),
      })

      // 🔄 AUTO-SYNC: Increment group count when restoring
      const groups = getStudentGroups(studentData as Student)
      for (const g of groups) {
        await incrementGroupCount(g)
      }

      // 🔍 AUDIT LOG: Log student restoration
      if (user && userData) {
        await logStudentActivity(
          'update',
          studentId,
          studentName,
          user.uid,
          userData.name || userData.email,
          {
            action: 'restore',
            studentCode: studentData?.studentCode,
            group: studentData?.group,
          }
        )
      }
    },
    onSuccess: () => {
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      void queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      toast?.success('Ученикът е възстановен успешно')
    },
    onError: (error: Error) => {
      console.error('Error restoring student:', error)
      toast?.error('Грешка при възстановяване: ' + error?.message)
    },
  })
}
