import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  documentId,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Student, StudentFormValues } from '@/types'
import { useEffect, useState } from 'react'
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

// Collection reference
const studentsCollection = collection(db, COLLECTIONS?.STUDENTS)

/**
 * 🆕 ПРИОРИТЕТ 2.3: Auto-migration helper for backward compatibility
 *
 * Converts old format (group: string) to new format (groups: string[]) for UI
 * This allows old data to work without requiring database migration
 *
 * @param data - Raw Firestore document data
 * @returns Student object with groups[] field guaranteed
 */
function migrateStudentData(data: any): Student {
  // If groups[] already exists, use it
  if (data.groups && Array.isArray(data.groups) && data.groups.length > 0) {
    return data as Student
  }

  // If only group exists (old format), convert to groups[] for UI
  if (data.group && typeof data.group === 'string' && data.group.trim()) {
    return {
      ...data,
      groups: [data.group], // Convert string → array for UI
    } as Student
  }

  // If neither exists, use empty array
  return {
    ...data,
    groups: [],
  } as Student
}

/**
 * Hook to get all students with real-time updates
 *
 * @description Fetches students with role-based access control and real-time synchronization.
 * Implements server-side filtering for both teachers and parents.
 *
 * @returns {{students: Student[], loading: boolean, error: Error | null}} Object containing:
 *   - students: Array of student records visible to the current user
 *   - loading: True while fetching data
 *   - error: Error object if fetch fails, null otherwise
 *
 * @security
 * - **Admins**: See ALL students
 * - **Teachers**: See ONLY students in their assigned groups (server-side filter)
 *   - Implements batching for 10+ groups (Firestore 'in' query limit)
 *   - Prevents GDPR violation by not downloading unauthorized data
 * - **Parents**: See ONLY their children via userData?.studentIds (server-side filter)
 *   - Implements batching for 10+ children (Firestore 'in' query limit)
 *   - Prevents data leakage even if parent knows other student IDs
 *
 * @example
 * ```tsx
 * function StudentsList() {
 *   const { students, loading, error } = useStudents()
 *
 *   if (loading) return <Spinner />
 *   if (error) return <Error message={error?.message} />
 *
 *   return students?.map(student => <StudentCard key={student?.id} {...student} />)
 * }
 * ```
 * @param options.limit - Optional limit for pagination (admin only). If not specified, fetches all.
 */
export function useStudents(options?: { limit?: number }) {
  const { userData, isAdmin, isTeacher, isParent } = useAuth()
  const pageSize = options?.limit
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userData) {
      setStudents([])
      setLoading(false)
      return
    }

    // 🔒 SECURITY: Parents can ONLY see THEIR children (based on userData?.studentIds)
    // This prevents parents from accessing other students even if they know the IDs
    if (isParent) {
      if (!userData?.studentIds || userData.studentIds.length === 0) {
        setStudents([])
        setLoading(false)
        return
      }

      setLoading(true)

      // 🔒 SECURITY: Query students WHERE id IN userData?.studentIds
      // Firestore 'in' query limit is 10, so we need to batch if more studentIds exist
      const studentIdBatches: string[][] = []
      for (let i = 0; i < userData?.studentIds.length; i += 10) {
        studentIdBatches?.push(userData?.studentIds.slice(i, i + 10))
      }

      const unsubscribes: (() => void)[] = []
      const allStudents: Student[] = []

      studentIdBatches?.forEach((batch) => {
        const q = query(studentsCollection, where(documentId(), 'in', batch))

        const unsubscribe = onSnapshot(
          q,
          (snapshot) => {
            // Collect students from this batch
            snapshot?.forEach((doc) => {
              // 🆕 ПРИОРИТЕТ 2.3: Apply auto-migration
              const student = migrateStudentData({ id: doc?.id, ...doc?.data() })

              // 🆕 SOFT DELETE: Filter out deleted students
              if (student?.isDeleted) {return}

              // Check if already in array (avoid duplicates across batches)
              const existingIndex = allStudents?.findIndex((s) => s.id === student?.id)
              if (existingIndex >= 0) {
                allStudents[existingIndex] = student
              } else {
                allStudents?.push(student)
              }
            })

            setStudents([...allStudents])
            setLoading(false)
            setError(null)
          },
          (err) => {
            console.error('Error fetching students for parent:', err)
            setError(err as Error)
            setLoading(false)
            toast?.error(ERROR_MESSAGES?.LOAD_STUDENTS_ERROR)
          }
        )

        unsubscribes?.push(unsubscribe)
      })

      return () => {
        unsubscribes?.forEach((unsub) => unsub())
      }
    }

    // 🔒 SECURITY: Teachers can ONLY see students in THEIR assigned groups
    // Server-side filtering to prevent GDPR violation
    // 🆕 MIGRATION FIX: Now queries the NEW 'groups' array field instead of OLD 'group' string
    if (isTeacher) {
      if (!userData?.assignedGroups || userData.assignedGroups.length === 0) {
        setStudents([])
        setLoading(false)
        return
      }

      setLoading(true)

      // 🔒 SECURITY: Query students WHERE groups[] array-contains any of userData?.assignedGroups
      // ⚠️ LIMITATION: Firestore 'array-contains' doesn't support multiple values like 'in' does
      // SOLUTION: Create individual queries per group and combine results

      const unsubscribes: (() => void)[] = []
      const allStudents: Student[] = []
      const studentIdMap = new Map<string, boolean>() // Track unique students to avoid duplicates

      // Create separate query for each assigned group
      userData.assignedGroups.forEach((groupName) => {
        // Query 1: NEW format - students with groups[] array containing this groupName
        const newFormatQuery = query(
          studentsCollection,
          where('groups', 'array-contains', groupName),
          orderBy('createdAt', 'desc')
        )

        const unsubscribe = onSnapshot(
          newFormatQuery,
          (snapshot) => {
            // Process students from this group query
            snapshot?.forEach((doc) => {
              const studentId = doc?.id
              // 🆕 ПРИОРИТЕТ 2.3: Apply auto-migration
              const student = migrateStudentData({ id: studentId, ...doc?.data() })

              // 🆕 SOFT DELETE: Filter out deleted students
              if (student?.isDeleted) {return}

              // Avoid duplicates (student may be in multiple groups the teacher teaches)
              if (!studentIdMap.has(studentId)) {
                studentIdMap.set(studentId, true)
                allStudents?.push(student)
              } else {
                // Update existing student data (for real-time sync)
                const existingIndex = allStudents?.findIndex((s) => s.id === studentId)
                if (existingIndex >= 0) {
                  allStudents[existingIndex] = student
                }
              }
            })

            // Update state with combined results from all group queries
            setStudents([...allStudents])
            setLoading(false)
            setError(null)
          },
          (err) => {
            console.error(`Error fetching students for group "${groupName}":`, err)
            setError(err as Error)
            setLoading(false)
            toast?.error(ERROR_MESSAGES?.LOAD_STUDENTS_ERROR)
          }
        )

        unsubscribes?.push(unsubscribe)
      })

      return () => {
        unsubscribes?.forEach((unsub) => unsub())
      }
    }

    setLoading(true)

    // 🔒 SECURITY: Admins see students (with optional limit for pagination)
    const q = pageSize
      ? query(studentsCollection, orderBy('createdAt', 'desc'), limit(pageSize))
      : query(studentsCollection, orderBy('createdAt', 'desc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const studentsData: Student[] = []
        snapshot?.forEach((doc) => {
          // 🆕 ПРИОРИТЕТ 2.3: Apply auto-migration
          const student = migrateStudentData({ id: doc?.id, ...doc?.data() })

          // 🆕 SOFT DELETE: Filter out deleted students
          if (!student?.isDeleted) {
            studentsData?.push(student)
          }
        })

        setStudents(studentsData)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching students:', err)
        setError(err as Error)
        setLoading(false)
        toast?.error(ERROR_MESSAGES?.LOAD_STUDENTS_ERROR)
      }
    )

    return () => unsubscribe()
  }, [userData, isAdmin, isTeacher, isParent, pageSize])

  return { students, loading, error }
}

/**
 * Hook to get a single student by ID
 *
 * @description Fetches a single student record using React Query for caching and automatic refetching.
 *
 * @param {string} studentId - The unique identifier of the student
 * @returns {UseQueryResult<Student>} React Query result object with student data
 *
 * @example
 * ```tsx
 * function StudentProfile({ id }: { id: string }) {
 *   const { data: student, isLoading } = useStudent(id)
 *
 *   if (isLoading) return <Spinner />
 *   if (!student) return <NotFound />
 *
 *   return <Profile name={student?.name} group={student?.group} />
 * }
 * ```
 */
export function useStudent(studentId: string) {
  return useQuery({
    queryKey: QUERY_KEYS?.student(studentId),
    queryFn: async () => {
      const docRef = doc(db, 'students', studentId)
      const docSnap = await getDoc(docRef)

      if (!docSnap?.exists()) {
        throw new Error('Student not found')
      }

      // 🆕 ПРИОРИТЕТ 2.3: Apply auto-migration
      return migrateStudentData({ id: docSnap?.id, ...docSnap?.data() })
    },
    enabled: !!studentId,
  })
}

/**
 * Hook to get students by parent ID with real-time updates
 *
 * @description Fetches all students linked to a specific parent with live synchronization.
 *
 * @param {string} parentId - The unique identifier of the parent
 * @returns {{students: Student[], loading: boolean}} Object containing:
 *   - students: Array of students belonging to this parent
 *   - loading: True while fetching data
 *
 * @example
 * ```tsx
 * function ParentStudents({ parentId }: { parentId: string }) {
 *   const { students, loading } = useStudentsByParent(parentId)
 *
 *   return loading ? <Spinner /> : students?.map(s => <StudentCard {...s} />)
 * }
 * ```
 */
/**
 * Hook to get students by parent ID (for parent portal)
 *
 * @description Fetches students where parentIds array contains the given parentId.
 * Uses array-contains query for multi-parent support.
 *
 * @param parentId - UID of the parent user
 * @returns Students linked to this parent with real-time updates
 *
 * @security Server-side filtered - only returns students explicitly linked to parent
 */
export function useStudentsByParent(parentId: string) {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!parentId) {
      setStudents([])
      setLoading(false)
      return
    }

    // 🔧 FIX: Use parentIds (array) instead of parentId (old single field)
    // array-contains query finds all students where parentIds includes this parentId
    const q = query(
      studentsCollection,
      where('parentIds', 'array-contains', parentId),
      orderBy('name')
    )

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const studentsData: Student[] = []
      snapshot?.forEach((doc) => {
        // 🆕 ПРИОРИТЕТ 2.3: Apply auto-migration
        studentsData?.push(migrateStudentData({ id: doc?.id, ...doc?.data() }))
      })
      setStudents(studentsData)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [parentId])

  return { students, loading }
}

/**
 * Hook to get students by group ID with real-time updates
 *
 * @description Fetches all students in a specific group.
 * Supports both the deprecated single 'group' field and the new 'groups' array.
 *
 * @param {string} groupId - The group ID to filter by
 * @returns {{students: Student[], loading: boolean}} Students in this group
 *
 * @example
 * ```tsx
 * function GroupStudentList({ groupId }: { groupId: string }) {
 *   const { students, loading } = useStudentsByGroup(groupId)
 *
 *   if (loading) return <Spinner />
 *
 *   return students.map(s => <StudentCard key={s.id} {...s} />)
 * }
 * ```
 */
export function useStudentsByGroup(groupId: string) {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!groupId) {
      setStudents([])
      setLoading(false)
      return
    }

    // We need to query both 'groups' array AND 'group' string field
    // because students may have either (or both) depending on when they were created
    const unsubscribes: (() => void)[] = []
    const studentsFromGroups = new Map<string, Student>()
    const studentsFromGroup = new Map<string, Student>()
    let groupsQueryDone = false
    let groupQueryDone = false

    const updateStudents = () => {
      if (groupsQueryDone && groupQueryDone) {
        // Merge results from both queries (dedupe by id)
        const merged = new Map<string, Student>()
        studentsFromGroups.forEach((s, id) => merged.set(id, s))
        studentsFromGroup.forEach((s, id) => merged.set(id, s))

        // Filter for active, non-deleted students and sort by name
        const result = Array.from(merged.values())
          .filter(s => s.status === 'active' && !s.isDeleted)
          .sort((a, b) => a.name.localeCompare(b.name))

        setStudents(result)
        setLoading(false)
      }
    }

    // Query 1: Students with 'groups' array containing this groupId
    const groupsQuery = query(
      studentsCollection,
      where('groups', 'array-contains', groupId)
    )

    const unsubGroups = onSnapshot(
      groupsQuery,
      (snapshot) => {
        studentsFromGroups.clear()
        snapshot?.forEach((doc) => {
          studentsFromGroups.set(doc.id, migrateStudentData({ id: doc?.id, ...doc?.data() }))
        })
        groupsQueryDone = true
        updateStudents()
      },
      (error) => {
        // Index might not exist for 'groups' array - that's ok, skip it
        console.warn('Groups array query failed (index may not exist):', error.message)
        groupsQueryDone = true
        updateStudents()
      }
    )
    unsubscribes.push(unsubGroups)

    // Query 2: Students with 'group' string field matching this groupId
    const groupQuery = query(
      studentsCollection,
      where('group', '==', groupId)
    )

    const unsubGroup = onSnapshot(
      groupQuery,
      (snapshot) => {
        studentsFromGroup.clear()
        snapshot?.forEach((doc) => {
          studentsFromGroup.set(doc.id, migrateStudentData({ id: doc?.id, ...doc?.data() }))
        })
        groupQueryDone = true
        updateStudents()
      },
      (error) => {
        console.warn('Group string query failed:', error.message)
        groupQueryDone = true
        updateStudents()
      }
    )
    unsubscribes.push(unsubGroup)

    return () => unsubscribes.forEach(unsub => unsub())
  }, [groupId])

  return { students, loading }
}

/**
 * Hook to add a new student
 *
 * @description Creates a new student record with automatic timestamp and ownership tracking.
 * Shows success/error toasts and invalidates the students query cache.
 *
 * @returns {UseMutationResult} React Query mutation object with:
 *   - mutate/mutateAsync: Function to trigger student creation
 *   - isPending: True while request is in progress
 *   - isSuccess/isError: Status flags
 *
 * @security Populates createdBy field with current user?.uid for ownership tracking
 *
 * @example
 * ```tsx
 * function AddStudentForm() {
 *   const addStudent = useAddStudent()
 *
 *   const handleSubmit = async (data: StudentFormValues) => {
 *     await addStudent?.mutateAsync(data)
 *     onClose()
 *   }
 *
 *   return <Form onSubmit={handleSubmit} loading={addStudent?.isPending} />
 * }
 * ```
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
      const data: any = {
        ...cleanStudentData,
        studentCode, // Add generated or provided studentCode
        group: studentData?.group?.trim() || null, // 🔧 FIX: Empty string → null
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

      return { id: docRef?.id, group: data.group, status: studentData.status }
    },
    onSuccess: (result) => {
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.discounts }) // 🆕 TASK 3: Invalidate discounts cache
      toast?.success(SUCCESS_MESSAGES?.STUDENT_ADDED)

      // 🔄 AUTO-SYNC: Increment group student count (only if student is active)
      if (result?.group && result?.status === 'active') {
        incrementGroupCount(result.group).catch((err) =>
          console.error('Failed to sync group count:', err)
        )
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
 * @returns {UseMutationResult} React Query mutation object
 *
 * @security
 * - **Admins**: Can update any student
 * - **Teachers**: Can only update students in their assigned groups
 * - **Parents**: Cannot update students
 *
 * @sideEffects
 * - Syncs denormalized studentName across related collections if name changed
 * - Invalidates students and individual student query caches
 *
 * @example
 * ```tsx
 * function EditStudentForm({ student }: { student: Student }) {
 *   const updateStudent = useUpdateStudent()
 *
 *   const handleSubmit = async (data: Partial<StudentFormValues>) => {
 *     await updateStudent?.mutateAsync({ id: student?.id, data })
 *   }
 *
 *   return <Form onSubmit={handleSubmit} disabled={updateStudent?.isPending} />
 * }
 * ```
 */
export function useUpdateStudent() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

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
      const updateData: Record<string, any> = {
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

      // 🔧 FIX: Convert empty strings to null for optional fields
      if (updateData.group !== undefined) {
        updateData.group = updateData.group?.trim() || null
      }
      if (updateData.notes !== undefined) {
        updateData.notes = updateData.notes?.trim() || null
      }

      // 🔧 FIX: Convert dates to Timestamps
      if (updateData?.dueDate) {
        updateData.dueDate = toTimestamp(updateData?.dueDate)
      }
      if (updateData?.dateOfBirth) {
        updateData.dateOfBirth = toTimestamp(updateData?.dateOfBirth)
      }

      // 🆕 ПРИОРИТЕТ 2.2 & GROUP SYNC: Fetch old data before update
      let oldParentIds: string[] = []
      let oldGroup: string | undefined
      let oldStatus: 'active' | 'inactive' | undefined
      let studentName = data?.name || ''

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
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.student(variables?.id) })
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.discounts }) // 🆕 TASK 3: Invalidate discounts cache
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
 * @description Permanently deletes a student record after ownership validation.
 *
 * @returns {UseMutationResult} React Query mutation object
 *
 * @security
 * - **Admins**: Can delete any student
 * - **Teachers**: Can only delete students THEY created (checks createdBy field)
 * - **Parents**: Cannot delete students
 *
 * @warning This is a destructive operation and cannot be undone
 *
 * @example
 * ```tsx
 * function DeleteStudentButton({ studentId }: { studentId: string }) {
 *   const deleteStudent = useDeleteStudent()
 *
 *   const handleDelete = () => {
 *     if (confirm('Are you sure?')) {
 *       deleteStudent?.mutate(studentId)
 *     }
 *   }
 *
 *   return <Button onClick={handleDelete} disabled={deleteStudent?.isPending} />
 * }
 * ```
 */
export function useDeleteStudent() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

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
      const studentGroup = studentData?.group
      const studentStatus = studentData?.status
      if (studentGroup && studentStatus === 'active') {
        await decrementGroupCount(studentGroup)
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
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      toast?.success(SUCCESS_MESSAGES?.STUDENT_DELETED)
    },
    onError: (error: Error) => {
      console.error('Error deleting student:', error)
      toast?.error(ERROR_MESSAGES?.DELETE_STUDENT_ERROR + ': ' + error?.message)
    },
  })
}

/**
 * Hook to get active students count
 *
 * @description Calculates the number of students with 'active' status.
 * Uses the useStudents hook internally, so it respects RBAC filtering.
 *
 * @returns {number} Count of active students visible to current user
 *
 * @example
 * ```tsx
 * function Dashboard() {
 *   const activeCount = useActiveStudentsCount()
 *
 *   return <StatCard title="Active Students" value={activeCount} />
 * }
 * ```
 */
export function useActiveStudentsCount() {
  const { students } = useStudents()
  return students?.filter((s) => s.status === 'active').length
}

/**
 * Hook to search students by name
 *
 * @description Filters students by name using case-insensitive search.
 * Uses the useStudents hook internally, so it respects RBAC filtering.
 *
 * @param {string} searchTerm - The search query (case-insensitive)
 * @returns {{students: Student[], loading: boolean}} Filtered students and loading state
 *
 * @example
 * ```tsx
 * function StudentSearch() {
 *   const [query, setQuery] = useState('')
 *   const { students, loading } = useSearchStudents(query)
 *
 *   return (
 *     <>
 *       <SearchInput value={query} onChange={setQuery} />
 *       {loading ? <Spinner /> : students?.map(s => <StudentCard {...s} />)}
 *     </>
 *   )
 * }
 * ```
 */
export function useSearchStudents(searchTerm: string) {
  const { students, loading } = useStudents()

  const filteredStudents = students?.filter((student) =>
    student?.name.toLowerCase().includes(searchTerm?.toLowerCase())
  )

  return { students: filteredStudents, loading }
}

/**
 * Hook to bulk add students (for CSV import)
 *
 * @description Creates multiple student records in a single operation.
 * Useful for CSV imports or batch student registration.
 *
 * @returns {UseMutationResult} React Query mutation object
 *
 * @security Each student record is stamped with current user?.uid as createdBy
 *
 * @performance Uses Promise?.all for parallel writes to Firestore
 *
 * @example
 * ```tsx
 * function CSVImport() {
 *   const bulkAdd = useBulkAddStudents()
 *
 *   const handleImport = async (csvData: Array<Omit<Student, 'id' | 'createdAt' | 'createdBy'>>) => {
 *     await bulkAdd?.mutateAsync(csvData)
 *     toast?.success(`Imported ${csvData?.length} students`)
 *   }
 *
 *   return <CSVUploader onParse={handleImport} />
 * }
 * ```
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
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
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
 * @returns {UseMutationResult<void, Error, string>} React Query mutation object
 *
 * @security Only admins can restore deleted students (enforced via RBAC)
 *
 * @example
 * ```tsx
 * function ArchivePage() {
 *   const restoreStudent = useRestoreStudent()
 *
 *   const handleRestore = (studentId: string, studentName: string) => {
 *     if (confirm(`Възстановяване на ${studentName}?`)) {
 *       restoreStudent?.mutate(studentId)
 *     }
 *   }
 *
 *   return <Button onClick={() => handleRestore(student.id, student.name)} />
 * }
 * ```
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
      const studentGroup = studentData?.group
      if (studentGroup) {
        await incrementGroupCount(studentGroup)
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
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.students })
      queryClient?.invalidateQueries({ queryKey: QUERY_KEYS?.groups }) // Invalidate groups for count update
      toast?.success('Ученикът е възстановен успешно')
    },
    onError: (error: Error) => {
      console.error('Error restoring student:', error)
      toast?.error('Грешка при възстановяване: ' + error?.message)
    },
  })
}

/**
 * Hook to get deleted students (for Archive page)
 *
 * @description Fetches all soft-deleted students (isDeleted = true).
 * Only accessible to admins.
 *
 * @returns {{ students: Student[], loading: boolean }} Deleted students and loading state
 *
 * @security Only admins can view deleted students
 *
 * @example
 * ```tsx
 * function ArchivePage() {
 *   const { students: deletedStudents, loading } = useDeletedStudents()
 *
 *   if (loading) return <Spinner />
 *
 *   return (
 *     <div>
 *       <h1>Архив ({deletedStudents?.length})</h1>
 *       {deletedStudents?.map(student => <StudentCard key={student.id} student={student} />)}
 *     </div>
 *   )
 * }
 * ```
 */
export function useDeletedStudents() {
  const { userData, isAdmin } = useAuth()
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 🔒 SECURITY: Only admins can view deleted students
    if (!userData || !isAdmin) {
      setStudents([])
      setLoading(false)
      return
    }

    setLoading(true)

    // Query for deleted students - Admin sees ALL deleted students (not just their own)
    // Note: No orderBy to avoid composite index requirement - we'll sort in memory
    const studentsQuery = query(
      studentsCollection,
      where('isDeleted', '==', true)
    )

    const unsubscribe = onSnapshot(
      studentsQuery,
      (snapshot) => {
        const loadedStudents = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Student[]

        // Sort by deletedAt in memory (newest first)
        const sortedStudents = loadedStudents.sort((a, b) => {
          if (!a.deletedAt) {return 1}
          if (!b.deletedAt) {return -1}
          const dateA = a.deletedAt instanceof Date ? a.deletedAt : a.deletedAt.toDate()
          const dateB = b.deletedAt instanceof Date ? b.deletedAt : b.deletedAt.toDate()
          return dateB.getTime() - dateA.getTime()
        })

        setStudents(sortedStudents)
        setLoading(false)
      },
      (error) => {
        console.error('Error loading deleted students:', error)
        setLoading(false)
        toast.error('Грешка при зареждане на архива')
      }
    )

    return () => unsubscribe()
  }, [userData, isAdmin])

  return { students, loading }
}
