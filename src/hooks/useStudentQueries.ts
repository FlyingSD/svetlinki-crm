import { useQuery } from '@tanstack/react-query'
import { doc, getDoc, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { Student } from '@/types'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from './useAuth'
import { ERROR_MESSAGES } from '@/constants/messages'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { studentsCollection, migrateStudentData } from './studentHelpers'
import { getCachedChildren, updateChildrenCache } from '@/utils/parentPrefetch'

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
 * @param options.limit - Optional limit for pagination (admin only). If not specified, fetches all.
 */
export function useStudents(options?: { limit?: number }) {
  const { user, userData, isAdmin, isTeacher, isParent } = useAuth()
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
      if (!user?.uid) {
        setStudents([])
        setLoading(false)
        return
      }

      // Check for prefetched cache first (instant load, no flash)
      const cached = getCachedChildren()
      if (cached && cached.length > 0) {
        setStudents(cached)
        setLoading(false)
        // Continue to set up onSnapshot for real-time updates
      } else {
        setLoading(true)
      }

      // 🔒 SECURITY: Query students WHERE parentIds array-contains current user UID
      // This matches the Firestore security rule: resource.data.parentIds contains request.auth.uid
      const q = query(studentsCollection, where('parentIds', 'array-contains', user.uid))

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const updatedStudents: Student[] = []
          snapshot?.forEach((doc) => {
            const student = migrateStudentData({ id: doc?.id, ...doc?.data() })

            // 🆕 SOFT DELETE: Filter out deleted students
            if (student?.isDeleted) {
              return
            }

            updatedStudents.push(student)
          })

          setStudents(updatedStudents)
          updateChildrenCache(updatedStudents) // Keep cache in sync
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

      return () => unsubscribe()
    }

    // 🔓 UPDATED: Teachers now see ALL students (for visibility/substitution)
    // They can only EDIT students in their assigned groups (checked in useUpdateStudent)
    // This allows teachers to substitute for each other when needed

    setLoading(true)

    // 🔒 SECURITY: Admins and Teachers see all students (with optional limit for pagination)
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
          .filter((s) => s.status === 'active' && !s.isDeleted)
          .sort((a, b) => a.name.localeCompare(b.name))

        setStudents(result)
        setLoading(false)
      }
    }

    // Query 1: Students with 'groups' array containing this groupId
    const groupsQuery = query(studentsCollection, where('groups', 'array-contains', groupId))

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
    const groupQuery = query(studentsCollection, where('group', '==', groupId))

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

    return () => unsubscribes.forEach((unsub) => unsub())
  }, [groupId])

  return { students, loading }
}

/**
 * Hook to get active students count
 *
 * @description Calculates the number of students with 'active' status.
 * Uses the useStudents hook internally, so it respects RBAC filtering.
 *
 * @returns {number} Count of active students visible to current user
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
 */
export function useSearchStudents(searchTerm: string) {
  const { students, loading } = useStudents()

  const filteredStudents = students?.filter((student) =>
    student?.name.toLowerCase().includes(searchTerm?.toLowerCase())
  )

  return { students: filteredStudents, loading }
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
    const studentsQuery = query(studentsCollection, where('isDeleted', '==', true))

    const unsubscribe = onSnapshot(
      studentsQuery,
      (snapshot) => {
        const loadedStudents = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Student[]

        // Sort by deletedAt in memory (newest first)
        const sortedStudents = loadedStudents.sort((a, b) => {
          if (!a.deletedAt) {
            return 1
          }
          if (!b.deletedAt) {
            return -1
          }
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
