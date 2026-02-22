import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  where,
  getDocs,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import type { HomeworkRow, PendingHomeworkVerification } from '@/types'
import toast from 'react-hot-toast'

/**
 * Hook to get homework rows (subcollection) with real-time updates
 *
 * @description Fetches homework rows from homework/{homeworkId}/rows
 *
 * @param homeworkId - The parent homework ID
 *
 * @returns {{rows: HomeworkRow[], loading: boolean, error: Error | null}}
 *
 * @example
 * ```tsx
 * function HomeworkRowList({ homeworkId }: { homeworkId: string }) {
 *   const { rows, loading } = useHomeworkRows(homeworkId)
 *
 *   if (loading) return <Spinner />
 *
 *   return rows.map(row => (
 *     <HomeworkRowItem
 *       key={row.id}
 *       row={row}
 *       onComplete={() => handleComplete(row.id)}
 *     />
 *   ))
 * }
 * ```
 */
export function useHomeworkRows(homeworkId: string) {
  const { userData } = useAuth()
  const [rows, setRows] = useState<HomeworkRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!homeworkId || !userData) {
      setRows([])
      setLoading(false)
      return
    }

    const rowsCollection = collection(
      db,
      COLLECTIONS.HOMEWORK,
      homeworkId,
      SUBCOLLECTIONS.HOMEWORK_ROWS
    )

    const q = query(rowsCollection, orderBy('rowNumber', 'asc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: HomeworkRow[] = []
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as HomeworkRow)
        })
        setRows(list)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching homework rows:', err)
        setError(err as Error)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [homeworkId, userData])

  return { rows, loading, error }
}

/**
 * Hook to create homework rows (batch)
 *
 * @description Creates multiple homework rows at once.
 * Typically called when assigning homework.
 *
 * @security 🔒 Only admins and teachers can create rows
 *
 * @example
 * ```tsx
 * function AssignHomework({ homeworkId }: { homeworkId: string }) {
 *   const createRows = useCreateHomeworkRows()
 *
 *   const handleAssign = async () => {
 *     await createRows.mutateAsync({
 *       homeworkId,
 *       studentId: 'student123',
 *       studentName: 'John Doe',
 *       rows: [
 *         { description: 'Exercise 1: Addition problems' },
 *         { description: 'Exercise 2: Subtraction problems' },
 *         { description: 'Exercise 3: Mixed operations' },
 *       ]
 *     })
 *   }
 *
 *   return <Button onClick={handleAssign}>Create Homework Rows</Button>
 * }
 * ```
 */
export function useCreateHomeworkRows() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async ({
      homeworkId,
      studentId,
      studentName,
      rows,
    }: {
      homeworkId: string
      studentId: string
      studentName: string
      rows: { description: string }[]
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const rowsCollection = collection(
        db,
        COLLECTIONS.HOMEWORK,
        homeworkId,
        SUBCOLLECTIONS.HOMEWORK_ROWS
      )

      const batch = writeBatch(db)

      rows.forEach((row, index) => {
        const rowRef = doc(rowsCollection)
        batch.set(rowRef, {
          homeworkId,
          studentId,
          studentName,
          rowNumber: index + 1,
          description: row.description,
          isCompleted: false,
          isVerified: false,
          tokensAwarded: 0,
          createdAt: serverTimestamp(),
        })
      })

      await batch.commit()

      return rows.length
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.homework })
      toast.success(`${count} homework rows created!`)
    },
    onError: (error: Error) => {
      console.error('Error creating homework rows:', error)
      toast.error('Грешка при създаване на редове за домашно. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook for parents to mark homework rows as completed
 *
 * @description Updates a homework row to mark it as completed by the parent.
 * Does NOT award tokens - that happens during teacher verification.
 *
 * @security 🔒 Only parents (for their children) can mark as completed
 *
 * @example
 * ```tsx
 * function HomeworkRowItem({ row }: { row: HomeworkRow }) {
 *   const markComplete = useMarkRowCompleted()
 *
 *   if (row.isCompleted) return <CheckIcon />
 *
 *   return (
 *     <Checkbox
 *       onChange={() => markComplete.mutate({
 *         homeworkId: row.homeworkId,
 *         rowId: row.id
 *       })}
 *     />
 *   )
 * }
 * ```
 */
export function useMarkRowCompleted() {
  const queryClient = useQueryClient()
  const { user, userData, isParent } = useAuth()

  return useMutation({
    mutationFn: async ({
      homeworkId,
      rowId,
      isCompleted = true,
    }: {
      homeworkId: string
      rowId: string
      isCompleted?: boolean
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      // Parents can mark as completed (or admins for testing)
      if (!isParent && userData.role !== 'admin') {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const rowRef = doc(db, COLLECTIONS.HOMEWORK, homeworkId, SUBCOLLECTIONS.HOMEWORK_ROWS, rowId)

      await updateDoc(rowRef, {
        isCompleted,
        completedAt: isCompleted ? serverTimestamp() : null,
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.homework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.pendingHomework })
    },
    onError: (error: Error) => {
      console.error('Error marking row as completed:', error)
      toast.error('Грешка при отбелязване на ред. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to get all pending homework verifications for a teacher
 *
 * @description Fetches all homework rows that are completed but not verified.
 * Used in the teacher's GameCenter dashboard.
 *
 * @security 🔒 Only admins and teachers can view pending verifications
 *
 * @example
 * ```tsx
 * function PendingVerifications() {
 *   const { pending, loading } = usePendingHomeworkVerifications()
 *
 *   if (loading) return <Spinner />
 *
 *   return (
 *     <div>
 *       <h2>{pending.length} pending verifications</h2>
 *       {pending.map(item => (
 *         <VerificationCard key={item.homeworkRowId} item={item} />
 *       ))}
 *     </div>
 *   )
 * }
 * ```
 */
export function usePendingHomeworkVerifications() {
  const { userData, isAdmin, isTeacher } = useAuth()
  const [pending, setPending] = useState<PendingHomeworkVerification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userData || (!isAdmin && !isTeacher)) {
      setPending([])
      setLoading(false)
      return
    }

    // This is a complex query that needs to check subcollections
    // For simplicity, we'll fetch all homework first, then check rows
    const fetchPending = async () => {
      try {
        setLoading(true)

        // Get all homework
        const homeworkQuery = query(
          collection(db, COLLECTIONS.HOMEWORK),
          orderBy('createdAt', 'desc')
        )

        const homeworkSnapshot = await getDocs(homeworkQuery)
        const pendingList: PendingHomeworkVerification[] = []

        for (const homeworkDoc of homeworkSnapshot.docs) {
          const homeworkData = homeworkDoc.data()

          // Filter by teacher if not admin
          if (isTeacher && homeworkData.createdBy !== userData.id) {
            continue
          }

          // Get rows for this homework
          const rowsQuery = query(
            collection(db, COLLECTIONS.HOMEWORK, homeworkDoc.id, SUBCOLLECTIONS.HOMEWORK_ROWS),
            where('isCompleted', '==', true),
            where('isVerified', '==', false)
          )

          const rowsSnapshot = await getDocs(rowsQuery)

          rowsSnapshot.forEach((rowDoc) => {
            const rowData = rowDoc.data()
            pendingList.push({
              homeworkRowId: rowDoc.id,
              homeworkId: homeworkDoc.id,
              studentId: rowData.studentId,
              studentName: rowData.studentName,
              groupId: homeworkData.groupId,
              groupName: homeworkData.groupName,
              rowDescription: rowData.description,
              completedAt: rowData.completedAt,
            })
          })
        }

        setPending(pendingList)
        setError(null)
      } catch (err) {
        console.error('Error fetching pending verifications:', err)
        setError(err as Error)
        toast.error(ERROR_MESSAGES.LOAD_PENDING_HOMEWORK_ERROR)
      } finally {
        setLoading(false)
      }
    }

    void fetchPending()

    // Set up interval to refresh every 30 seconds
    const interval = setInterval(() => void fetchPending(), 30000)

    return () => clearInterval(interval)
  }, [userData, isAdmin, isTeacher])

  return { pending, loading, error, refetch: () => {} }
}

/**
 * Hook to verify homework rows (teacher action)
 *
 * @description Marks homework rows as verified and awards tokens.
 * Supports batch verification for multiple rows.
 *
 * @security 🔒 Only admins and teachers can verify
 */
export function useVerifyHomeworkRows() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async ({
      rowsToVerify,
      tokensPerRow = 1,
    }: {
      rowsToVerify: { homeworkId: string; rowId: string }[]
      tokensPerRow?: number
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const batch = writeBatch(db)

      for (const { homeworkId, rowId } of rowsToVerify) {
        const rowRef = doc(
          db,
          COLLECTIONS.HOMEWORK,
          homeworkId,
          SUBCOLLECTIONS.HOMEWORK_ROWS,
          rowId
        )

        batch.update(rowRef, {
          isVerified: true,
          verifiedAt: serverTimestamp(),
          verifiedBy: user.uid,
          verifiedByName: userData.name || userData.email,
          tokensAwarded: tokensPerRow,
        })
      }

      await batch.commit()

      return rowsToVerify.length
    },
    onSuccess: (count) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.homework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.pendingHomework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
      toast.success(SUCCESS_MESSAGES.BULK_HOMEWORK_VERIFIED(count))
    },
    onError: (error: Error) => {
      console.error('Error verifying homework rows:', error)
      toast.error(ERROR_MESSAGES.VERIFY_HOMEWORK_ERROR)
    },
  })
}
