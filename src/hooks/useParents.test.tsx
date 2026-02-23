import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useAddParent, useUpdateParent, useDeleteParent } from './useParents'
import { useAuth } from './useAuth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// ============================================================================
// MOCK SETUP
// ============================================================================

vi.mock('@/lib/firebase', () => ({
  db: {},
  storage: {},
  auth: { currentUser: { uid: 'test-admin-uid' } },
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('firebase/storage', () => ({
  ref: vi.fn(),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
}))

vi.mock('@/utils/auditLogger', () => ({
  logParentActivity: vi.fn(() => Promise.resolve()),
}))

const mockAddDoc = vi.fn()
const mockUpdateDoc = vi.fn()
const mockDeleteDoc = vi.fn()
const mockGetDoc = vi.fn()
const mockValidateDocumentOwnership = vi.fn()

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(() => Promise.resolve({ docs: [] })),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => ({ _serverTimestamp: true })),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({ toDate: () => date })),
  },
  onSnapshot: vi.fn((_query: unknown, callback: any) => {
    callback({ docs: [], empty: true, forEach: vi.fn() })
    return vi.fn()
  }),
  documentId: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: vi.fn(() => ({
    userData: { uid: 'test-admin-uid', role: 'admin' },
    user: { uid: 'test-admin-uid', email: 'admin@test.com' },
    isAdmin: true,
    isTeacher: false,
    isParent: false,
  })),
}))

vi.mock('@/utils/security', () => ({
  validateDocumentOwnership: (...args: any[]) => mockValidateDocumentOwnership(...args),
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

// ============================================================================
// useAddParent
// ============================================================================

describe('useAddParent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls addDoc with correct fields including createdBy and empty arrays', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-parent-id' })

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Иван Георгиев',
        phone: '+359888123456',
        email: 'ivan@example.com',
        relationship: 'Баща',
        paymentMethod: 'Кеш',
      } as any)
    })

    expect(mockAddDoc).toHaveBeenCalledTimes(1)
    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Иван Георгиев')
    expect(calledData.phone).toBe('+359888123456')
    expect(calledData.createdBy).toBe('test-admin-uid')
    expect(calledData.studentIds).toEqual([])
    expect(calledData.videoUrls).toEqual([])
    expect(calledData.createdAt).toEqual({ _serverTimestamp: true })
  })

  it('converts empty optional strings to null', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-parent-id' })

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Мария',
        phone: '+359888111222',
        phone2: '  ',
        email: '',
        address: '  ',
        city: '',
        companyName: '  ',
        companyVAT: '',
        companyAddress: '  ',
        notes: '',
      } as any)
    })

    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.phone2).toBeNull()
    expect(calledData.email).toBeNull()
    expect(calledData.address).toBeNull()
    expect(calledData.city).toBeNull()
    expect(calledData.companyName).toBeNull()
    expect(calledData.companyVAT).toBeNull()
    expect(calledData.companyAddress).toBeNull()
    expect(calledData.notes).toBeNull()
  })

  it('sets isError on addDoc failure', async () => {
    mockAddDoc.mockRejectedValue(new Error('Write failed'))

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'Fail Parent',
          phone: '+359888000000',
        } as any)
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
  })

  it('throws when user is not logged in', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'No Auth',
          phone: '123',
        } as any)
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockAddDoc).not.toHaveBeenCalled()
  })
})

// ============================================================================
// useUpdateParent
// ============================================================================

describe('useUpdateParent', () => {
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

  it('calls validateDocumentOwnership then updateDoc', async () => {
    mockValidateDocumentOwnership.mockResolvedValue({})
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'parent-123',
        data: { name: 'Updated Name', phone: '+359888999888' },
      })
    })

    expect(mockValidateDocumentOwnership).toHaveBeenCalledTimes(1)
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1)
    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Updated Name')
    expect(calledData.updatedAt).toEqual({ _serverTimestamp: true })
  })

  it('converts empty optional strings to null on update', async () => {
    mockValidateDocumentOwnership.mockResolvedValue({})
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'parent-123',
        data: { email: '  ', notes: '', phone2: '  ' },
      })
    })

    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.email).toBeNull()
    expect(calledData.notes).toBeNull()
    expect(calledData.phone2).toBeNull()
  })

  it('throws when ownership validation fails', async () => {
    mockValidateDocumentOwnership.mockRejectedValue(new Error('Not owner'))

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: 'parent-456',
          data: { name: 'Hacked' },
        })
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockUpdateDoc).not.toHaveBeenCalled()
  })
})

// ============================================================================
// useDeleteParent
// ============================================================================

describe('useDeleteParent', () => {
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

  it('validates ownership then deletes parent', async () => {
    mockValidateDocumentOwnership.mockResolvedValue({
      studentIds: [],
      videoUrls: [],
    })
    mockDeleteDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync('parent-to-delete')
    })

    expect(mockValidateDocumentOwnership).toHaveBeenCalledTimes(1)
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
  })

  it('cascades: removes parentId from linked students', async () => {
    mockValidateDocumentOwnership.mockResolvedValue({
      studentIds: ['student-1', 'student-2'],
      videoUrls: [],
    })
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ parentIds: ['parent-to-delete', 'other-parent'] }),
    })
    mockUpdateDoc.mockResolvedValue(undefined)
    mockDeleteDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync('parent-to-delete')
    })

    // Should update 2 students to remove this parent from their parentIds
    expect(mockUpdateDoc).toHaveBeenCalledTimes(2)
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1)
  })

  it('sets isError when ownership validation fails', async () => {
    mockValidateDocumentOwnership.mockRejectedValue(new Error('Not authorized'))

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync('unauthorized-parent')
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockDeleteDoc).not.toHaveBeenCalled()
  })
})
