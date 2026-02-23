import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useAddGroup, useUpdateGroup, useDeleteGroup } from './useGroups'
import { useAuth } from './useAuth'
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

const mockAddDoc = vi.fn()
const mockUpdateDoc = vi.fn()
const mockDeleteDoc = vi.fn()
const mockGetDoc = vi.fn()
const mockGetDocs = vi.fn()

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  query: vi.fn(),
  orderBy: vi.fn(),
  where: vi.fn(),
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
  })),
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
// useAddGroup
// ============================================================================

describe('useAddGroup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls addDoc with correct data including createdBy and timestamps', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-group-id' })

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Група А1',
        level: 'beginner' as any,
        price: 160,
        priceEUR: 81.79,
        currentStudents: 0,
        status: 'active',
        schedule: [],
      } as any)
    })

    expect(mockAddDoc).toHaveBeenCalledTimes(1)
    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Група А1')
    expect(calledData.price).toBe(160)
    expect(calledData.createdBy).toBe('test-admin-uid')
    expect(calledData.createdAt).toEqual({ _serverTimestamp: true })
    expect(calledData.updatedAt).toEqual({ _serverTimestamp: true })
  })

  it('trims optional string fields and converts empty to null', async () => {
    mockAddDoc.mockResolvedValue({ id: 'new-group-id' })

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        name: 'Група Б',
        description: '  ',
        teacherId: '',
        teacherName: '  ',
        subject: '',
        notes: '  ',
        level: 'beginner' as any,
        price: 100,
        priceEUR: 51.12,
        currentStudents: 0,
        status: 'active',
        schedule: [],
      } as any)
    })

    const calledData = mockAddDoc.mock.calls[0][1]
    expect(calledData.description).toBeNull()
    expect(calledData.teacherId).toBeNull()
    expect(calledData.teacherName).toBeNull()
    expect(calledData.subject).toBeNull()
    expect(calledData.notes).toBeNull()
  })

  it('sets isError when addDoc rejects', async () => {
    mockAddDoc.mockRejectedValue(new Error('Firestore write failed'))

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'Failing Group',
          level: 'beginner' as any,
          price: 100,
          priceEUR: 51.12,
          currentStudents: 0,
          status: 'active',
          schedule: [],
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
    } as any)

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          name: 'No Auth Group',
          level: 'beginner' as any,
          price: 100,
          priceEUR: 51.12,
          currentStudents: 0,
          status: 'active',
          schedule: [],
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
// useUpdateGroup
// ============================================================================

describe('useUpdateGroup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
    })
  })

  it('calls updateDoc with correct id and data', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Old Name', teacherId: 'teacher-1' }),
    })
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'group-123',
        data: { name: 'Updated Name', price: 200 },
      })
    })

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1)
    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.name).toBe('Updated Name')
    expect(calledData.price).toBe(200)
    expect(calledData.updatedAt).toEqual({ _serverTimestamp: true })
  })

  it('strips price/teacherId fields when teacher updates', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'teacher-uid', role: 'teacher' },
      user: { uid: 'teacher-uid', email: 'teacher@test.com' },
      isAdmin: false,
      isTeacher: true,
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Group X', teacherId: 'teacher-uid' }),
    })
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync({
        id: 'group-123',
        data: { name: 'New Name', price: 999, teacherId: 'other-teacher' },
      })
    })

    const calledData = mockUpdateDoc.mock.calls[0][1]
    expect(calledData.name).toBe('New Name')
    // Teacher cannot change price or teacherId
    expect(calledData.price).toBeUndefined()
    expect(calledData.teacherId).toBeUndefined()
  })

  it('throws when teacher tries to edit another teachers group', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'teacher-uid', role: 'teacher' },
      user: { uid: 'teacher-uid', email: 'teacher@test.com' },
      isAdmin: false,
      isTeacher: true,
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Other Group', teacherId: 'other-teacher-uid' }),
    })

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: 'group-456',
          data: { name: 'Hacked Name' },
        })
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockUpdateDoc).not.toHaveBeenCalled()
  })

  it('throws when group does not exist', async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false, data: () => null })

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: 'nonexistent',
          data: { name: 'Ghost' },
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
// useDeleteGroup
// ============================================================================

describe('useDeleteGroup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
    })
  })

  it('deletes group and clears students group reference', async () => {
    // Group exists
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Група за изтриване' }),
    })

    // Students query returns 2 students in this group
    mockGetDocs
      .mockResolvedValueOnce({
        empty: false,
        size: 2,
        docs: [
          { id: 'student-1', data: () => ({}) },
          { id: 'student-2', data: () => ({}) },
        ],
      })
      // Events query returns empty
      .mockResolvedValueOnce({ empty: true, size: 0, docs: [] })

    mockUpdateDoc.mockResolvedValue(undefined)
    mockDeleteDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await act(async () => {
      await result.current.mutateAsync('group-to-delete')
    })

    expect(result.current.isSuccess).toBe(true)
    // Should have updated 2 students to clear their group
    expect(mockUpdateDoc).toHaveBeenCalledTimes(2)
    // Should have deleted the group
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1)
  })

  it('blocks deletion when group has events', async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ name: 'Група със събития' }),
    })

    // Students query: empty
    mockGetDocs
      .mockResolvedValueOnce({ empty: true, size: 0, docs: [] })
      // Events query: has events
      .mockResolvedValueOnce({ empty: false, size: 3, docs: [] })

    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync('group-with-events')
      } catch {
        // expected
      }
    })

    expect(result.current.isError).toBe(true)
    expect(mockDeleteDoc).not.toHaveBeenCalled()
  })

  it('throws when non-admin tries to delete', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: { uid: 'teacher-uid', role: 'teacher' },
      user: { uid: 'teacher-uid', email: 'teacher@test.com' },
      isAdmin: false,
      isTeacher: true,
    })

    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await act(async () => {
      try {
        await result.current.mutateAsync('group-123')
      } catch {
        // expected
      }
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(mockDeleteDoc).not.toHaveBeenCalled()
  })
})
