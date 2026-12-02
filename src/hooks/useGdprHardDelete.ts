/**
 * GDPR Hard Delete Hook — вика Cloud Function за каскадно изтриване
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { httpsCallable } from 'firebase/functions'
import { functions } from '@/lib/firebase'
import { QUERY_KEYS } from '@/constants/queryKeys'
import type { GdprDeleteResult } from '@/types'
import toast from 'react-hot-toast'

interface GdprDeleteParams {
  studentId: string
  reason?: string
  deletionRequestId?: string
}

export function useGdprHardDelete() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: GdprDeleteParams) => {
      const gdprHardDeleteStudent = httpsCallable<GdprDeleteParams, GdprDeleteResult>(
        functions,
        'gdprHardDeleteStudent'
      )
      const result = await gdprHardDeleteStudent(params)
      return result.data
    },
    onSuccess: (data) => {
      // Invalidate all affected caches
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.students })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.payments })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.attendance })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.homework })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.grades })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.discounts })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoices })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.parents })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenTransactions })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.deletionRequests })

      if (data.errors.length > 0) {
        toast.success(`Данните са изтрити с ${data.errors.length} предупреждения`)
      } else {
        toast.success('Данните са изтрити окончателно (GDPR)')
      }
    },
    onError: (error: Error) => {
      toast.error(`Грешка при GDPR изтриване: ${error.message}`)
    },
  })
}
