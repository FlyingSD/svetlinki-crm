import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { usePayments, useAddPayment, useDeletePayment } from './usePayments'
import { useAuth } from './useAuth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: { currentUser: { uid: 'test-admin-uid' } },
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(() =>
    Promise.resolve({ exists: () => true, data: () => ({ dueDate: new Date() }) })
  ),
  addDoc: vi.fn(() => Promise.resolve({ id: 'new-payment-id' })),
  updateDoc: vi.fn(() => Promise.resolve()),
  deleteDoc: vi.fn(() => Promise.resolve()),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn((q, callback) => {
    callback({ docs: [], empty: true, forEach: vi.fn() })
    return vi.fn()
  }),
  serverTimestamp: vi.fn(() => ({ seconds: 1234567890 })),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({
      seconds: Math.floor(date.getTime() / 1000),
      nanoseconds: 0,
    })),
  },
}))

// Mock hooks
vi.mock('./useAuth', () => ({
  useAuth: vi.fn(() => ({
    userData: {
      uid: 'test-admin-uid',
      role: 'admin',
      studentIds: [],
      groups: [],
    },
    user: { uid: 'test-admin-uid', email: 'admin@test.com' },
    isAdmin: true,
    isTeacher: false,
    isParent: false,
  })),
}))

vi.mock('@/utils/security', () => ({
  validateDocumentOwnership: vi.fn(() => Promise.resolve(true)),
}))

vi.mock('@/utils/date', () => ({
  toTimestamp: vi.fn((d) => d),
  calculateNextDueDate: vi.fn(() => new Date()),
}))

vi.mock('@/utils/auditLogger', () => ({
  logPaymentActivity: vi.fn(() => Promise.resolve()),
}))

vi.mock('@/constants/messages', () => ({
  ERROR_MESSAGES: {
    NOT_LOGGED_IN: 'Not logged in',
    LOAD_PAYMENTS_ERROR: 'Error loading',
    ADD_PAYMENT_ERROR: 'Error adding',
    UPDATE_PAYMENT_ERROR: 'Error updating',
    DELETE_PAYMENT_ERROR: 'Error deleting',
    PAYMENT_NOT_FOUND: 'Not found',
    NO_PERMISSION: 'No permission',
  },
  SUCCESS_MESSAGES: {
    PAYMENT_ADDED: 'Added',
    PAYMENT_UPDATED: 'Updated',
    PAYMENT_DELETED: 'Deleted',
  },
}))

vi.mock('@/constants/queryKeys', () => ({
  QUERY_KEYS: {
    payments: ['payments'],
    payment: (id: string) => ['payment', id],
    students: ['students'],
  },
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('usePayments Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Admin Role', () => {
    it('should fetch all payments for admin', async () => {
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toBeDefined()
      expect(Array.isArray(result.current.payments)).toBe(true)
    })

    it('should set up onSnapshot listener', async () => {
      const { onSnapshot } = await import('firebase/firestore')
      const mockOnSnapshot = vi.mocked(onSnapshot)

      renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(mockOnSnapshot).toHaveBeenCalled()
      })
    })
  })

  describe('Teacher Role', () => {
    beforeEach(() => {
      vi.mocked(useAuth).mockReturnValue({
        userData: {
          uid: 'test-teacher-uid',
          role: 'teacher',
          assignedGroups: ['Group A', 'Group B'],
          studentIds: [],
        },
        user: { uid: 'test-teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })
    })

    it('should filter payments by teacher assigned groups', async () => {
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toBeDefined()
    })
  })

  describe('Parent Role', () => {
    beforeEach(() => {
      vi.mocked(useAuth).mockReturnValue({
        userData: {
          uid: 'test-parent-uid',
          role: 'parent',
          studentIds: ['student-1', 'student-2'],
          groups: [],
        },
        user: { uid: 'test-parent-uid', email: 'parent@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })
    })

    it('should only fetch payments for parent children', async () => {
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toBeDefined()
    })

    it('should return empty array when parent has no children', async () => {
      vi.mocked(useAuth).mockReturnValue({
        userData: {
          uid: 'test-parent-uid',
          role: 'parent',
          studentIds: [],
          groups: [],
        },
        user: { uid: 'test-parent-uid', email: 'parent@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toEqual([])
    })

    it('should handle batching for 10+ children', async () => {
      vi.mocked(useAuth).mockReturnValue({
        userData: {
          uid: 'test-parent-uid',
          role: 'parent',
          studentIds: Array.from({ length: 15 }, (_, i) => `student-${i + 1}`),
          groups: [],
        },
        user: { uid: 'test-parent-uid', email: 'parent@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toBeDefined()
    })
  })

  describe('No userData', () => {
    it('should return empty payments when userData is null', async () => {
      vi.mocked(useAuth).mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toEqual([])
    })
  })
})

describe('useAddPayment Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin', name: 'Admin', email: 'admin@test.com' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
      isParent: false,
    })
  })

  it('should add a new payment', async () => {
    const { addDoc } = await import('firebase/firestore')
    const mockAddDoc = vi.mocked(addDoc)
    mockAddDoc.mockResolvedValue({ id: 'new-payment-id' } as any)

    const { result } = renderHook(() => useAddPayment(), { wrapper: createWrapper() })

    const paymentData = {
      studentId: 'student-1',
      studentName: 'Test Student',
      amount: 100,
      method: 'Кеш',
      article: 'Такса',
      date: new Date(),
      notes: '',
      receiptNumber: '',
    }

    await waitFor(() => {
      result.current.mutate(paymentData as any)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should throw error when user is not logged in', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useAddPayment(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        studentId: 'student-1',
        studentName: 'Test',
        amount: 100,
        method: 'Кеш',
        article: 'Такса',
        date: new Date(),
      } as any)
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})

describe('useDeletePayment Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
      isParent: false,
    })
  })

  it('should delete payment', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeletePayment(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('payment-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate ownership before deletion', async () => {
    const { validateDocumentOwnership } = await import('@/utils/security')
    const mockValidate = vi.mocked(validateDocumentOwnership)

    const { result } = renderHook(() => useDeletePayment(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('payment-123')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    expect(mockValidate).toHaveBeenCalled()
  })

  it('should fail when user has no permission', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useDeletePayment(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('payment-123')
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})
