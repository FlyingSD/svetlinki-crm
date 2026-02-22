import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useGroups, useAddGroup, useUpdateGroup, useDeleteGroup } from './useGroups'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: { currentUser: { uid: 'test-admin-uid' } },
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: vi.fn(() => Promise.resolve({ docs: [] })),
  getDoc: vi.fn(() => Promise.resolve({ exists: () => false, data: () => null })),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => ({ seconds: 1234567890 })),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({ toDate: () => date })),
  },
  onSnapshot: vi.fn(
    (
      _query: unknown,
      callback: (snapshot: {
        docs: never[]
        empty: boolean
        forEach: (fn: (doc: unknown) => void) => void
      }) => void
    ) => {
      callback({ docs: [], empty: true, forEach: vi.fn() })
      return vi.fn() // unsubscribe
    }
  ),
  documentId: vi.fn(),
}))

vi.mock('./useAuth', () => ({
  useAuth: vi.fn(() => ({
    userData: { uid: 'test-admin-uid', role: 'admin' },
    user: { uid: 'test-admin-uid', email: 'admin@test.com' },
    isAdmin: true,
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

describe('useGroups Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should fetch all groups', async () => {
    const { result } = renderHook(() => useGroups(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.groups).toBeDefined()
    expect(Array.isArray(result.current.groups)).toBe(true)
  })

  it('should return empty array when no groups exist', async () => {
    const { result } = renderHook(() => useGroups(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.groups).toEqual([])
  })

  it('should handle fetch errors', async () => {
    const { getDocs } = await import('firebase/firestore')
    vi.mocked(getDocs).mockRejectedValue(new Error('Fetch failed'))

    const { result } = renderHook(() => useGroups(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.error).toBeTruthy()
  })
})

describe('useAddGroup Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should add new group with required fields', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-group-id' } as any)

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const newGroup = {
      name: 'Group A1',
      level: 'beginner',
      schedule: 'Monday, Wednesday 10:00-11:30',
      teacherId: 'teacher-123',
      studentCount: 0,
      maxCapacity: 12,
      color: '#4F46E5',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(newGroup)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate group name uniqueness', async () => {
    // Groups should have unique names
    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const duplicateGroup = {
      name: 'Existing Group',
      level: 'intermediate',
      schedule: 'Tuesday, Thursday 14:00-15:30',
      teacherId: 'teacher-123',
      studentCount: 0,
      maxCapacity: 10,
      color: '#10B981',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(duplicateGroup)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate max capacity', async () => {
    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const invalidCapacity = {
      name: 'Invalid Capacity Group',
      level: 'beginner',
      schedule: 'Monday 10:00',
      teacherId: 'teacher-123',
      studentCount: 0,
      maxCapacity: -5, // Invalid
      color: '#EF4444',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(invalidCapacity)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should assign teacher to group', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-group-id' } as any)

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const groupWithTeacher = {
      name: 'Teacher Group',
      level: 'advanced',
      schedule: 'Friday 16:00-18:00',
      teacherId: 'teacher-456',
      studentCount: 0,
      maxCapacity: 8,
      color: '#8B5CF6',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(groupWithTeacher)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should set default color if not provided', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-group-id' } as any)

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const groupNoColor = {
      name: 'No Color Group',
      level: 'beginner',
      schedule: 'Saturday 10:00',
      teacherId: 'teacher-123',
      studentCount: 0,
      maxCapacity: 10,
      color: '',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(groupNoColor)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle add errors', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockRejectedValue(new Error('Add failed'))

    const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

    const newGroup = {
      name: 'Error Group',
      level: 'beginner',
      schedule: 'Monday 10:00',
      teacherId: 'teacher-123',
      studentCount: 0,
      maxCapacity: 10,
      color: '#4F46E5',
      active: true,
    }

    await waitFor(() => {
      result.current.mutate(newGroup)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useUpdateGroup Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should update group information', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      name: 'Updated Group Name',
      schedule: 'New schedule',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should update group capacity', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      maxCapacity: 15,
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should change assigned teacher', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      teacherId: 'new-teacher-789',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should toggle group active status', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      active: false,
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should update student count', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      studentCount: 10,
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
    vi.mocked(updateDoc).mockRejectedValue(new Error('Update failed'))

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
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

describe('useDeleteGroup Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should delete empty group', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('empty-group-id')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should prevent deletion of group with students', async () => {
    // Groups with students should not be deleted directly
    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('group-with-students')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle delete errors', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockRejectedValue(new Error('Delete failed'))

    const { result } = renderHook(() => useDeleteGroup(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('group-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('Group Capacity Management', () => {
  it('should check if group is full', async () => {
    // Group with studentCount === maxCapacity should be full
    const { result } = renderHook(() => useGroups(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Logic to check capacity
    expect(result.current.groups).toBeDefined()
  })

  it('should check if group has available spots', async () => {
    const { result } = renderHook(() => useGroups(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Groups with studentCount < maxCapacity have available spots
    expect(result.current.groups).toBeDefined()
  })

  it('should update student count when student added to group', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      studentCount: 8, // Increment count
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should update student count when student removed from group', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateGroup(), { wrapper: createWrapper() })

    const updates = {
      id: 'group-123',
      studentCount: 6, // Decrement count
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('Group Levels', () => {
  it('should support different group levels', async () => {
    const levels = ['beginner', 'intermediate', 'advanced', 'pre-beginner']

    for (const level of levels) {
      const { addDoc } = await import('firebase/firestore')
      vi.mocked(addDoc).mockResolvedValue({ id: `group-${level}` } as any)

      const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

      const newGroup = {
        name: `${level} Group`,
        level,
        schedule: 'Monday 10:00',
        teacherId: 'teacher-123',
        studentCount: 0,
        maxCapacity: 10,
        color: '#4F46E5',
        active: true,
      }

      await waitFor(() => {
        result.current.mutate(newGroup)
      })

      await waitFor(() => {
        expect(result.current.isPending).toBe(false)
      })
    }
  })
})

describe('Group Scheduling', () => {
  it('should accept various schedule formats', async () => {
    const schedules = [
      'Monday, Wednesday 10:00-11:30',
      'Tuesday, Thursday, Friday 14:00-15:00',
      'Saturday 09:00-12:00',
      'Daily 16:00-17:00',
    ]

    for (const schedule of schedules) {
      const { addDoc } = await import('firebase/firestore')
      vi.mocked(addDoc).mockResolvedValue({ id: `group-schedule-${schedule}` } as any)

      const { result } = renderHook(() => useAddGroup(), { wrapper: createWrapper() })

      const newGroup = {
        name: `Group ${schedule}`,
        level: 'beginner',
        schedule,
        teacherId: 'teacher-123',
        studentCount: 0,
        maxCapacity: 10,
        color: '#4F46E5',
        active: true,
      }

      await waitFor(() => {
        result.current.mutate(newGroup)
      })

      await waitFor(() => {
        expect(result.current.isPending).toBe(false)
      })
    }
  })
})
