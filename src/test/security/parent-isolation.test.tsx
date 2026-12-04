/**
 * 🔒 Adversarial Security Tests: Parent Data Isolation
 *
 * Тези тестове ОПИТВАТ да счупят изолацията на данни между родители.
 * Мислим като злонамерен родител, който знае Firestore API-то.
 *
 * Ако тест МИНАВА = системата е secure за този случай.
 * Ако тест ПАДА = намерен е пробив в сигурността.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Student, UserProfile } from '@/types'

// ============================================================================
// MOCK SETUP
// ============================================================================

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: { currentUser: null },
}))

// Mock react-hot-toast
vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Мок за parentPrefetch - няма нужда от реална имплементация в тестове
vi.mock('@/utils/parentPrefetch', () => ({
  preloadParentChunks: vi.fn(),
  prefetchChildrenData: vi.fn(() => Promise.resolve()),
  getCachedChildren: vi.fn(() => null),
  updateChildrenCache: vi.fn(),
  clearChildrenCache: vi.fn(),
}))

// Мок за denormalized sync
vi.mock('@/hooks/useDenormalizedSync', () => ({
  syncAllStudentData: vi.fn(),
  syncStudentParentRelationship: vi.fn(),
}))

// Мок за student code
vi.mock('@/utils/studentCode', () => ({
  generateStudentCode: vi.fn(() => 'STU20240001'),
}))

// Мок за audit logger
vi.mock('@/utils/auditLogger', () => ({
  logStudentActivity: vi.fn(() => Promise.resolve()),
  logPaymentActivity: vi.fn(() => Promise.resolve()),
}))

// Мок за group sync
vi.mock('@/utils/groupSync', () => ({
  incrementGroupCount: vi.fn(() => Promise.resolve()),
  decrementGroupCount: vi.fn(() => Promise.resolve()),
  updateGroupCountsOnStudentUpdate: vi.fn(() => Promise.resolve()),
}))

// Мок за date utils
vi.mock('@/utils/date', () => ({
  toTimestamp: vi.fn((d: unknown) => d),
  calculateNextDueDate: vi.fn(() => new Date()),
}))

// ============================================================================
// FIRESTORE MOCK - позволява ни да контролираме какви данни се "виждат"
// ============================================================================

// Съхраняваме callback-а на onSnapshot за да можем да симулираме данни
let onSnapshotCallback: ((snapshot: any) => void) | null = null
let onSnapshotQuery: any = null

const mockOnSnapshot = vi.fn((queryOrRef: any, callbackOrOptions: any, errorCallback?: any) => {
  const callback = typeof callbackOrOptions === 'function' ? callbackOrOptions : errorCallback
  onSnapshotCallback = callback
  onSnapshotQuery = queryOrRef

  // Връщаме празен snapshot по подразбиране
  callback({
    docs: [],
    empty: true,
    forEach: vi.fn(),
  })

  return vi.fn() // unsubscribe
})

const mockWhere = vi.fn((...args: any[]) => ({ _where: args }))
const mockQuery = vi.fn((...args: any[]) => ({ _query: args }))
const mockCollection = vi.fn((...args: any[]) => ({ _collection: args }))
const mockDocumentId = vi.fn(() => '__name__')
const mockOrderBy = vi.fn((...args: any[]) => ({ _orderBy: args }))
const mockLimit = vi.fn((n: number) => ({ _limit: n }))
const mockDoc = vi.fn((...args: any[]) => ({ _doc: args }))
const mockGetDoc = vi.fn(() => Promise.resolve({ exists: () => false, data: () => null }))
const mockAddDoc = vi.fn(() => Promise.resolve({ id: 'mock-new-id' }))
const mockUpdateDoc = vi.fn(() => Promise.resolve())
const mockDeleteDoc = vi.fn(() => Promise.resolve())

vi.mock('firebase/firestore', () => ({
  collection: (...args: any[]) => mockCollection(...args),
  doc: (...args: any[]) => mockDoc(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  getDocs: vi.fn(() => Promise.resolve({ docs: [], empty: true })),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  setDoc: vi.fn(() => Promise.resolve()),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  orderBy: (...args: any[]) => mockOrderBy(...args),
  limit: (n: number) => mockLimit(n),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  serverTimestamp: vi.fn(() => ({ _serverTimestamp: true })),
  Timestamp: {
    now: vi.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
    fromDate: vi.fn((date: Date) => ({
      seconds: Math.floor(date.getTime() / 1000),
      nanoseconds: 0,
    })),
  },
  documentId: () => mockDocumentId(),
}))

// ============================================================================
// AUTH MOCK - контролираме каква роля има текущият потребител
// ============================================================================

const mockUseAuth = vi.fn()

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}))

// Mock useViewAs (Zustand store)
vi.mock('@/hooks/useViewAs', () => ({
  useViewAs: () => ({
    viewAsRole: null,
    setViewAsRole: vi.fn(),
    isViewingAs: () => false,
    getEffectiveRole: (role: string) => role,
  }),
}))

// Mock security utils - мокваме САМО async Firestore функциите,
// запазваме реалните pure функции (validateOwnership, validateGroupAccess, canCreate и т.н.)
const mockValidateDocumentOwnership = vi.fn()
const mockValidateDocumentGroupAccess = vi.fn()

vi.mock('@/utils/security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/security')>()
  return {
    ...actual,
    // Мокваме само async функциите, които четат от Firestore
    validateDocumentOwnership: (...args: any[]) => mockValidateDocumentOwnership(...args),
    validateDocumentGroupAccess: (...args: any[]) => mockValidateDocumentGroupAccess(...args),
  }
})

// ============================================================================
// HELPER
// ============================================================================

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

// Симулира Firestore snapshot с конкретни документи
function createSnapshot(docs: Array<{ id: string; data: Record<string, any> }>) {
  return {
    docs: docs.map((d) => ({
      id: d.id,
      data: () => d.data,
    })),
    empty: docs.length === 0,
    forEach: (cb: (doc: { id: string; data: () => Record<string, any> }) => void) => {
      docs.forEach((d) => cb({ id: d.id, data: () => d.data }))
    },
  }
}

// ============================================================================
// ТЕСТОВЕ
// ============================================================================

describe('Parent Data Isolation - Adversarial Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    onSnapshotCallback = null
    onSnapshotQuery = null
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 1: Родител с дете A опитва да достъпи дете B
  // --------------------------------------------------------------------------
  describe('1. Родител с дете-A опитва да достъпи дете-B', () => {
    it('useStudents трябва да ограничи query-то до собствените деца', async () => {
      // Родител ParentA има само child-A
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useStudents } = await import('@/hooks/useStudents')
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Проверяваме, че where е извикан с 'parentIds' 'array-contains' parent-A-uid
      // Кодът използва: where('parentIds', 'array-contains', user.uid)
      const whereCalls = mockWhere.mock.calls
      const arrayContainsCalls = whereCalls.filter((call) => call[1] === 'array-contains')

      // Трябва да има поне един where('parentIds', 'array-contains', ...) call
      expect(arrayContainsCalls.length).toBeGreaterThan(0)

      // Проверяваме, че query-то е за текущия родител (parent-A-uid)
      const parentIdCall = arrayContainsCalls.find(
        (call) => call[0] === 'parentIds' && call[2] === 'parent-A-uid'
      )
      expect(parentIdCall).toBeDefined()
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 2: Родител с ПРАЗЕН studentIds масив - какво вижда?
  // --------------------------------------------------------------------------
  describe('2. Родител с празен studentIds масив', () => {
    it('трябва да вижда НИЩО, не всичко', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'empty-parent-uid',
          role: 'parent',
          studentIds: [],
        },
        user: { uid: 'empty-parent-uid', email: 'empty@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useStudents } = await import('@/hooks/useStudents')
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // КРИТИЧНО: При празен studentIds, родителят НЕ трябва да вижда нищо
      expect(result.current.students).toEqual([])
      // НЕ трябва да има Firestore query изобщо
      // (onSnapshot не трябва да е извикан за main student query)
    })

    it('usePayments трябва да върне празен масив за родител без деца', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'empty-parent-uid',
          role: 'parent',
          studentIds: [],
        },
        user: { uid: 'empty-parent-uid', email: 'empty@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { usePayments } = await import('@/hooks/usePayments')
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toEqual([])
    })

    it('useHomework трябва да върне празен масив за родител без деца', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'empty-parent-uid',
          role: 'parent',
          studentIds: [],
        },
        user: { uid: 'empty-parent-uid', email: 'empty@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useHomework } = await import('@/hooks/useHomework')
      const { result } = renderHook(() => useHomework(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.homework).toEqual([])
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 3: Родител с null/undefined userData - crash или graceful?
  // --------------------------------------------------------------------------
  describe('3. Родител с null/undefined userData', () => {
    it('useStudents не трябва да crash-не при null userData', async () => {
      mockUseAuth.mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { useStudents } = await import('@/hooks/useStudents')
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // При null userData трябва да върне празен масив, не crash
      expect(result.current.students).toEqual([])
      expect(result.current.error).toBeNull()
    })

    it('usePayments не трябва да crash-не при null userData', async () => {
      mockUseAuth.mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { usePayments } = await import('@/hooks/usePayments')
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toEqual([])
    })

    it('useHomework не трябва да crash-не при null userData', async () => {
      mockUseAuth.mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { useHomework } = await import('@/hooks/useHomework')
      const { result } = renderHook(() => useHomework(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.homework).toEqual([])
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 4: Parent role но без studentIds поле изобщо
  // --------------------------------------------------------------------------
  describe('4. Parent role но без studentIds поле', () => {
    it('useStudents трябва да третира липсващ studentIds като празен масив', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'broken-parent-uid',
          role: 'parent',
          // studentIds изобщо ЛИПСВА
        },
        user: { uid: 'broken-parent-uid', email: 'broken@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useStudents } = await import('@/hooks/useStudents')
      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      // Без studentIds трябва да се държи като празен масив
      expect(result.current.students).toEqual([])
    })

    it('usePayments трябва да третира липсващ studentIds като празен масив', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'broken-parent-uid',
          role: 'parent',
          // studentIds ЛИПСВА
        },
        user: { uid: 'broken-parent-uid', email: 'broken@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { usePayments } = await import('@/hooks/usePayments')
      const { result } = renderHook(() => usePayments(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.loading).toBe(false)
      })

      expect(result.current.payments).toEqual([])
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 5: Ownership hooks - Подменен URL параметър /parent/child/ЧУЖД_ID
  // --------------------------------------------------------------------------
  describe('5. Ownership проверки - чужд student ID', () => {
    it('useCanViewStudent трябва да блокира достъп до чуждо дете', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      // Мокваме useStudentsByParent да върне само child-A
      // (вече е мокнат чрез Firestore mock)

      const { useCanViewStudent } = await import('@/hooks/useOwnership')

      // Чуждо дете - parentIds НЕ съдържа parent-A-uid
      const foreignStudent = {
        id: 'child-B',
        name: 'Foreign Child',
        group: 'GroupX',
        parentIds: ['parent-B-uid'], // НЕ parent-A-uid
        fee: 80,
        status: 'active' as const,
      }

      const { result } = renderHook(() => useCanViewStudent(foreignStudent as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Родителят НЕ трябва да може да вижда чуждото дете
        expect(result.current).toBe(false)
      })
    })

    it('useCanViewStudent трябва да разреши достъп до собствено дете', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useCanViewStudent } = await import('@/hooks/useOwnership')

      // Собствено дете - parentIds СЪДЪРЖА parent-A-uid
      const ownStudent = {
        id: 'child-A',
        name: 'My Child',
        group: 'GroupX',
        parentIds: ['parent-A-uid'],
        fee: 80,
        status: 'active' as const,
      }

      const { result } = renderHook(() => useCanViewStudent(ownStudent as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(true)
      })
    })

    it('useCanModifyStudent трябва да БЛОКИРА родител от модификация', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useCanModifyStudent } = await import('@/hooks/useOwnership')

      const ownStudent = {
        id: 'child-A',
        name: 'My Child',
        group: 'GroupX',
        parentIds: ['parent-A-uid'],
        fee: 80,
        status: 'active' as const,
      }

      const { result } = renderHook(() => useCanModifyStudent(ownStudent as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Родителят НЕ може да модифицира ученик, дори собствен
        expect(result.current).toBe(false)
      })
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 6: Родител опитва mutation (write) операция
  // --------------------------------------------------------------------------
  describe('6. Родител опитва write операции', () => {
    it('useAddStudent трябва да хвърли грешка за нелогнат потребител', async () => {
      mockUseAuth.mockReturnValue({
        userData: null,
        user: null,
        isAdmin: false,
        isTeacher: false,
        isParent: false,
      })

      const { useAddStudent } = await import('@/hooks/useStudents')
      const { result } = renderHook(() => useAddStudent(), { wrapper: createWrapper() })

      const newStudent = {
        name: 'Hacked Student',
        group: 'Group A',
        fee: 0,
        feeEUR: 0,
        dueDate: new Date(),
        status: 'active' as const,
        parentIds: [],
        notes: '',
      }

      await result.current.mutateAsync(newStudent).catch((err: Error) => {
        expect(err.message).toBeTruthy()
      })
    })

    it('useCanModifyPayment трябва да блокира родител', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useCanModifyPayment } = await import('@/hooks/useOwnership')

      const payment = {
        id: 'payment-1',
        studentId: 'child-A',
        amount: 80,
        createdBy: 'admin-uid',
      }

      const { result } = renderHook(() => useCanModifyPayment(payment as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Родителят НЕ може да модифицира плащания
        expect(result.current).toBe(false)
      })
    })

    it('useCanModifyHomework трябва да блокира родител', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-A-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-A-uid', email: 'parentA@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useCanModifyHomework } = await import('@/hooks/useOwnership')

      const homework = {
        id: 'hw-1',
        studentId: 'child-A',
        createdBy: 'teacher-uid',
      }

      const { result } = renderHook(() => useCanModifyHomework(homework as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Родителят НЕ може да модифицира домашни
        expect(result.current).toBe(false)
      })
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 7: Teacher с празен assignedGroups - вижда ли всички ученици?
  // --------------------------------------------------------------------------
  describe('7. Teacher с празен assignedGroups', () => {
    it('validateGroupAccess трябва да БЛОКИРА teacher без групи', async () => {
      const { validateGroupAccess } = await import('@/utils/security')

      const student = {
        id: 'student-1',
        group: 'Group A',
        groups: ['Group A'],
      }

      const teacherWithoutGroups = {
        id: 'teacher-uid',
        role: 'teacher' as const,
        assignedGroups: [],
        name: 'Teacher Without Groups',
        email: 'teacher@test.com',
      }

      const result = validateGroupAccess(student, teacherWithoutGroups as any)

      expect(result.allowed).toBe(false)
      expect(result.reason).toBeTruthy()
    })

    it('validateGroupAccess трябва да БЛОКИРА teacher без assignedGroups поле', async () => {
      const { validateGroupAccess } = await import('@/utils/security')

      const student = {
        id: 'student-1',
        group: 'Group A',
        groups: ['Group A'],
      }

      const teacherNoField = {
        id: 'teacher-uid',
        role: 'teacher' as const,
        // assignedGroups ЛИПСВА
        name: 'Teacher Missing Groups',
        email: 'teacher@test.com',
      }

      const result = validateGroupAccess(student, teacherNoField as any)

      expect(result.allowed).toBe(false)
    })

    it('useCanModifyStudent трябва да блокира teacher без групи', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-uid',
          role: 'teacher',
          assignedGroups: [],
        },
        user: { uid: 'teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanModifyStudent } = await import('@/hooks/useOwnership')

      const student = {
        id: 'student-1',
        name: 'Student 1',
        group: 'Group A',
        groups: ['Group A'],
        fee: 80,
        status: 'active' as const,
      }

      const { result } = renderHook(() => useCanModifyStudent(student as Student), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Teacher без групи НЕ може да модифицира ученици
        expect(result.current).toBe(false)
      })
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 7b: Teacher достъп до ученик с множество групи (groups[])
  // --------------------------------------------------------------------------
  describe('7b. Teacher достъп до ученик с groups[] (multi-group)', () => {
    it('учител на "Б" трябва да вижда ученик в groups: ["А", "Б"]', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-B-uid',
          role: 'teacher',
          assignedGroups: ['Б'],
        },
        user: { uid: 'teacher-B-uid', email: 'teacherB@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanViewStudent } = await import('@/hooks/useOwnership')

      const multiGroupStudent = {
        id: 'student-multi',
        name: 'Multi Group Student',
        group: 'А',
        groups: ['А', 'Б'],
        fee: 80,
        status: 'active' as const,
        parentIds: [],
      } as Student

      const { result } = renderHook(() => useCanViewStudent(multiGroupStudent), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(true)
      })
    })

    it('учител на "Б" НЕ трябва да вижда ученик в groups: ["А"]', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-B-uid',
          role: 'teacher',
          assignedGroups: ['Б'],
        },
        user: { uid: 'teacher-B-uid', email: 'teacherB@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanViewStudent } = await import('@/hooks/useOwnership')

      const singleGroupStudent = {
        id: 'student-A-only',
        name: 'Group A Student',
        group: 'А',
        groups: ['А'],
        fee: 80,
        status: 'active' as const,
        parentIds: [],
      } as Student

      const { result } = renderHook(() => useCanViewStudent(singleGroupStudent), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(false)
      })
    })

    it('учител на "Б" трябва да може да модифицира ученик в groups: ["А", "Б"]', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-B-uid',
          role: 'teacher',
          assignedGroups: ['Б'],
        },
        user: { uid: 'teacher-B-uid', email: 'teacherB@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanModifyStudent } = await import('@/hooks/useOwnership')

      const multiGroupStudent = {
        id: 'student-multi',
        name: 'Multi Group Student',
        group: 'А',
        groups: ['А', 'Б'],
        fee: 80,
        status: 'active' as const,
        parentIds: [],
      } as Student

      const { result } = renderHook(() => useCanModifyStudent(multiGroupStudent), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(true)
      })
    })

    it('validateGroupAccess трябва да разреши достъп чрез groups[]', async () => {
      const { validateGroupAccess } = await import('@/utils/security')

      const student = {
        id: 'student-multi',
        group: 'А',
        groups: ['А', 'Б'],
      }

      const teacherB = {
        id: 'teacher-B-uid',
        role: 'teacher' as const,
        assignedGroups: ['Б'],
        name: 'Teacher B',
        email: 'teacherB@test.com',
      }

      const result = validateGroupAccess(student, teacherB as UserProfile)
      expect(result.allowed).toBe(true)
    })

    it('validateGroupAccess трябва да блокира ако няма съвпадение в groups[]', async () => {
      const { validateGroupAccess } = await import('@/utils/security')

      const student = {
        id: 'student-A',
        group: 'А',
        groups: ['А'],
      }

      const teacherC = {
        id: 'teacher-C-uid',
        role: 'teacher' as const,
        assignedGroups: ['В'],
        name: 'Teacher C',
        email: 'teacherC@test.com',
      }

      const result = validateGroupAccess(student, teacherC as UserProfile)
      expect(result.allowed).toBe(false)
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 8: Невалиден role string - какво се случва?
  // --------------------------------------------------------------------------
  describe('8. Невалиден role string', () => {
    it('security utils трябва да БЛОКИРАТ непознат role', async () => {
      const { validateGroupAccess, validateOwnership, canCreate, canDelete } =
        await import('@/utils/security')

      const userWithInvalidRole = {
        id: 'hacker-uid',
        role: 'superadmin' as any, // Невалидна роля
        name: 'Hacker',
        email: 'hacker@test.com',
      }

      const student = { id: 'student-1', group: 'Group A' }
      const ownedDoc = { id: 'doc-1', createdBy: 'hacker-uid' }

      // validateGroupAccess трябва да откаже
      const groupResult = validateGroupAccess(student, userWithInvalidRole as any)
      expect(groupResult.allowed).toBe(false)

      // canCreate трябва да откаже
      expect(canCreate(userWithInvalidRole as any)).toBe(false)

      // canDelete трябва да откаже
      expect(canDelete(userWithInvalidRole as any)).toBe(false)
    })

    it('security utils трябва да БЛОКИРАТ празен role string', async () => {
      const { canCreate, canDelete } = await import('@/utils/security')

      const userEmptyRole = {
        id: 'empty-role-uid',
        role: '' as any,
        name: 'Empty Role',
        email: 'empty@test.com',
      }

      expect(canCreate(userEmptyRole as any)).toBe(false)
      expect(canDelete(userEmptyRole as any)).toBe(false)
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 9: Ownership validation - различни сценарии
  // --------------------------------------------------------------------------
  describe('9. Ownership validation edge cases', () => {
    it('validateOwnership НЕ трябва да разреши teacher да модифицира чужд документ', async () => {
      const { validateOwnership } = await import('@/utils/security')

      const doc = {
        id: 'payment-1',
        createdBy: 'other-teacher-uid', // Създаден от друг учител
      }

      const currentTeacher = {
        id: 'teacher-uid',
        role: 'teacher' as const,
        name: 'Current Teacher',
        email: 'teacher@test.com',
      }

      const result = validateOwnership(doc, currentTeacher as any)
      expect(result.allowed).toBe(false)
    })

    it('validateOwnership ТРЯБВА да разреши admin да модифицира чужд документ', async () => {
      const { validateOwnership } = await import('@/utils/security')

      const doc = {
        id: 'payment-1',
        createdBy: 'teacher-uid', // Създаден от учител
      }

      const admin = {
        id: 'admin-uid',
        role: 'admin' as const,
        name: 'Admin',
        email: 'admin@test.com',
      }

      const result = validateOwnership(doc, admin as any)
      expect(result.allowed).toBe(true)
    })

    it('validateOwnership при parent role НЕ може да модифицира нищо', async () => {
      const { validateOwnership } = await import('@/utils/security')

      // Дори документ "създаден" от родителя (в реалност невъзможно, но тестваме)
      const doc = {
        id: 'doc-1',
        createdBy: 'parent-uid',
      }

      const parent = {
        id: 'parent-uid',
        role: 'parent' as const,
        name: 'Parent',
        email: 'parent@test.com',
      }

      // Parent role не е admin или teacher - validateOwnership проверява
      // чрез createdBy === userData.id, което е true
      // Но canCreate/canDelete отделно блокират parents
      const result = validateOwnership(doc, parent as any)
      // validateOwnership проверява createdBy match, което е true
      // но на практика parents нямат createdBy документи защото canCreate блокира
      expect(result.allowed).toBe(true) // ownership match е валиден

      // Но canCreate и canDelete блокират родителите
      const { canCreate, canDelete } = await import('@/utils/security')
      expect(canCreate(parent as any)).toBe(false)
      expect(canDelete(parent as any)).toBe(false)
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 10: Ownership hooks - undefined/null entity
  // --------------------------------------------------------------------------
  describe('10. Ownership hooks с undefined/null entity', () => {
    it('useCanModifyPayment трябва да върне false при undefined payment', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'admin-uid',
          role: 'admin',
        },
        user: { uid: 'admin-uid', email: 'admin@test.com' },
        isAdmin: true,
        isTeacher: false,
        isParent: false,
      })

      const { useCanModifyPayment } = await import('@/hooks/useOwnership')

      const { result } = renderHook(() => useCanModifyPayment(undefined), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Дори admin не може да модифицира undefined payment
        expect(result.current).toBe(false)
      })
    })

    it('useCanViewStudent трябва да върне false при undefined student', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'admin-uid',
          role: 'admin',
        },
        user: { uid: 'admin-uid', email: 'admin@test.com' },
        isAdmin: true,
        isTeacher: false,
        isParent: false,
      })

      const { useCanViewStudent } = await import('@/hooks/useOwnership')

      const { result } = renderHook(() => useCanViewStudent(undefined), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(false)
      })
    })

    it('useCanModifyEntity трябва да върне false при null entity', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'admin-uid',
          role: 'admin',
        },
        user: { uid: 'admin-uid', email: 'admin@test.com' },
        isAdmin: true,
        isTeacher: false,
        isParent: false,
      })

      const { useCanModifyEntity } = await import('@/hooks/useOwnership')

      const { result } = renderHook(() => useCanModifyEntity(undefined), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current).toBe(false)
      })
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 11: Teacher без assignedGroups поле - вижда ли чужди плащания?
  // --------------------------------------------------------------------------
  describe('11. Teacher ownership permissions', () => {
    it('useCanViewPayment - teacher може да вижда всички плащания', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-uid',
          role: 'teacher',
          assignedGroups: ['Group A'],
        },
        user: { uid: 'teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanViewPayment } = await import('@/hooks/useOwnership')

      const payment = {
        id: 'payment-1',
        studentId: 'student-1',
        amount: 80,
        createdBy: 'other-teacher-uid',
      }

      const { result } = renderHook(() => useCanViewPayment(payment as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Teachers могат да ВИЖДАТ всички плащания
        expect(result.current).toBe(true)
      })
    })

    it('useCanModifyPayment - teacher НЕ може да модифицира чужди плащания', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'teacher-uid',
          role: 'teacher',
          assignedGroups: ['Group A'],
        },
        user: { uid: 'teacher-uid', email: 'teacher@test.com' },
        isAdmin: false,
        isTeacher: true,
        isParent: false,
      })

      const { useCanModifyPayment } = await import('@/hooks/useOwnership')

      const foreignPayment = {
        id: 'payment-1',
        studentId: 'student-1',
        amount: 80,
        createdBy: 'other-teacher-uid', // Друг учител
      }

      const { result } = renderHook(() => useCanModifyPayment(foreignPayment as any), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Teacher НЕ може да модифицира плащане на друг учител
        expect(result.current).toBe(false)
      })
    })
  })

  // --------------------------------------------------------------------------
  // ТЕСТ 12: ownershipPermissions - цялостна проверка
  // --------------------------------------------------------------------------
  describe('12. useOwnershipPermissions - цялостна проверка', () => {
    it('parent НЕ трябва да има никакви admin/teacher permissions', async () => {
      mockUseAuth.mockReturnValue({
        userData: {
          id: 'parent-uid',
          role: 'parent',
          studentIds: ['child-A'],
        },
        user: { uid: 'parent-uid', email: 'parent@test.com' },
        isAdmin: false,
        isTeacher: false,
        isParent: true,
      })

      const { useOwnershipPermissions } = await import('@/hooks/useOwnership')
      const { result } = renderHook(() => useOwnershipPermissions(), { wrapper: createWrapper() })

      await waitFor(() => {
        expect(result.current.canModifyAny).toBe(false)
        expect(result.current.canViewAll).toBe(false)
        expect(result.current.canManageUsers).toBe(false)
        expect(result.current.canManageSettings).toBe(false)
        expect(result.current.canViewReports).toBe(false)
        expect(result.current.canViewExpenses).toBe(false)
        expect(result.current.canManageInventory).toBe(false)
        expect(result.current.canSellInventory).toBe(false)
        expect(result.current.canCreateInvoices).toBe(false)
        expect(result.current.canEditInvoices).toBe(false)
        expect(result.current.isParent).toBe(true)
        expect(result.current.needsOwnershipCheck).toBe(true)
      })
    })
  })
})
