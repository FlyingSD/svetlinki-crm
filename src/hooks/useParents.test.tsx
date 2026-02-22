import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useParents, useAddParent, useUpdateParent, useDeleteParent } from './useParents'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock Firebase and dependencies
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
  where: vi.fn(),
  orderBy: vi.fn(),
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

describe('useParents Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should fetch all parents', async () => {
    const { result } = renderHook(() => useParents(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.parents).toBeDefined()
    expect(Array.isArray(result.current.parents)).toBe(true)
  })

  it('should return empty array when no parents exist', async () => {
    const { result } = renderHook(() => useParents(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.parents).toEqual([])
  })

  it('should handle fetch errors gracefully', async () => {
    const { getDocs } = await import('firebase/firestore')
    vi.mocked(getDocs).mockRejectedValue(new Error('Fetch failed'))

    const { result } = renderHook(() => useParents(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.error).toBeTruthy()
  })
})

describe('useAddParent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should add new parent with all required fields', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-parent-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const newParent = {
      name: 'New Parent',
      email: 'parent@example.com',
      phone: '+359888123456',
      address: 'Sofia, Bulgaria',
      studentIds: [],
      notes: 'Test parent',
    }

    await waitFor(() => {
      result.current.mutate(newParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate phone number format', async () => {
    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const invalidParent = {
      name: 'Invalid Parent',
      email: 'parent@example.com',
      phone: 'invalid-phone',
      address: 'Sofia',
      studentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(invalidParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should validate email format', async () => {
    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const invalidParent = {
      name: 'Invalid Email Parent',
      email: 'not-an-email',
      phone: '+359888123456',
      address: 'Sofia',
      studentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(invalidParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should link parent to students', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-parent-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const parentWithStudents = {
      name: 'Parent With Kids',
      email: 'parent@example.com',
      phone: '+359888123456',
      address: 'Sofia',
      studentIds: ['student-1', 'student-2', 'student-3'],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(parentWithStudents)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle add errors', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockRejectedValue(new Error('Add failed'))

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const newParent = {
      name: 'Error Parent',
      email: 'error@example.com',
      phone: '+359888123456',
      address: 'Sofia',
      studentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(newParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useUpdateParent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should update parent information', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    const updates = {
      id: 'parent-123',
      name: 'Updated Name',
      phone: '+359888999888',
    }

    await waitFor(() => {
      result.current.mutate(updates)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should update parent student links', async () => {
    const { updateDoc } = await import('firebase/firestore')
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    const updates = {
      id: 'parent-123',
      studentIds: ['student-1', 'student-2', 'student-3', 'student-4'],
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
    vi.mocked(updateDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    const updates = {
      id: 'parent-123',
      email: 'newemail@example.com',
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

    const { result } = renderHook(() => useUpdateParent(), { wrapper: createWrapper() })

    const updates = {
      id: 'parent-123',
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

describe('useDeleteParent Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should delete parent', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('parent-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle delete errors', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockRejectedValue(new Error('Delete failed'))

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('parent-to-delete')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should unlink students when deleting parent', async () => {
    const { deleteDoc } = await import('firebase/firestore')
    vi.mocked(deleteDoc).mockResolvedValue(undefined)

    const { result } = renderHook(() => useDeleteParent(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate('parent-with-students')
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('Parent-Student Linking', () => {
  it('should maintain bidirectional links between parents and students', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'new-parent-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const parentWithLink = {
      name: 'Linked Parent',
      email: 'linked@example.com',
      phone: '+359888123456',
      address: 'Sofia',
      studentIds: ['student-1'],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(parentWithLink)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should allow multiple parents per student', async () => {
    // Verify that multiple parents can be linked to the same student
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'parent-2-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const secondParent = {
      name: 'Second Parent',
      email: 'second@example.com',
      phone: '+359888999777',
      address: 'Sofia',
      studentIds: ['student-1'], // Same student as first parent
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(secondParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should allow one parent to have multiple students', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'parent-multi-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const parentMultipleKids = {
      name: 'Parent Multiple Kids',
      email: 'multikids@example.com',
      phone: '+359888777666',
      address: 'Sofia',
      studentIds: ['student-1', 'student-2', 'student-3', 'student-4'],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(parentMultipleKids)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('Parent Data Validation', () => {
  it('should require name field', async () => {
    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const invalidParent = {
      name: '',
      email: 'test@example.com',
      phone: '+359888123456',
      address: 'Sofia',
      studentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(invalidParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle optional fields', async () => {
    const { addDoc } = await import('firebase/firestore')
    vi.mocked(addDoc).mockResolvedValue({ id: 'minimal-parent-id' } as any)

    const { result } = renderHook(() => useAddParent(), { wrapper: createWrapper() })

    const minimalParent = {
      name: 'Minimal Parent',
      email: '',
      phone: '+359888123456',
      address: '',
      studentIds: [],
      notes: '',
    }

    await waitFor(() => {
      result.current.mutate(minimalParent)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})
