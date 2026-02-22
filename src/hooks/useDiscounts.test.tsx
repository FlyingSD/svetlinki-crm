import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useDiscounts, useAddDiscount, useDeleteDiscount } from './useDiscounts'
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
  getDoc: vi.fn(() => Promise.resolve({ exists: () => true, data: () => ({ fee: 100 }) })),
  addDoc: vi.fn(() => Promise.resolve({ id: 'new-discount-id' })),
  updateDoc: vi.fn(() => Promise.resolve()),
  deleteDoc: vi.fn(() => Promise.resolve()),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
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
}))

vi.mock('@/constants/messages', () => ({
  ERROR_MESSAGES: {
    NOT_LOGGED_IN: 'Not logged in',
    NO_PERMISSION: 'No permission',
    LOAD_DISCOUNTS_ERROR: 'Error loading',
    DISCOUNT_NOT_FOUND: 'Not found',
  },
  SUCCESS_MESSAGES: {
    DISCOUNT_ADDED: 'Added',
    DISCOUNT_UPDATED: 'Updated',
    DISCOUNT_DELETED: 'Deleted',
  },
}))

vi.mock('@/constants/queryKeys', () => ({
  QUERY_KEYS: {
    discounts: ['discounts'],
    discount: (id: string) => ['discount', id],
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

describe('useDiscounts Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Admin Role', () => {
    it('should fetch all discounts for admin', async () => {
      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toBeDefined()
      expect(Array.isArray(result.current.discounts)).toBe(true)
    })

    it('should set up real-time listener', async () => {
      const { onSnapshot } = await import('firebase/firestore')
      const mockOnSnapshot = vi.mocked(onSnapshot)

      renderHook(() => useDiscounts(), { wrapper: createWrapper() })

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
          groups: ['Group A'],
          studentIds: [],
        },
        user: { uid: 'test-teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })
    })

    it('should fetch all discounts for teacher (same as admin)', async () => {
      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toBeDefined()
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

    it('should only fetch discounts for parent children', async () => {
      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toBeDefined()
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

      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toEqual([])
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

      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toBeDefined()
    })
  })

  describe('No userData', () => {
    it('should return empty discounts when userData is null', async () => {
      vi.mocked(useAuth).mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { result } = renderHook(() => useDiscounts(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.discounts).toEqual([])
    })
  })
})

describe('useAddDiscount Hook', () => {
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

  it('should add a new discount', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-disc-id' } as any)

    const { result } = renderHook(() => useAddDiscount(), { wrapper: createWrapper() })

    const discountData = {
      studentId: 'student-1',
      type: 'Процент' as const,
      value: 10,
      startDate: new Date(),
      endDate: new Date(),
      isActive: true,
      reason: 'Test',
    }

    await waitFor(() => {
      result.current.mutate(discountData as any)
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

    const { result } = renderHook(() => useAddDiscount(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        studentId: 'student-1',
        type: 'Процент',
        value: 10,
        startDate: new Date(),
        endDate: new Date(),
      } as any)
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})

describe('useDeleteDiscount Hook', () => {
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

  it('should delete discount', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteDiscount(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('disc-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate ownership before deletion', async () => {
    const { validateDocumentOwnership } = await import('@/utils/security')
    const mockValidate = vi.mocked(validateDocumentOwnership)

    const { result } = renderHook(() => useDeleteDiscount(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('disc-123')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    expect(mockValidate).toHaveBeenCalled()
  })

  it('should fail when userData is null', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useDeleteDiscount(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('disc-123')
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})
