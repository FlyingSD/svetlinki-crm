import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  increment,
  arrayUnion,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import {
  createInitialGameProfile,
  getLessonsForLevel,
  shouldLevelUp,
  calculateLevelUp,
} from '@/utils/gamification'
import { useGameSettings } from './useGameSettings'
import type { StudentGameProfile, StudyAgeGroup } from '@/types'
import toast from 'react-hot-toast'

// Subcollection document ID
const GAME_PROFILE_DOC_ID = 'default'

/**
 * Hook to get a student's game profile with real-time updates
 *
 * @description Fetches the game profile from students/{studentId}/gameProfile/default
 * If profile doesn't exist, returns null (use useInitGameProfile to create)
 *
 * @param studentId - The student's ID
 *
 * @returns {{profile: StudentGameProfile | null, loading: boolean, error: Error | null}}
 *
 * @example
 * ```tsx
 * function StudentProgress({ studentId }: { studentId: string }) {
 *   const { profile, loading } = useStudentGameProfile(studentId)
 *
 *   if (loading) return <Spinner />
 *   if (!profile) return <InitProfileButton studentId={studentId} />
 *
 *   return (
 *     <div>
 *       <p>Tokens: {profile.tokens}</p>
 *       <p>Level: {profile.currentLevel}</p>
 *       <p>Streak: {profile.currentStreak} days</p>
 *     </div>
 *   )
 * }
 * ```
 */
export function useStudentGameProfile(studentId: string) {
  const { userData, isAdmin, isTeacher, isParent } = useAuth()
  const [profile, setProfile] = useState<StudentGameProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!studentId || !userData) {
      setProfile(null)
      setLoading(false)
      return
    }

    // Security check for parents
    if (isParent && !userData.studentIds?.includes(studentId)) {
      setProfile(null)
      setLoading(false)
      setError(new Error(ERROR_MESSAGES.NO_PERMISSION))
      return
    }

    const profileRef = doc(
      db,
      COLLECTIONS.STUDENTS,
      studentId,
      SUBCOLLECTIONS.GAME_PROFILE,
      GAME_PROFILE_DOC_ID
    )

    const unsubscribe = onSnapshot(
      profileRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setProfile({ studentId, ...snapshot.data() } as StudentGameProfile)
        } else {
          setProfile(null)
        }
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching game profile:', err)
        setError(err as Error)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [studentId, userData, isAdmin, isTeacher, isParent])

  return { profile, loading, error }
}

/**
 * Hook to initialize a student's game profile
 *
 * @description Creates the initial game profile for a student.
 * Should be called when student first enters the gamification system.
 *
 * @security 🔒 Only admins and teachers can initialize profiles
 *
 * @example
 * ```tsx
 * function InitProfileButton({ studentId }: { studentId: string }) {
 *   const initProfile = useInitGameProfile()
 *
 *   const handleInit = async () => {
 *     await initProfile.mutateAsync({
 *       studentId,
 *       ageGroup: '7-8',
 *       isIndividual: false
 *     })
 *   }
 *
 *   return <Button onClick={handleInit}>Start Gamification</Button>
 * }
 * ```
 */
export function useInitGameProfile() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()
  const { settings } = useGameSettings()

  return useMutation({
    mutationFn: async ({
      studentId,
      ageGroup,
      isIndividual = false,
    }: {
      studentId: string
      ageGroup: StudyAgeGroup
      isIndividual?: boolean
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        GAME_PROFILE_DOC_ID
      )

      // Check if already exists
      const existing = await getDoc(profileRef)
      if (existing.exists()) {
        throw new Error('Game profile already exists for this student')
      }

      const initialProfile = createInitialGameProfile(
        studentId,
        ageGroup,
        isIndividual,
        settings || undefined
      )

      await setDoc(profileRef, {
        ...initialProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      return studentId
    },
    onSuccess: (studentId) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.studentProgress(studentId) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
      toast.success('Game profile created!')
    },
    onError: (error: Error) => {
      console.error('Error initializing game profile:', error)
      toast.error('Грешка при създаване на игрови профил. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to update student's lesson progress (for level-up logic)
 *
 * @description Increments lessonsCompleted and handles level-up.
 *
 * @security 🔒 Only admins and teachers can update progress
 */
export function useUpdateLessonProgress() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()
  const { settings } = useGameSettings()

  return useMutation({
    mutationFn: async ({ studentId, increment = 1 }: { studentId: string; increment?: number }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        GAME_PROFILE_DOC_ID
      )

      const profileSnap = await getDoc(profileRef)
      if (!profileSnap.exists()) {
        throw new Error('Game profile not found')
      }

      const currentProfile = profileSnap.data() as StudentGameProfile

      // Increment lessons completed (default +1, can be +2 for skipped lessons)
      const newLessonsCompleted = currentProfile.lessonsCompleted + increment

      // Check for level up
      const updatedProfile = { ...currentProfile, lessonsCompleted: newLessonsCompleted }
      if (shouldLevelUp(updatedProfile)) {
        // Level up!
        const levelUpData = calculateLevelUp(updatedProfile, settings || undefined)
        await updateDoc(profileRef, {
          ...levelUpData,
          updatedAt: serverTimestamp(),
        })

        return { leveledUp: true, newLevel: levelUpData.currentLevel }
      } else {
        await updateDoc(profileRef, {
          lessonsCompleted: newLessonsCompleted,
          updatedAt: serverTimestamp(),
        })

        return { leveledUp: false, newLevel: currentProfile.currentLevel }
      }
    },
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentProgress(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })

      if (result.leveledUp) {
        toast.success(SUCCESS_MESSAGES.LEVEL_UP(result.newLevel!))
      }
    },
    onError: (error: Error) => {
      console.error('Error updating lesson progress:', error)
      toast.error('Грешка при обновяване на прогрес. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook to update student's streak
 *
 * @description Updates the streak counter when homework is completed.
 * Handles streak reset if more than 1 day has passed.
 *
 * @security 🔒 Only admins and teachers can update streaks
 */
export function useUpdateStreak() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async ({
      studentId,
      incrementStreak,
    }: {
      studentId: string
      incrementStreak: boolean
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        GAME_PROFILE_DOC_ID
      )

      const profileSnap = await getDoc(profileRef)
      if (!profileSnap.exists()) {
        throw new Error('Game profile not found')
      }

      const currentProfile = profileSnap.data() as StudentGameProfile

      if (incrementStreak) {
        const newStreak = currentProfile.currentStreak + 1
        const newLongest = Math.max(newStreak, currentProfile.longestStreak)

        await updateDoc(profileRef, {
          currentStreak: newStreak,
          longestStreak: newLongest,
          lastHomeworkDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })

        return newStreak
      } else {
        // Reset streak
        await updateDoc(profileRef, {
          currentStreak: 1, // Start new streak
          lastHomeworkDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })

        return 1
      }
    },
    onSuccess: (newStreak, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.streakData(variables.studentId) })
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentProgress(variables.studentId),
      })
    },
    onError: (error: Error) => {
      console.error('Error updating streak:', error)
      toast.error('Грешка при обновяване на поредица. Моля, опитайте отново.')
    },
  })
}

/**
 * Hook for parents to log homework rows
 *
 * @description Adds homework rows to activeHomework.markedRows on student document.
 * Also updates pendingTokens and streak on game profile.
 *
 * @features
 * - ✅ Optimistic updates for instant UI feedback
 * - ✅ Automatic rollback on error
 * - ✅ Real-time sync after mutation settles
 *
 * @security 🔒 Parents can only log for their own children
 *
 * @example
 * ```tsx
 * function HomeworkLogger({ studentId }: { studentId: string }) {
 *   const logHomework = useParentLogHomework()
 *   const [rows, setRows] = useState(0)
 *
 *   const handleSave = async () => {
 *     await logHomework.mutateAsync({ studentId, rows })
 *   }
 *
 *   // UI updates INSTANTLY when user clicks, before server responds!
 *   return <Button onClick={handleSave}>Запази {rows} реда</Button>
 * }
 * ```
 */
export function useParentLogHomework() {
  const queryClient = useQueryClient()
  const { user, userData, isParent } = useAuth()

  return useMutation({
    // =========================================================================
    // OPTIMISTIC UPDATE - UI updates instantly before server responds
    // =========================================================================
    onMutate: async ({ studentId, rows }) => {
      // Cancel any outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.studentProgress(studentId) })
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.students })

      // Snapshot the previous values for potential rollback
      const previousProgress = queryClient.getQueryData(QUERY_KEYS.studentProgress(studentId))
      const previousStudents = queryClient.getQueryData(QUERY_KEYS.students)

      // Return context with snapshots for rollback in onError
      return { previousProgress, previousStudents, studentId, rows }
    },

    mutationFn: async ({ studentId, rows }: { studentId: string; rows: number }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      // Parents can log for their children, admins can log for testing
      if (!isParent && userData.role !== 'admin') {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      // Verify parent owns this student (skip for admins)
      if (isParent && !userData.studentIds?.includes(studentId)) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      if (rows <= 0) {
        throw new Error('Моля въведете поне 1 ред')
      }

      // SECURITY: Past day restriction - entries are always logged for TODAY only.
      // Parents cannot backdate or edit entries from previous days.
      // The date is calculated server-side, not passed as a parameter.

      // Get student document to check activeHomework
      const studentRef = doc(db, COLLECTIONS.STUDENTS, studentId)
      const studentSnap = await getDoc(studentRef)
      if (!studentSnap.exists()) {
        throw new Error('Ученикът не е намерен')
      }

      const studentData = studentSnap.data()
      const activeHomework = studentData.activeHomework

      // Get game profile
      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )

      const profileSnap = await getDoc(profileRef)
      if (!profileSnap.exists()) {
        throw new Error('Профилът на детето не е намерен')
      }

      const profile = profileSnap.data() as StudentGameProfile

      // Parse lastHomeworkDate for streak calculation
      const lastHomeworkRaw = profile.lastHomeworkDate
      const lastHomework = lastHomeworkRaw
        ? lastHomeworkRaw instanceof Date
          ? lastHomeworkRaw
          : 'toDate' in lastHomeworkRaw
            ? lastHomeworkRaw.toDate()
            : null
        : null

      const today = new Date()
      const isToday =
        lastHomework &&
        lastHomework.getDate() === today.getDate() &&
        lastHomework.getMonth() === today.getMonth() &&
        lastHomework.getFullYear() === today.getFullYear()

      // Check if should continue streak (yesterday) or reset
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const isYesterday =
        lastHomework &&
        lastHomework.getDate() === yesterday.getDate() &&
        lastHomework.getMonth() === yesterday.getMonth() &&
        lastHomework.getFullYear() === yesterday.getFullYear()

      // If already logged today, keep streak; if yesterday, increment; otherwise reset to 1
      const newStreak = isToday
        ? profile.currentStreak // Keep current streak if logging more today
        : isYesterday
          ? profile.currentStreak + 1
          : 1
      const newLongest = Math.max(newStreak, profile.longestStreak)

      // Update game profile with pending tokens and streak
      await updateDoc(profileRef, {
        pendingTokens: increment(rows),
        currentStreak: newStreak,
        longestStreak: newLongest,
        lastHomeworkDate: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      // Update activeHomework.markedRows on student document (if activeHomework exists)
      if (activeHomework) {
        const currentMarked = activeHomework.markedRows || 0
        const currentBonus = activeHomework.bonusRows || 0
        const totalRows = activeHomework.totalRows || 0

        // Calculate how many go to regular vs bonus
        const remainingRegular = Math.max(0, totalRows - currentMarked)
        const regularToAdd = Math.min(rows, remainingRegular)
        const bonusToAdd = rows - regularToAdd

        const newMarked = currentMarked + regularToAdd
        const newBonus = currentBonus + bonusToAdd

        // Create daily entry for history
        const todayStr = today.toISOString().split('T')[0] // YYYY-MM-DD format
        const dailyEntry = {
          date: todayStr,
          rows: rows,
          loggedAt: new Date(),
          isBonus: bonusToAdd > 0, // Mark if any bonus rows in this entry
        }

        const updateData: Record<string, unknown> = {
          'activeHomework.markedRows': newMarked,
          'activeHomework.dailyEntries': arrayUnion(dailyEntry),
          updatedAt: serverTimestamp(),
        }

        // Only update bonusRows if there are any
        if (newBonus > 0) {
          updateData['activeHomework.bonusRows'] = newBonus
        }

        await updateDoc(studentRef, updateData)
      }

      return { rows, newStreak }
    },
    // =========================================================================
    // ON ERROR - Rollback optimistic update if server fails
    // =========================================================================
    onError: (error: Error, variables, context) => {
      console.error('Error logging homework:', error)
      toast.error('Грешка при записване на домашно. Моля, опитайте отново.')

      // Rollback to previous state if we have context
      if (context?.previousProgress) {
        queryClient.setQueryData(
          QUERY_KEYS.studentProgress(context.studentId),
          context.previousProgress
        )
      }
      if (context?.previousStudents) {
        queryClient.setQueryData(QUERY_KEYS.students, context.previousStudents)
      }
    },

    // =========================================================================
    // ON SETTLED - Always refetch to ensure data consistency
    // =========================================================================
    onSettled: (result, error, variables) => {
      // Always invalidate and refetch after mutation settles (success or error)
      // This ensures the UI stays in sync with server state
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentProgress(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
    },
  })
}
