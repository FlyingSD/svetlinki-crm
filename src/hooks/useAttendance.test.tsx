import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import {
  useAttendance,
  useAddAttendance,
  useBulkAddAttendance,
  useAttendanceByDate,
  useAttendanceStats,
  useAttendanceByStudent,
} from './useAttendance'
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
  getDoc: vi.fn(),
  addDoc: vi.fn(() => Promise.resolve({ id: 'new-attendance-id' })),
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
      id: 'test-admin-uid',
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
    LOAD_ATTENDANCE_ERROR: 'Error loading',
    ATTENDANCE_NOT_FOUND: 'Not found',
    BULK_ATTENDANCE_ERROR: 'Bulk error',
  },
  SUCCESS_MESSAGES: {
    ATTENDANCE_ADDED: 'Added',
    ATTENDANCE_UPDATED: 'Updated',
    ATTENDANCE_DELETED: 'Deleted',
    BULK_ATTENDANCE_ADDED: 'Bulk added',
  },
}))

vi.mock('@/constants/queryKeys', () => ({
  QUERY_KEYS: {
    attendance: ['attendance'],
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

describe('useAttendance Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Admin Role', () => {
    it('should fetch all attendance for admin', async () => {
      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.attendance).toBeDefined()
      expect(Array.isArray(result.current.attendance)).toBe(true)
    })

    it('should set up real-time listener', async () => {
      const { onSnapshot } = await import('firebase/firestore')
      const mockOnSnapshot = vi.mocked(onSnapshot)

      renderHook(() => useAttendance(), { wrapper: createWrapper() })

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
          id: 'test-teacher-uid',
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

    it('should filter attendance by createdBy for teacher', async () => {
      const { where } = await import('firebase/firestore')
      const mockWhere = vi.mocked(where)

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should have called where with createdBy filter
      expect(mockWhere).toHaveBeenCalledWith('createdBy', '==', 'test-teacher-uid')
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

    it('should only fetch attendance for parent children', async () => {
      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.attendance).toBeDefined()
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

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.attendance).toEqual([])
    })
  })

  describe('No userData', () => {
    it('should return empty attendance when userData is null', async () => {
      vi.mocked(useAuth).mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { result } = renderHook(() => useAttendance(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.attendance).toEqual([])
    })
  })
})

describe('useAttendanceByDate Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should set up date boundaries (00:00 - 23:59)', async () => {
    const { where, Timestamp } = await import('firebase/firestore')
    const mockWhere = vi.mocked(where)
    const mockFromDate = vi.mocked(Timestamp.fromDate)

    const testDate = new Date('2024-06-15')
    renderHook(() => useAttendanceByDate(testDate), { wrapper: createWrapper() })

    // Should call Timestamp.fromDate with start and end of day
    await waitFor(() => {
      expect(mockFromDate).toHaveBeenCalledTimes(2)
    })

    const startCall = mockFromDate.mock.calls[0][0]
    const endCall = mockFromDate.mock.calls[1][0]

    expect(startCall.getHours()).toBe(0)
    expect(startCall.getMinutes()).toBe(0)
    expect(endCall.getHours()).toBe(23)
    expect(endCall.getMinutes()).toBe(59)
  })

  it('should return empty attendance for null date', async () => {
    const { result } = renderHook(() => useAttendanceByDate(null as any), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.attendance).toEqual([])
  })
})

describe('useAttendanceStats Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should calculate stats from attendance data', async () => {
    // Mock onSnapshot to return attendance data
    const { onSnapshot } = await import('firebase/firestore')
    vi.mocked(onSnapshot).mockImplementation((q: any, callback: any) => {
      callback({
        docs: [],
        empty: false,
        forEach: (cb: any) => {
          cb({ id: 'a1', data: () => ({ studentId: 's1', status: 'present', date: new Date() }) })
          cb({ id: 'a2', data: () => ({ studentId: 's1', status: 'present', date: new Date() }) })
          cb({ id: 'a3', data: () => ({ studentId: 's1', status: 'absent', date: new Date() }) })
          cb({ id: 'a4', data: () => ({ studentId: 's1', status: 'late', date: new Date() }) })
          cb({ id: 'a5', data: () => ({ studentId: 's1', status: 'excused', date: new Date() }) })
        },
      })
      return vi.fn()
    })

    const { result } = renderHook(() => useAttendanceStats('s1'), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.total).toBe(5)
    })

    expect(result.current.present).toBe(2)
    expect(result.current.absent).toBe(1)
    expect(result.current.late).toBe(1)
    expect(result.current.excused).toBe(1)
    // Rate: (present + late) / total = 3/5 = 60%
    expect(result.current.attendanceRate).toBe('60.0')
  })

  it('should return 0 attendance rate when no records', async () => {
    const { result } = renderHook(() => useAttendanceStats('empty-student'), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.total).toBe(0)
    })

    expect(result.current.attendanceRate).toBe('0')
  })
})

describe('useAddAttendance Hook', () => {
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

  it('should add attendance record', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-att-id' } as any)

    const { result } = renderHook(() => useAddAttendance(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        studentId: 'student-1',
        studentName: 'Test Student',
        status: 'present',
        date: new Date(),
        group: 'Group A',
      } as any)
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

    const { result } = renderHook(() => useAddAttendance(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        studentId: 'student-1',
        status: 'present',
        date: new Date(),
      } as any)
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})

describe('useBulkAddAttendance Hook', () => {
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

  it('should bulk add multiple attendance records', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'bulk-id' } as any)

    const { result } = renderHook(() => useBulkAddAttendance(), { wrapper: createWrapper() })

    const records = [
      {
        studentId: 's1',
        studentName: 'Student 1',
        status: 'present',
        date: new Date(),
        group: 'A',
      },
      { studentId: 's2', studentName: 'Student 2', status: 'absent', date: new Date(), group: 'A' },
      { studentId: 's3', studentName: 'Student 3', status: 'late', date: new Date(), group: 'A' },
    ] as any[]

    await waitFor(() => {
      result.current.mutate(records)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    expect(vi.mocked(addDoc)).toHaveBeenCalledTimes(3)
  })

  it('should throw error when user is not logged in', async () => {
    vi.mocked(useAuth).mockReturnValue({
      userData: null,
      user: null,
      isAdmin: false,
      isTeacher: false,
      isParent: false,
    })

    const { result } = renderHook(() => useBulkAddAttendance(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate([{ studentId: 's1', status: 'present', date: new Date() }] as any[])
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
  })
})
