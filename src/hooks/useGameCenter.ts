/**
 * GameCenter Hook - Combines all gamification functionality
 *
 * This is the main hook for the GameCenter (Teacher Dashboard).
 * It provides a unified interface for:
 * - Viewing pending homework verifications
 * - Verifying homework and awarding tokens
 * - Managing the reward shop
 * - Viewing leaderboards
 */

import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  increment,
  addDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import {
  calculateStreakBonus,
  calculateStreakStatus,
  createTransactionDescription,
  validatePurchase,
  isReadyForExam,
} from '@/utils/gamification'
import { useGameSettings } from './useGameSettings'
import { logStudentActivity } from '@/utils/auditLogger'
import type { StudentGameProfile, ShopItem, LeaderboardEntry } from '@/types'
import toast from 'react-hot-toast'

// ============================================================================
// LEADERBOARD
// ============================================================================

/**
 * Hook to get the leaderboard
 *
 * @description Fetches top students by tokens for the leaderboard.
 *
 * @param options.limit - Number of entries to show (default: 10)
 *
 * @example
 * ```tsx
 * function Leaderboard() {
 *   const { entries, loading } = useLeaderboard({ limit: 10 })
 *
 *   return (
 *     <ol>
 *       {entries.map(entry => (
 *         <li key={entry.studentId}>
 *           #{entry.rank} {entry.studentName} - {entry.tokens} tokens
 *         </li>
 *       ))}
 *     </ol>
 *   )
 * }
 * ```
 */
export function useLeaderboard(options?: { limit?: number }) {
  const { userData } = useAuth()
  const { settings } = useGameSettings()
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const entryLimit = options?.limit ?? 10

  useEffect(() => {
    // Wait for userData and settings to load
    if (!userData) {
      setEntries([])
      setLoading(false)
      return
    }

    // If settings loaded and leaderboard is explicitly disabled, return empty
    // But don't block if settings are still loading (null)
    if (settings !== null && !settings?.leaderboardEnabled) {
      setEntries([])
      setLoading(false)
      return
    }

    // If settings are still loading, wait
    if (settings === null) {
      return
    }

    const fetchLeaderboard = async () => {
      try {
        setLoading(true)

        // Get all active students
        // NOTE: Don't use where('isDeleted', '!=', true) - Firestore != operator
        // doesn't return documents where the field doesn't exist!
        const studentsQuery = query(
          collection(db, COLLECTIONS.STUDENTS),
          where('status', '==', 'active')
        )

        const studentsSnapshot = await getDocs(studentsQuery)

        // Filter out soft-deleted students first
        const activeStudents = studentsSnapshot.docs.filter((d) => d.data().isDeleted !== true)

        // Fetch all game profiles in parallel (fixes N+1 query)
        const profilePromises = activeStudents.map((studentDoc) => {
          const profileRef = doc(
            db,
            COLLECTIONS.STUDENTS,
            studentDoc.id,
            SUBCOLLECTIONS.GAME_PROFILE,
            'default'
          )
          return getDoc(profileRef).then((snap) => ({ studentDoc, snap }))
        })

        const profileResults = await Promise.all(profilePromises)

        const leaderboardData: LeaderboardEntry[] = []
        for (const { studentDoc, snap: profileSnap } of profileResults) {
          if (profileSnap.exists()) {
            const studentData = studentDoc.data()
            const profileData = profileSnap.data() as StudentGameProfile
            leaderboardData.push({
              rank: 0, // Will be set after sorting
              studentId: studentDoc.id,
              studentName: studentData.name,
              tokens: profileData.tokens || 0, // Current balance
              totalEarned: profileData.totalEarned || 0, // Lifetime earned - for ranking
              level: profileData.currentLevel || 1,
              streak: profileData.currentStreak || 0,
              isCurrentUser: userData.studentIds?.includes(studentDoc.id) || false,
              isReadyForExam: isReadyForExam(profileData),
            })
          }
        }

        // Sort by totalEarned (descending) - not current tokens!
        // This way spending tokens doesn't hurt your ranking
        leaderboardData.sort((a, b) => b.totalEarned - a.totalEarned)

        // Assign ranks
        leaderboardData.forEach((entry, index) => {
          entry.rank = index + 1
        })

        // Limit results
        setEntries(leaderboardData.slice(0, entryLimit))
        setError(null)
      } catch (err) {
        console.error('Error fetching leaderboard:', err)
        setError(err as Error)
        toast.error(ERROR_MESSAGES.LOAD_LEADERBOARD_ERROR)
      } finally {
        setLoading(false)
      }
    }

    void fetchLeaderboard()
  }, [userData, settings?.leaderboardEnabled, entryLimit])

  return { entries, loading, error }
}

// ============================================================================
// REWARD SHOP
// ============================================================================

/**
 * Hook to get shop items
 *
 * @description Fetches available rewards from the shop.
 *
 * @example
 * ```tsx
 * function RewardShop() {
 *   const { items, loading } = useShopItems()
 *
 *   return items.map(item => (
 *     <ShopItemCard key={item.id} item={item} />
 *   ))
 * }
 * ```
 */
export function useShopItems() {
  const { userData } = useAuth()
  const { settings } = useGameSettings()
  const [items, setItems] = useState<ShopItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userData || !settings?.shopEnabled) {
      setItems([])
      setLoading(false)
      return
    }

    const shopCollection = collection(
      db,
      COLLECTIONS.GAME_SETTINGS,
      'default',
      SUBCOLLECTIONS.SHOP_ITEMS
    )

    const q = query(shopCollection, where('isActive', '==', true), orderBy('sortOrder', 'asc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ShopItem[] = []
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as ShopItem)
        })
        setItems(list)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching shop items:', err)
        setError(err as Error)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [userData, settings?.shopEnabled])

  return { items, loading, error }
}

/**
 * Hook to purchase a reward
 *
 * @description Handles the purchase flow:
 * 1. Validates sufficient tokens
 * 2. Deducts tokens from student
 * 3. Creates transaction record
 * 4. Updates stock (if applicable)
 *
 * @security 🔒 Parents can purchase for their children, admins for anyone
 *
 * @example
 * ```tsx
 * function BuyButton({ item, studentId }: { item: ShopItem; studentId: string }) {
 *   const purchase = usePurchaseReward()
 *
 *   const handleBuy = async () => {
 *     await purchase.mutateAsync({
 *       studentId,
 *       studentName: 'John Doe',
 *       itemId: item.id,
 *       itemName: item.name,
 *       price: item.price
 *     })
 *   }
 *
 *   return (
 *     <Button onClick={handleBuy} disabled={purchase.isPending}>
 *       Buy for {item.price} tokens
 *     </Button>
 *   )
 * }
 * ```
 */
export function usePurchaseReward() {
  const queryClient = useQueryClient()
  const { user, userData, isParent } = useAuth()

  return useMutation({
    mutationFn: async ({
      studentId,
      studentName,
      itemId,
      itemName,
      price,
    }: {
      studentId: string
      studentName: string
      itemId: string
      itemName: string
      price: number
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      // Security: Parents can only purchase for their children
      if (isParent && !userData.studentIds?.includes(studentId)) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      // Get current balance
      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )
      const profileSnap = await getDoc(profileRef)

      if (!profileSnap.exists()) {
        throw new Error('Game profile not found')
      }

      const currentTokens = profileSnap.data()?.tokens || 0

      // Get shop item for stock check
      const itemRef = doc(
        db,
        COLLECTIONS.GAME_SETTINGS,
        'default',
        SUBCOLLECTIONS.SHOP_ITEMS,
        itemId
      )
      const itemSnap = await getDoc(itemRef)

      if (!itemSnap.exists()) {
        throw new Error(ERROR_MESSAGES.REWARD_NOT_AVAILABLE)
      }

      const itemData = itemSnap.data() as ShopItem

      // Validate purchase
      const validation = validatePurchase(currentTokens, price, itemData.stock)
      if (!validation.canPurchase) {
        throw new Error(validation.reason || ERROR_MESSAGES.INSUFFICIENT_TOKENS)
      }

      const batch = writeBatch(db)

      // 1. Deduct tokens from profile
      batch.update(profileRef, {
        tokens: increment(-price),
        totalSpent: increment(price),
        updatedAt: serverTimestamp(),
      })

      // 2. Create transaction record
      const transactionRef = doc(collection(db, COLLECTIONS.TOKEN_TRANSACTIONS))
      batch.set(transactionRef, {
        studentId,
        studentName,
        type: 'reward_purchase',
        amount: -price,
        balance: currentTokens - price,
        description: createTransactionDescription('reward_purchase', { rewardName: itemName }),
        relatedShopItemId: itemId,
        createdAt: serverTimestamp(),
      })

      // 3. Update stock if applicable
      if (itemData.stock !== undefined) {
        batch.update(itemRef, {
          stock: increment(-1),
          updatedAt: serverTimestamp(),
        })
      }

      await batch.commit()

      // Audit log
      await logStudentActivity(
        'create',
        transactionRef.id,
        `Reward purchased: ${itemName}`,
        user.uid,
        userData.name || userData.email || '',
        { studentId, itemId, price }
      )

      return transactionRef.id
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentProgress(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.shopItems })
      toast.success(SUCCESS_MESSAGES.REWARD_PURCHASED)
    },
    onError: (error: Error) => {
      console.error('Error purchasing reward:', error)
      toast.error(ERROR_MESSAGES.PURCHASE_REWARD_ERROR)
    },
  })
}

/**
 * Hook to add a shop item (admin only)
 *
 * @security 🔒 Only admins can add shop items
 */
export function useAddShopItem() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async (data: Omit<ShopItem, 'id' | 'createdAt' | 'updatedAt'>) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const shopCollection = collection(
        db,
        COLLECTIONS.GAME_SETTINGS,
        'default',
        SUBCOLLECTIONS.SHOP_ITEMS
      )

      const docRef = await addDoc(shopCollection, {
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      return docRef.id
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.shopItems })
      toast.success(SUCCESS_MESSAGES.SHOP_ITEM_ADDED)
    },
    onError: (error: Error) => {
      console.error('Error adding shop item:', error)
      toast.error(ERROR_MESSAGES.ADD_SHOP_ITEM_ERROR)
    },
  })
}

/**
 * Hook to update a shop item (admin only)
 *
 * @security 🔒 Only admins can update shop items
 */
export function useUpdateShopItem() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin } = useAuth()

  return useMutation({
    mutationFn: async ({
      itemId,
      data,
    }: {
      itemId: string
      data: Partial<Omit<ShopItem, 'id' | 'createdAt'>>
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const itemRef = doc(
        db,
        COLLECTIONS.GAME_SETTINGS,
        'default',
        SUBCOLLECTIONS.SHOP_ITEMS,
        itemId
      )

      await updateDoc(itemRef, {
        ...data,
        updatedAt: serverTimestamp(),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.shopItems })
      toast.success(SUCCESS_MESSAGES.SHOP_ITEM_UPDATED)
    },
    onError: (error: Error) => {
      console.error('Error updating shop item:', error)
      toast.error('Грешка при обновяване на награда. Моля, опитайте отново.')
    },
  })
}

// ============================================================================
// COMPLETE VERIFICATION FLOW
// ============================================================================

/**
 * Hook for complete homework verification with token awarding
 *
 * @description Handles the full verification flow:
 * 1. Marks rows as verified
 * 2. Calculates streak bonus
 * 3. Awards tokens to student
 * 4. Creates transaction records
 * 5. Updates streak
 *
 * @security 🔒 Only admins and teachers can verify
 *
 * @example
 * ```tsx
 * function VerifyButton({ rows, studentId }: Props) {
 *   const verify = useCompleteVerification()
 *
 *   const handleVerify = async () => {
 *     await verify.mutateAsync({
 *       studentId,
 *       studentName: 'John Doe',
 *       rowsToVerify: rows.map(r => ({
 *         homeworkId: r.homeworkId,
 *         rowId: r.id
 *       }))
 *     })
 *   }
 *
 *   return <Button onClick={handleVerify}>Verify All</Button>
 * }
 * ```
 */
export function useCompleteVerification() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()
  const { settings } = useGameSettings()

  return useMutation({
    mutationFn: async ({
      studentId,
      studentName,
      rowsToVerify,
    }: {
      studentId: string
      studentName: string
      rowsToVerify: { homeworkId: string; rowId: string; description?: string }[]
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      const tokensPerRow = settings?.tokensPerHomeworkRow || 1
      const totalRowTokens = rowsToVerify.length * tokensPerRow

      // Get student's game profile for streak calculation
      const profileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )
      const profileSnap = await getDoc(profileRef)

      let currentStreak = 0
      let shouldIncrementStreak = true
      let streakBonus = 0

      if (profileSnap.exists()) {
        const profileData = profileSnap.data() as StudentGameProfile
        const lastDate = profileData.lastHomeworkDate
          ? (profileData.lastHomeworkDate as any).toDate?.() ||
            new Date(profileData.lastHomeworkDate as any)
          : null

        const streakStatus = calculateStreakStatus(lastDate, profileData.currentStreak || 0)
        currentStreak = streakStatus.currentStreak
        shouldIncrementStreak = streakStatus.shouldIncrement

        if (shouldIncrementStreak) {
          const newStreak = currentStreak + 1
          streakBonus = calculateStreakBonus(newStreak, settings || undefined)
        }
      }

      const totalTokens = totalRowTokens + streakBonus
      const batch = writeBatch(db)

      // 1. Mark rows as verified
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

      // 2. Update student's game profile
      if (profileSnap.exists()) {
        const newStreak = shouldIncrementStreak ? currentStreak + 1 : currentStreak
        batch.update(profileRef, {
          tokens: increment(totalTokens),
          pendingTokens: increment(-totalRowTokens), // If we were tracking pending
          totalEarned: increment(totalTokens),
          currentStreak: newStreak,
          longestStreak:
            newStreak > (profileSnap.data()?.longestStreak || 0)
              ? newStreak
              : profileSnap.data()?.longestStreak,
          lastHomeworkDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      }

      // 3. Create transaction for homework tokens
      const homeworkTxRef = doc(collection(db, COLLECTIONS.TOKEN_TRANSACTIONS))
      batch.set(homeworkTxRef, {
        studentId,
        studentName,
        type: 'homework_row_completed',
        amount: totalRowTokens,
        balance: (profileSnap.data()?.tokens || 0) + totalTokens,
        description: `${rowsToVerify.length} homework rows verified`,
        verifiedBy: user.uid,
        verifiedByName: userData.name || userData.email,
        createdAt: serverTimestamp(),
      })

      // 4. Create transaction for streak bonus if applicable
      if (streakBonus > 0) {
        const streakTxRef = doc(collection(db, COLLECTIONS.TOKEN_TRANSACTIONS))
        batch.set(streakTxRef, {
          studentId,
          studentName,
          type: 'streak_bonus',
          amount: streakBonus,
          balance: (profileSnap.data()?.tokens || 0) + totalTokens,
          description: createTransactionDescription('streak_bonus', {
            streakDays: currentStreak + 1,
          }),
          verifiedBy: user.uid,
          verifiedByName: userData.name || userData.email,
          createdAt: serverTimestamp(),
        })
      }

      await batch.commit()

      return {
        rowsVerified: rowsToVerify.length,
        tokensAwarded: totalRowTokens,
        streakBonus,
        totalTokens,
        newStreak: shouldIncrementStreak ? currentStreak + 1 : currentStreak,
      }
    },
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.homework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.pendingHomework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentProgress(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.streakData(variables.studentId) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.leaderboard })

      toast.success(SUCCESS_MESSAGES.HOMEWORK_VERIFIED)

      if (result.streakBonus > 0) {
        toast.success(SUCCESS_MESSAGES.STREAK_BONUS(result.newStreak, result.streakBonus))
      }
    },
    onError: (error: Error) => {
      console.error('Error completing verification:', error)
      toast.error(ERROR_MESSAGES.VERIFY_HOMEWORK_ERROR)
    },
  })
}
