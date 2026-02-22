import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GroupModal from './GroupModal'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// ============================================================================
// MOCK SETUP
// ============================================================================

const mockAddGroupMutateAsync = vi.fn()
const mockUpdateGroupMutateAsync = vi.fn()

vi.mock('@/hooks/useGroups', () => ({
  useAddGroup: vi.fn(() => ({
    mutateAsync: mockAddGroupMutateAsync,
    isPending: false,
  })),
  useUpdateGroup: vi.fn(() => ({
    mutateAsync: mockUpdateGroupMutateAsync,
    isPending: false,
  })),
}))

vi.mock('@/hooks/useTeachers', () => ({
  useTeachers: vi.fn(() => ({
    teachers: [
      { id: 'teacher-1', name: 'Иван Учителев', email: 'ivan@test.com' },
      { id: 'teacher-2', name: 'Мария Преподавателска', email: 'maria@test.com' },
    ],
    loading: false,
  })),
}))

vi.mock('@/hooks/useVideoSystem', () => ({
  useVideoProfiles: vi.fn(() => ({
    profiles: [],
    loading: false,
  })),
}))

vi.mock('@/hooks/useModalAccessibility', () => ({
  useModalAccessibility: vi.fn(() => ({
    modalRef: { current: null },
  })),
}))

vi.mock('@/utils/formatters', () => ({
  bgnToEur: vi.fn((bgn: number) => Number((bgn / 1.9558).toFixed(2))),
  eurToBgn: vi.fn((eur: number) => Number((eur * 1.9558).toFixed(2))),
}))

vi.mock('firebase/firestore', () => {
  class MockTimestamp {
    seconds: number
    nanoseconds: number
    constructor(seconds: number, nanoseconds: number) {
      this.seconds = seconds
      this.nanoseconds = nanoseconds
    }
    toDate() {
      return new Date(this.seconds * 1000)
    }
    static fromDate(date: Date) {
      return new MockTimestamp(Math.floor(date.getTime() / 1000), 0)
    }
  }
  return { Timestamp: MockTimestamp }
})

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

// ============================================================================
// Modal Rendering
// ============================================================================

describe('GroupModal - Rendering', () => {
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders modal with dialog role', () => {
    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows "Добави група" button in add mode', () => {
    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    expect(screen.getByText('Добави група')).toBeInTheDocument()
  })

  it('shows "Запази" button in edit mode', () => {
    const existingGroup = {
      id: 'group-123',
      name: 'Тестова група',
      level: 'beginner',
      price: 160,
      priceEUR: 81.79,
      currentStudents: 5,
      status: 'active',
      schedule: [],
    }

    render(<GroupModal group={existingGroup as any} onClose={mockOnClose} />, {
      wrapper: createWrapper(),
    })

    expect(screen.getByText('Запази')).toBeInTheDocument()
  })

  it('shows name input with placeholder', () => {
    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    expect(screen.getByPlaceholderText('Група по китара - напреднали')).toBeInTheDocument()
  })

  it('shows price input with placeholder', () => {
    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    const priceInputs = screen.getAllByPlaceholderText('0.00')
    expect(priceInputs.length).toBeGreaterThan(0)
  })

  it('shows Отказ button', () => {
    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    expect(screen.getByText('Отказ')).toBeInTheDocument()
  })
})

// ============================================================================
// Form Submission
// ============================================================================

describe('GroupModal - Form Submission', () => {
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls addGroup.mutateAsync on valid submit', async () => {
    mockAddGroupMutateAsync.mockResolvedValue({ id: 'new-group' })
    const user = userEvent.setup()

    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    const nameInput = screen.getByPlaceholderText('Група по китара - напреднали')
    await user.type(nameInput, 'Група А1')

    const submitButton = screen.getByText('Добави група')
    await user.click(submitButton)

    await waitFor(() => {
      expect(mockAddGroupMutateAsync).toHaveBeenCalledTimes(1)
      const calledData = mockAddGroupMutateAsync.mock.calls[0][0]
      expect(calledData.name).toBe('Група А1')
      expect(calledData.status).toBe('active')
    })
  })

  it('calls updateGroup.mutateAsync in edit mode', async () => {
    mockUpdateGroupMutateAsync.mockResolvedValue(undefined)
    const user = userEvent.setup()

    const existingGroup = {
      id: 'group-123',
      name: 'Стара група',
      level: 'beginner',
      price: 100,
      priceEUR: 51.12,
      currentStudents: 3,
      status: 'active',
      schedule: [],
    }

    render(<GroupModal group={existingGroup as any} onClose={mockOnClose} />, {
      wrapper: createWrapper(),
    })

    const nameInput = screen.getByPlaceholderText('Група по китара - напреднали')
    await user.clear(nameInput)
    await user.type(nameInput, 'Обновена група')

    const submitButton = screen.getByText('Запази')
    await user.click(submitButton)

    await waitFor(() => {
      expect(mockUpdateGroupMutateAsync).toHaveBeenCalledTimes(1)
      expect(mockUpdateGroupMutateAsync.mock.calls[0][0].id).toBe('group-123')
      expect(mockUpdateGroupMutateAsync.mock.calls[0][0].data.name).toBe('Обновена група')
    })
  })

  it('calls onClose after successful submit', async () => {
    mockAddGroupMutateAsync.mockResolvedValue({ id: 'new-group' })
    const user = userEvent.setup()

    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    const nameInput = screen.getByPlaceholderText('Група по китара - напреднали')
    await user.type(nameInput, 'Група Б')

    const submitButton = screen.getByText('Добави група')
    await user.click(submitButton)

    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })
  })
})

// ============================================================================
// Edit Mode Data Population
// ============================================================================

describe('GroupModal - Edit Mode', () => {
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('populates name field with existing group data', () => {
    const existingGroup = {
      id: 'group-123',
      name: 'Съществуваща група',
      level: 'intermediate',
      price: 200,
      priceEUR: 102.25,
      currentStudents: 8,
      status: 'active',
      schedule: [],
    }

    render(<GroupModal group={existingGroup as any} onClose={mockOnClose} />, {
      wrapper: createWrapper(),
    })

    const nameInput = screen.getByPlaceholderText(
      'Група по китара - напреднали'
    ) as HTMLInputElement
    expect(nameInput.value).toBe('Съществуваща група')
  })
})

// ============================================================================
// Close/Cancel
// ============================================================================

describe('GroupModal - Cancel', () => {
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls onClose when Отказ button clicked', async () => {
    const user = userEvent.setup()

    render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

    const cancelButton = screen.getByText('Отказ')
    await user.click(cancelButton)

    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })
})
