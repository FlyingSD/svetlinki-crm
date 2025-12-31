import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  doc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  getDoc,
  updateDoc,
  increment,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '@/constants/messages'
import { createTransactionDescription } from '@/utils/gamification'
import { logStudentActivity } from '@/utils/auditLogger'
import type { TokenTransaction, TokenTransactionFormValues, TokenTransactionType } from '@/types'
import toast from 'react-hot-toast'

// Collection reference
const tokenTransactionsCollection = collection(db, COLLECTIONS.TOKEN_TRANSACTIONS)

/**
 * Hook to get token transactions with real-time updates
 *
 * @description Fetches token transactions from Firestore with RBAC:
 * - **Admins/Teachers**: See all transactions
 * - **Parents**: See only transactions for their children
 *
 * @param options.studentId - Optional filter by student ID
 * @param options.limit - Optional limit for pagination
 *
 * @returns {{transactions: TokenTransaction[], loading: boolean, error: Error | null}}
 *
 * @example
 * ```tsx
 * function TokenHistory({ studentId }: { studentId?: string }) {
 *   const { transactions, loading } = useTokenTransactions({ studentId })
 *
 *   if (loading) return <Spinner />
 *
 *   return transactions.map(tx => (
 *     <div key={tx.id}>
 *       {tx.description}: {tx.amount > 0 ? '+' : ''}{tx.amount}
 *     </div>
 *   ))
 * }
 * ```
 */
export function useTokenTransactions(options?: { studentId?: string; limit?: number }) {
  const { userData, isAdmin, isTeacher, isParent } = useAuth()
  const [transactions, setTransactions] = useState<TokenTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userData) {
      setTransactions([])
      setLoading(false)
      return
    }

    setLoading(true)

    // If specific studentId is provided, filter by it
    if (options?.studentId) {
      const q = query(
        tokenTransactionsCollection,
        where('studentId', '==', options.studentId),
        orderBy('createdAt', 'desc')
      )

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: TokenTransaction[] = []
          snapshot.forEach((doc) => {
            list.push({ id: doc.id, ...doc.data() } as TokenTransaction)
          })
          setTransactions(list)
          setLoading(false)
          setError(null)
        },
        (err) => {
          console.error('Error fetching token transactions:', err)
          setError(err as Error)
          setLoading(false)
          toast.error(ERROR_MESSAGES.LOAD_TOKEN_TRANSACTIONS_ERROR)
        }
      )

      return () => unsubscribe()
    }

    // Parents see only their children's transactions
    if (isParent) {
      const studentIds = userData?.studentIds || []

      if (studentIds.length === 0) {
        setTransactions([])
        setLoading(false)
        return
      }

      // Batch for 10+ items (Firestore IN limit)
      const batchSize = 10
      const batches: string[][] = []
      for (let i = 0; i < studentIds.length; i += batchSize) {
        batches.push(studentIds.slice(i, i + batchSize))
      }

      const unsubscribes: (() => void)[] = []
      const allData = new Map<string, TokenTransaction>()

      batches.forEach((batch) => {
        const q = query(
          tokenTransactionsCollection,
          where('studentId', 'in', batch),
          orderBy('createdAt', 'desc')
        )

        const unsubscribe = onSnapshot(
          q,
          (snapshot) => {
            snapshot.forEach((doc) => {
              allData.set(doc.id, { id: doc.id, ...doc.data() } as TokenTransaction)
            })
            setTransactions(Array.from(allData.values()))
            setLoading(false)
            setError(null)
          },
          (err) => {
            console.error('Error fetching token transactions:', err)
            setError(err as Error)
            setLoading(false)
            toast.error(ERROR_MESSAGES.LOAD_TOKEN_TRANSACTIONS_ERROR)
          }
        )
        unsubscribes.push(unsubscribe)
      })

      return () => unsubscribes.forEach((u) => u())
    }

    // Admin/Teacher - see all
    const q = query(tokenTransactionsCollection, orderBy('createdAt', 'desc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: TokenTransaction[] = []
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as TokenTransaction)
        })
        setTransactions(list)
        setLoading(false)
        setError(null)
      },
      (err) => {
        console.error('Error fetching token transactions:', err)
        setError(err as Error)
        setLoading(false)
        toast.error(ERROR_MESSAGES.LOAD_TOKEN_TRANSACTIONS_ERROR)
      }
    )

    return () => unsubscribe()
  }, [userData, isAdmin, isTeacher, isParent, options?.studentId])

  return { transactions, loading, error }
}

/**
 * Hook to add a token transaction
 *
 * @description Creates a new token transaction and updates the student's balance.
 * Uses a batch write to ensure atomicity.
 *
 * @security 🔒 Only admins and teachers can add token transactions
 *
 * @example
 * ```tsx
 * function AddTokenButton({ studentId }: { studentId: string }) {
 *   const addTransaction = useAddTokenTransaction()
 *
 *   const handleAdd = async () => {
 *     await addTransaction.mutateAsync({
 *       studentId,
 *       studentName: 'John Doe',
 *       type: 'teacher_bonus',
 *       amount: 5,
 *       description: 'Great work today!'
 *     })
 *   }
 *
 *   return <Button onClick={handleAdd}>+5 Tokens</Button>
 * }
 * ```
 */
export function useAddTokenTransaction() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async (data: Omit<TokenTransactionFormValues, 'verifiedBy' | 'verifiedByName'>) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      // Get current student data to calculate new balance
      const studentRef = doc(db, COLLECTIONS.STUDENTS, data.studentId)
      const studentSnap = await getDoc(studentRef)

      if (!studentSnap.exists()) {
        throw new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND)
      }

      // Get current balance from student's game profile
      const gameProfileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        data.studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )
      const gameProfileSnap = await getDoc(gameProfileRef)
      const currentTokens = gameProfileSnap.exists() ? gameProfileSnap.data()?.tokens || 0 : 0
      const newBalance = currentTokens + data.amount

      // Use batch for atomic operation
      const batch = writeBatch(db)

      // Create transaction document
      const transactionRef = doc(collection(db, COLLECTIONS.TOKEN_TRANSACTIONS))
      batch.set(transactionRef, {
        ...data,
        balance: newBalance,
        verifiedBy: user.uid,
        verifiedByName: userData.name || userData.email,
        createdAt: serverTimestamp(),
      })

      // Update student's game profile
      if (gameProfileSnap.exists()) {
        batch.update(gameProfileRef, {
          tokens: increment(data.amount),
          totalEarned: data.amount > 0 ? increment(data.amount) : increment(0),
          totalSpent: data.amount < 0 ? increment(Math.abs(data.amount)) : increment(0),
          updatedAt: serverTimestamp(),
        })
      }

      await batch.commit()

      // Audit log
      void logStudentActivity(
        'create',
        transactionRef.id,
        `Token ${data.amount > 0 ? '+' : ''}${data.amount}`,
        user.uid,
        userData.name || userData.email || '',
        { studentId: data.studentId, type: data.type, amount: data.amount }
      )

      return transactionRef.id
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.tokenTransactionsByStudent(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })

      if (variables.amount > 0) {
        toast.success(SUCCESS_MESSAGES.TOKENS_ADDED(variables.amount))
      } else {
        toast.success(SUCCESS_MESSAGES.TOKENS_SPENT(Math.abs(variables.amount)))
      }
    },
    onError: (error: Error) => {
      console.error('Error adding token transaction:', error)
      toast.error(ERROR_MESSAGES.ADD_TOKEN_TRANSACTION_ERROR)
    },
  })
}

/**
 * Hook to award tokens for homework completion
 *
 * @description Creates a homework-related token transaction with proper description.
 *
 * @security 🔒 Only admins and teachers can award tokens
 */
export function useAwardHomeworkTokens() {
  const addTransaction = useAddTokenTransaction()

  return useMutation({
    mutationFn: async ({
      studentId,
      studentName,
      homeworkId,
      homeworkTitle,
      tokensEarned,
      streakBonus = 0,
    }: {
      studentId: string
      studentName: string
      homeworkId: string
      homeworkTitle: string
      tokensEarned: number
      streakBonus?: number
    }) => {
      // Add base homework tokens
      await addTransaction.mutateAsync({
        studentId,
        studentName,
        type: 'homework_row_completed' as TokenTransactionType,
        amount: tokensEarned,
        description: createTransactionDescription('homework_row_completed', { homeworkTitle }),
        relatedHomeworkId: homeworkId,
      })

      // Add streak bonus if applicable
      if (streakBonus > 0) {
        await addTransaction.mutateAsync({
          studentId,
          studentName,
          type: 'streak_bonus' as TokenTransactionType,
          amount: streakBonus,
          description: createTransactionDescription('streak_bonus'),
          relatedHomeworkId: homeworkId,
        })
      }
    },
  })
}

/**
 * Hook to spend tokens from the shop
 *
 * @description Creates a reward_purchase transaction and deducts tokens.
 * Validates that student has enough tokens before spending.
 *
 * @security 🔒 Only admins and teachers can spend tokens (not parents!)
 *
 * @example
 * ```tsx
 * function ShopItem({ studentId, item }: Props) {
 *   const spendTokens = useSpendTokens()
 *
 *   const handlePurchase = async () => {
 *     await spendTokens.mutateAsync({
 *       studentId,
 *       studentName: 'John Doe',
 *       amount: item.price,
 *       itemName: item.name
 *     })
 *   }
 *
 *   return <Button onClick={handlePurchase}>Купи за {item.price} 🪙</Button>
 * }
 * ```
 */
export function useSpendTokens() {
  const queryClient = useQueryClient()
  const { user, userData, isAdmin, isTeacher } = useAuth()

  return useMutation({
    mutationFn: async ({
      studentId,
      studentName,
      amount,
      itemName,
      shopItemId,
    }: {
      studentId: string
      studentName: string
      amount: number // Positive number (will be converted to negative)
      itemName: string
      shopItemId?: string
    }) => {
      if (!user || !userData) {
        throw new Error(ERROR_MESSAGES.NOT_LOGGED_IN)
      }

      // SECURITY: Only teachers and admins can spend tokens (not parents!)
      if (!isAdmin && !isTeacher) {
        throw new Error(ERROR_MESSAGES.NO_PERMISSION)
      }

      if (amount <= 0) {
        throw new Error('Сумата трябва да е положително число')
      }

      // Get current balance from student's game profile
      const gameProfileRef = doc(
        db,
        COLLECTIONS.STUDENTS,
        studentId,
        SUBCOLLECTIONS.GAME_PROFILE,
        'default'
      )
      const gameProfileSnap = await getDoc(gameProfileRef)

      if (!gameProfileSnap.exists()) {
        throw new Error('Профилът на ученика не е намерен')
      }

      const currentTokens = gameProfileSnap.data()?.tokens || 0

      // Validate sufficient balance
      if (currentTokens < amount) {
        throw new Error(`Недостатъчни токени! Налични: ${currentTokens}, Нужни: ${amount}`)
      }

      const newBalance = currentTokens - amount

      // Use batch for atomic operation
      const batch = writeBatch(db)

      // Create transaction document (negative amount for spending)
      const transactionRef = doc(collection(db, COLLECTIONS.TOKEN_TRANSACTIONS))
      const transactionData: Record<string, unknown> = {
        studentId,
        studentName,
        type: 'reward_purchase' as TokenTransactionType,
        amount: -amount, // Negative for spending
        balance: newBalance,
        description: `Награда: ${itemName}`,
        verifiedBy: user.uid,
        verifiedByName: userData.name || userData.email,
        createdAt: serverTimestamp(),
      }
      // Only add relatedShopItemId if it has a value (Firebase doesn't accept undefined)
      if (shopItemId) {
        transactionData.relatedShopItemId = shopItemId
      }
      batch.set(transactionRef, transactionData)

      // Update student's game profile
      batch.update(gameProfileRef, {
        tokens: increment(-amount),
        totalSpent: increment(amount),
        updatedAt: serverTimestamp(),
      })

      await batch.commit()

      // Audit log
      void logStudentActivity(
        'create',
        transactionRef.id,
        `Shop purchase: -${amount} tokens for ${itemName}`,
        user.uid,
        userData.name || userData.email || '',
        { studentId, itemName, amount, shopItemId }
      )

      return transactionRef.id
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.tokenTransactionsByStudent(variables.studentId),
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })

      toast.success(
        `${variables.studentName} похарчи ${variables.amount} токена за ${variables.itemName}! 🎁`
      )
    },
    onError: (error: Error) => {
      console.error('Error spending tokens:', error)
      toast.error(error.message || ERROR_MESSAGES.ADD_TOKEN_TRANSACTION_ERROR)
    },
  })
}
