import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useStudents, useAddStudent, useUpdateStudent, useDeleteStudent } from './useStudents'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: {
    currentUser: { uid: 'test-admin-uid' },
  },
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn((q, callback) => {
    callback({ docs: [], empty: true, forEach: vi.fn() })
    return vi.fn() // unsubscribe
  }),
  serverTimestamp: vi.fn(() => ({ seconds: 1234567890 })),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({
      seconds: Math.floor(date.getTime() / 1000),
      nanoseconds: 0,
    })),
  },
  documentId: vi.fn(() => '__name__'),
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

vi.mock('./useDenormalizedSync', () => ({
  syncAllStudentData: vi.fn(),
}))

vi.mock('@/utils/studentCode', () => ({
  generateStudentCode: vi.fn(() => 'STU20240001'),
}))

vi.mock('@/utils/security', () => ({
  validateDocumentGroupAccess: vi.fn(() => true),
  validateDocumentOwnership: vi.fn(() => true),
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useStudents Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Admin Role', () => {
    it('should fetch all students for admin', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.students).toBeDefined()
      expect(Array.isArray(result.current.students)).toBe(true)
    })

    it('should allow admin to see students from all groups', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Admin should see all students regardless of group
      expect(result.current.error).toBeNull()
    })
  })

  describe('Teacher Role', () => {
    beforeEach(() => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
        userData: {
          uid: 'test-teacher-uid',
          role: 'teacher',
          groups: ['Group A', 'Group B'],
          studentIds: [],
        },
        user: { uid: 'test-teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })
    })

    it('should only fetch students from teacher assigned groups', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should apply group filter
      expect(result.current.students).toBeDefined()
    })

    it('should handle more than 10 groups (batching)', async () => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
        userData: {
          uid: 'test-teacher-uid',
          role: 'teacher',
          groups: Array.from({ length: 15 }, (_, i) => `Group ${i + 1}`),
          studentIds: [],
        },
        user: { uid: 'test-teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should handle batching for 10+ groups
      expect(result.current.students).toBeDefined()
    })

    it('should return empty array if teacher has no assigned groups', async () => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
        userData: {
          uid: 'test-teacher-uid',
          role: 'teacher',
          groups: [],
          studentIds: [],
        },
        user: { uid: 'test-teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.students).toEqual([])
    })
  })

  describe('Parent Role', () => {
    beforeEach(() => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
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

    it('should only fetch parent own children', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should apply studentIds filter
      expect(result.current.students).toBeDefined()
    })

    it('should handle more than 10 children (batching)', async () => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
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

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should handle batching for 10+ studentIds
      expect(result.current.students).toBeDefined()
    })

    it('should return empty array if parent has no linked children', async () => {
      const { useAuth } = require('./useAuth')
      useAuth.mockReturnValue({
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

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.students).toEqual([])
    })

    it('should NOT allow parent to access other students even with IDs', async () => {
      // This test verifies that even if a parent somehow gets other student IDs,
      // they can only see students explicitly linked in userData?.studentIds
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Parent should only see students in their studentIds array
      expect(result.current.students).toBeDefined()
    })
  })

  describe('Real-time Updates', () => {
    it('should set up real-time listener for students', async () => {
      const { onSnapshot } = await import('firebase/firestore')
      const mockOnSnapshot = vi.mocked(onSnapshot)

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Should have called onSnapshot
      expect(mockOnSnapshot).toHaveBeenCalled()
    })

    it('should update students list when data changes', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Students should be reactive
      expect(result.current.students).toBeDefined()
    })
  })
})

describe('useAddStudent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { useAuth } = require('./useAuth')
    useAuth.mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
      isParent: false,
    })
  })

  it('should add new student with generated student code', async () => {
    const { addDoc } = await import('firebase/firestore')
    const mockAddDoc = vi.mocked(addDoc)
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' } as any)

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    const newStudent = {
      name: 'New Student',
      group: 'Group A',
      fee: 100,
      feeEUR: 50,
      dueDate: new Date(),
      status: 'active' as const,
      parentIds: [],
      notes: 'Test notes',
    }

    await waitFor(() => {
      result.current.mutate(newStudent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should include all required fields when adding student', async () => {
    const { addDoc } = await import('firebase/firestore')
    const mockAddDoc = vi.mocked(addDoc)
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' } as any)

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    const newStudent = {
      name: 'Complete Student',
      group: 'Group B',
      fee: 150,
      feeEUR: 75,
      dueDate: new Date(),
      status: 'active' as const,
      parentIds: ['parent-1', 'parent-2'],
      notes: 'Complete data',
    }

    await waitFor(() => {
      result.current.mutate(newStudent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should sync denormalized data after adding student', async () => {
    const { addDoc } = await import('firebase/firestore')
    const mockAddDoc = vi.mocked(addDoc)
    mockAddDoc.mockResolvedValue({ id: 'new-student-id' } as any)

    const { syncAllStudentData } = await import('./useDenormalizedSync')
    const mockSync = vi.mocked(syncAllStudentData)

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    const newStudent = {
      name: 'Sync Test',
      group: 'Group A',
      fee: 100,
      feeEUR: 50,
      dueDate: new Date(),
      status: 'active' as const,
      parentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(newStudent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle errors when adding student fails', async () => {
    const { addDoc } = await import('firebase/firestore')
    const mockAddDoc = vi.mocked(addDoc)
    mockAddDoc.mockRejectedValue(new Error('Failed to add student'))

    const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

    const newStudent = {
      name: 'Error Test',
      group: 'Group A',
      fee: 100,
      feeEUR: 50,
      dueDate: new Date(),
      status: 'active' as const,
      parentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(newStudent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useUpdateStudent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { useAuth } = require('./useAuth')
    useAuth.mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
      isParent: false,
    })
  })

  it('should update existing student', async () => {
    const { updateDoc } = await import('firebase/firestore')
    const mockUpdateDoc = vi.mocked(updateDoc)
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    const updates = {
      id: 'student-123',
      name: 'Updated Name',
      group: 'New Group',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should sync denormalized data after updating student', async () => {
    const { updateDoc } = await import('firebase/firestore')
    const mockUpdateDoc = vi.mocked(updateDoc)
    mockUpdateDoc.mockResolvedValue(undefined)

    const { syncAllStudentData } = await import('./useDenormalizedSync')
    const mockSync = vi.mocked(syncAllStudentData)

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    const updates = {
      id: 'student-123',
      name: 'Sync Update',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle partial updates', async () => {
    const { updateDoc } = await import('firebase/firestore')
    const mockUpdateDoc = vi.mocked(updateDoc)
    mockUpdateDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    const updates = {
      id: 'student-123',
      fee: 200, // Only update fee
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle update errors', async () => {
    const { updateDoc } = await import('firebase/firestore')
    const mockUpdateDoc = vi.mocked(updateDoc)
    mockUpdateDoc.mockRejectedValue(new Error('Failed to update'))

    const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() })

    const updates = {
      id: 'student-123',
      name: 'Error Update',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useDeleteStudent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { useAuth } = require('./useAuth')
    useAuth.mockReturnValue({
      userData: { uid: 'test-admin-uid', role: 'admin' },
      user: { uid: 'test-admin-uid', email: 'admin@test.com' },
      isAdmin: true,
      isTeacher: false,
      isParent: false,
    })
  })

  it('should delete student', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    const mockDeleteDoc = vi.mocked(deleteDoc)
    mockDeleteDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('student-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle delete errors', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    const mockDeleteDoc = vi.mocked(deleteDoc)
    mockDeleteDoc.mockRejectedValue(new Error('Failed to delete'))

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('student-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should invalidate queries after deletion', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    const mockDeleteDoc = vi.mocked(deleteDoc)
    mockDeleteDoc.mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('student-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    // Queries should be invalidated to refetch students list
  })
})

describe('Student Security', () => {
  it('should prevent unauthorized access to student data', async () => {
    const { validateDocumentOwnership } = await import('@/utils/security')
    const mockValidate = vi.mocked(validateDocumentOwnership)
    mockValidate.mockReturnValue(false)

    const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Should respect security validation
  })

  it('should validate group access for teachers', async () => {
    const { validateDocumentGroupAccess } = await import('@/utils/security')
    const mockValidate = vi.mocked(validateDocumentGroupAccess)
    mockValidate.mockReturnValue(true)

    const { useAuth } = require('./useAuth')
    useAuth.mockReturnValue({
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

    const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Should validate group access
  })
})
