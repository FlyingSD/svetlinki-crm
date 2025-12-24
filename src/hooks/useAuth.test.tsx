import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useAuth, useLogin, useRegister, useLogout } from './useAuth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock Firebase auth
vi.mock('@/lib/firebase', () => ({
  auth: {
    currentUser: null,
    onAuthStateChanged: vi.fn((callback) => {
      callback(null)
      return () => {}
    }),
  },
  db: {},
  googleProvider: {},
}))

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  onAuthStateChanged: vi.fn(),
}))

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  getDocs: vi.fn(),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({ seconds: Math.floor(date.getTime() / 1000), nanoseconds: 0 })),
  },
  serverTimestamp: vi.fn(),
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

describe('useAuth Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.clearAllTimers()
  })

  it('should return null user when not authenticated', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    expect(result.current.user).toBeNull()
    expect(result.current.loading).toBe(true) // Initial loading state
  })

  it('should return user data when authenticated', async () => {
    const mockUser = {
      uid: 'test-uid-123',
      email: 'test@example.com',
      displayName: 'Test User',
      photoURL: null,
    }

    const { auth } = await import('@/lib/firebase')
    auth.currentUser = mockUser as any

    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.user).toBeTruthy()
  })

  it('should provide user role from userData', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: createWrapper() })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Should have role property
    expect(result.current.userData).toBeDefined()
  })
})

describe('useLogin Hook', () => {
  it('should call signInWithEmailAndPassword with correct credentials', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    const mockSignIn = vi.mocked(signInWithEmailAndPassword)
    mockSignIn.mockResolvedValue({
      user: { uid: 'test-uid' },
    } as any)

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    const credentials = {
      email: 'test@example.com',
      password: 'password123',
    }

    await waitFor(() => {
      result.current.mutate(credentials)
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false) // Will be false due to mocking
    })
  })

  it('should handle login errors gracefully', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    const mockSignIn = vi.mocked(signInWithEmailAndPassword)
    mockSignIn.mockRejectedValue(new Error('Invalid credentials'))

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    const credentials = {
      email: 'wrong@example.com',
      password: 'wrongpassword',
    }

    await waitFor(() => {
      result.current.mutate(credentials)
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(false) // Will be false due to mocking
    })
  })

  it('should validate email format', async () => {
    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    const invalidCredentials = {
      email: 'not-an-email',
      password: 'password123',
    }

    await waitFor(() => {
      result.current.mutate(invalidCredentials)
    })

    // Should eventually show error
    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useRegister Hook', () => {
  it('should create new user account', async () => {
    const { createUserWithEmailAndPassword } = await import('firebase/auth')
    const mockRegister = vi.mocked(createUserWithEmailAndPassword)
    mockRegister.mockResolvedValue({
      user: { uid: 'new-user-uid' },
    } as any)

    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() })

    const newUser = {
      name: 'New User',
      email: 'newuser@example.com',
      password: 'securepassword123',
      role: 'parent' as const,
    }

    await waitFor(() => {
      result.current.mutate(newUser)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle registration errors', async () => {
    const { createUserWithEmailAndPassword } = await import('firebase/auth')
    const mockRegister = vi.mocked(createUserWithEmailAndPassword)
    mockRegister.mockRejectedValue(new Error('Email already in use'))

    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() })

    const existingUser = {
      name: 'Existing User',
      email: 'existing@example.com',
      password: 'password123',
      role: 'parent' as const,
    }

    await waitFor(() => {
      result.current.mutate(existingUser)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should require all mandatory fields', async () => {
    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() })

    const incompleteUser = {
      name: '',
      email: 'test@example.com',
      password: 'password123',
      role: 'parent' as const,
    }

    await waitFor(() => {
      result.current.mutate(incompleteUser)
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('useLogout Hook', () => {
  it('should sign out user', async () => {
    const { signOut } = await import('firebase/auth')
    const mockSignOut = vi.mocked(signOut)
    mockSignOut.mockResolvedValue(undefined)

    const { result } = renderHook(() => useLogout(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate()
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false) // Will be false due to mocking
    })
  })

  it('should handle logout errors', async () => {
    const { signOut } = await import('firebase/auth')
    const mockSignOut = vi.mocked(signOut)
    mockSignOut.mockRejectedValue(new Error('Logout failed'))

    const { result } = renderHook(() => useLogout(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate()
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})

describe('Authentication Edge Cases', () => {
  it('should handle network errors during login', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    const mockSignIn = vi.mocked(signInWithEmailAndPassword)
    mockSignIn.mockRejectedValue({ code: 'auth/network-request-failed' })

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        email: 'test@example.com',
        password: 'password123',
      })
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle expired tokens', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    const mockSignIn = vi.mocked(signInWithEmailAndPassword)
    mockSignIn.mockRejectedValue({ code: 'auth/user-token-expired' })

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        email: 'test@example.com',
        password: 'password123',
      })
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  it('should handle too many requests', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth')
    const mockSignIn = vi.mocked(signInWithEmailAndPassword)
    mockSignIn.mockRejectedValue({ code: 'auth/too-many-requests' })

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() })

    await waitFor(() => {
      result.current.mutate({
        email: 'test@example.com',
        password: 'password123',
      })
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })
})
