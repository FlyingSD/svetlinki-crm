import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useAddStudent, useUpdateStudent, useDeleteStudent } from './useStudents'
import { useAuth } from './useAuth'
import { decrementGroupCount } from '@/utils/groupSync'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// ============================================================================
// MOCK SETUP
// ============================================================================

vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: { currentUser: { uid: 'test-admin-uid' } },
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('@/utils/auditLogger', () => ({
  logStudentActivity: vi.fn(() => Promise.resolve()),
}))

vi.mock('@/utils/studentCode', () => ({
  generateStudentCode: vi.fn(() => 'STU20240001'),
}))

vi.mock('@/utils/date', () => ({
  toTimestamp: vi.fn((d: unknown) => d),
}))

vi.mock('@/utils/groupSync', () => ({
  incrementGroupCount: vi.fn(() => Promise.resolve()),
  decrementGroupCount: vi.fn(() => Promise.resolve()),
  updateGroupCountsOnStudentUpdate: vi.fn(() => Promise.resolve()),
}))

vi.mock('@/utils/parentPrefetch', () => ({
  getCachedChildren: vi.fn(() => null),
  updateChildrenCache: vi.fn(),
}))

const mockSyncAllStudentData = vi.fn(() => Promise.resolve())
const mockSyncStudentParentRelationship = vi.fn(() => Promise.resolve())

vi.mock('./useDenormalizedSync', () => ({
  syncAllStudentData: (...args: any[]) => mockSyncAllStudentData(...args),
  syncStudentParentRelationship: (...args: any[]) => mockSyncStudentParentRelationship(...args),
}))

const mockAddDoc = vi.fn()
const mockUpdateDoc = vi.fn()
const mockGetDoc = vi.fn()
const mockValidateDocumentGroupAccess = vi.fn()
const mockValidateDocumentOwnership = vi.fn()

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(() => Promise.resolve({ docs: [] })),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: vi.fn(),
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
    userData: { uid: 'test-admin-uid', role: 'admin', name: 'Admin', email: 'admin@test.com' },
    user: { uid: 'test-admin-uid', email: 'admin@test.com' },
    isAdmin: true,
    isTeacher: false,
    isParent: false,
  })),
}))

vi.mock('@/utils/security', () => ({
  validateDocumentGroupAccess: (...args: any[]) => mockValidateDocumentGroupAccess(...args),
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
// useAddStudent
// ============================================================================

describe('useAddStudent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls addDoc with generated studentCode, createdBy, and timestamps', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' })

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Иван Петров',
        group: 'group-1',
        fee: 160,
        dueDate: new Date('2025-03-01'),
        status: 'active',
        parentIds: [],
      } as any)
    })

    expect(mockAddDoc).toHaveBeenCalledTimes(1)
    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Иван Петров')
    expect(calledData.studentCode).toBe('STU20240001')
    expect(calledData.createdBy).toBe('test-admin-uid')
    expect(calledData.createdAt).toEqual({ _serverTimestamp: true })
    expect(calledData.updatedAt).toEqual({ _serverTimestamp: true })
  })

  it('converts empty group and notes to null', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' })

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Мария',
        group: '  ',
        notes: '',
        fee: 100,
        dueDate: new Date(),
        status: 'active',
        parentIds: [],
      } as any)
    })

    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.group).toBeNull()
    expect(calledData.notes).toBeNull()
  })

  it('syncs parent relationship when parentIds provided', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' })

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Петър',
        group: 'group-1',
        fee: 100,
        dueDate: new Date(),
        status: 'active',
        parentIds: ['parent-1', 'parent-2'],
      } as any)
    })

    expect(mockSyncStudentParentRelationship).toHaveBeenCalledWith(
      'new-student-id',
      [],
      ['parent-1', 'parent-2']
    )
  })

  it('sets isError when addDoc rejects', async () => {
    mockAddDoc.mockRejectedValue(new Error('Firestore write failed'))

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'Fail Student',
          fee: 100,
          dueDate: new Date(),
          status: 'active',
          parentIds: [],
        } as any)
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(result.current.error?.message).toBe('Firestore write failed')
  })

  it('throws when user is not logged in', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'No Auth',
          fee: 100,
          dueDate: new Date(),
          status: 'active',
          parentIds: [],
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
// useUpdateStudent
// ============================================================================

describe('useUpdateStudent', () => {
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

  it('validates group access then calls updateDoc with updatedAt', async () => {
    mockValidateDocumentGroupAccess.mockResolvedValue(undefined)
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'student-123',
        data: { name: 'Updated Name', fee: 200 },
      })
    })

    expect(mockValidateDocumentGroupAccess).toHaveBeenCalledTimes(1)
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1)
    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Updated Name')
    expect(calledData.fee).toBe(200)
    expect(calledData.updatedAt).toEqual({ _serverTimestamp: true })
  })

  it('syncs denormalized data when name changes', async () => {
    mockValidateDocumentGroupAccess.mockResolvedValue(undefined)
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'student-123',
        data: { name: 'New Name' },
      })
    })

    expect(mockSyncAllStudentData).toHaveBeenCalledWith('student-123', 'New Name')
  })

  it('converts empty group and notes to null on update', async () => {
    mockValidateDocumentGroupAccess.mockResolvedValue(undefined)
    mockUpdateDoc.mockResolvedValue(undefined)
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Old Name', group: 'old-group', status: 'active' }),
    })

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'student-123',
        data: { group: '  ', notes: '' },
      })
    })

    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.group).toBeNull()
    expect(calledData.notes).toBeNull()
  })

  it('throws when group access validation fails', async () => {
    mockValidateDocumentGroupAccess.mockRejectedValue(new Error('Not authorized'))

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: 'student-456',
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
// useDeleteStudent
// ============================================================================

describe('useDeleteStudent', () => {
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

  it('soft deletes student with isDeleted, deletedAt, deletedBy fields', async () => {
    mockValidateDocumentOwnership.mockResolvedValue(undefined)
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Иван', group: 'group-1', status: 'active', studentCode: 'STU001' }),
    })
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync('student-to-delete')
    })

    expect(mockValidateDocumentOwnership).toHaveBeenCalledTimes(1)
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1)

    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.isDeleted).toBe(true)
    expect(calledData.deletedAt).toEqual({ _serverTimestamp: true })
    expect(calledData.deletedBy).toBe('test-admin-uid')
    expect(calledData.status).toBe('inactive')
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
  })

  it('decrements group count when deleting active student with group', async () => {
    mockValidateDocumentOwnership.mockResolvedValue(undefined)
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Мария', group: 'group-1', status: 'active' }),
    })
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync('student-123')
    })

    expect(decrementGroupCount).toHaveBeenCalledWith('group-1')
  })

  it('throws when student is already deleted', async () => {
    mockValidateDocumentOwnership.mockResolvedValue(undefined)
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Deleted', isDeleted: true }),
    })

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync('already-deleted')
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockUpdateDoc).not.toHaveBeenCalled()
  })

  it('throws when ownership validation fails', async () => {
    mockValidateDocumentOwnership.mockRejectedValue(new Error('Not authorized'))

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync('unauthorized-student')
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockUpdateDoc).not.toHaveBeenCalled()
  })
})
