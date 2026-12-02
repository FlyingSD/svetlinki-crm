/**
 * GDPR Deletion Requests — CRUD hooks за заявки за изтриване на данни
 */

import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { QUERY_KEYS } from '@/constants/queryKeys'
import type { DeletionRequest } from '@/types'
import toast from 'react-hot-toast'

const deletionRequestsRef = collection(db, COLLECTIONS.DELETION_REQUESTS)

/**
 * Hook за pending заявки — admin dashboard
 */
export function usePendingDeletionRequests() {
  const [requests, setRequests] = useState<DeletionRequest[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(
      deletionRequestsRef,
      where('status', '==', 'pending'),
      orderBy('requestedAt', 'desc')
    )

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as DeletionRequest)
        setRequests(data)
        setLoading(false)
      },
      () => {
        setLoading(false)
      }
    )

    return unsubscribe
  }, [])

  return { requests, loading }
}

/**
 * Hook за заявки на конкретен родител
 */
export function useMyDeletionRequests(parentId: string | undefined) {
  const [requests, setRequests] = useState<DeletionRequest[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!parentId) {
      setLoading(false)
      return
    }

    const q = query(
      deletionRequestsRef,
      where('parentId', '==', parentId),
      orderBy('requestedAt', 'desc')
    )

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as DeletionRequest)
        setRequests(data)
        setLoading(false)
      },
      () => {
        setLoading(false)
      }
    )

    return unsubscribe
  }, [parentId])

  return { requests, loading }
}

/**
 * Родител създава заявка за изтриване
 */
export function useRequestDeletion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: {
      parentId: string
      parentName: string
      parentEmail: string
      studentId: string
      studentName: string
    }) => {
      await addDoc(deletionRequestsRef, {
        ...params,
        status: 'pending',
        requestedAt: serverTimestamp(),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deletionRequests })
      toast.success('Заявката за изтриване е изпратена')
    },
    onError: () => {
      toast.error('Грешка при изпращане на заявката')
    },
  })
}

/**
 * Админ обработва заявка (approve/reject)
 */
export function useProcessDeletionRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: {
      requestId: string
      action: 'approved' | 'rejected'
      processedBy: string
      rejectionReason?: string
    }) => {
      const requestRef = doc(db, COLLECTIONS.DELETION_REQUESTS, params.requestId)
      await updateDoc(requestRef, {
        status: params.action,
        processedAt: serverTimestamp(),
        processedBy: params.processedBy,
        ...(params.rejectionReason && { rejectionReason: params.rejectionReason }),
      })
    },
    onSuccess: (_, params) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deletionRequests })
      if (params.action === 'rejected') {
        toast.success('Заявката е отхвърлена')
      }
    },
    onError: () => {
      toast.error('Грешка при обработка на заявката')
    },
  })
}
