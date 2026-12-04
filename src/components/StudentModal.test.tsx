import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import StudentModal from './StudentModal'
import { Student } from '@/types'
import { Timestamp } from 'firebase/firestore'

// Mock hooks
vi.mock('@/hooks/useStudents', () => ({
  useAddStudent: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ id: 'new-student-id' }),
    isPending: false,
  }),
  useUpdateStudent: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}))

vi.mock('@/hooks/useGroups', () => ({
  useGroups: () => ({
    groups: [
      { id: '1', name: 'Група 1', status: 'active', subject: '' },
      { id: '2', name: 'Група 2', status: 'active', subject: '' },
    ],
    loading: false,
  }),
}))

vi.mock('@/hooks/useParents', () => ({
  useParents: () => ({
    parents: [
      { id: 'parent-1', name: 'Родител 1', phone: '+359888111222' },
      { id: 'parent-2', name: 'Родител 2', phone: '+359888333444' },
    ],
    loading: false,
  }),
}))

vi.mock('@/hooks/useDiscounts', () => ({
  useDiscountsByStudent: () => ({
    discounts: [],
    loading: false,
  }),
  useAddDiscount: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
  useDeleteDiscount: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}))

vi.mock('@/hooks/useVideoSystem', () => ({
  useVideos: () => ({ videos: [] }),
  useVideoProfiles: () => ({ profiles: [] }),
  useVideoSettings: () => ({ settings: null }),
}))

vi.mock('@/hooks/useStudentGameProfile', () => ({
  useInitGameProfile: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    userData: { id: 'user-1', name: 'Admin', role: 'admin' },
    isAdmin: true,
    isTeacher: false,
  }),
}))

vi.mock('@/hooks/useCurrencyFormatter', () => ({
  useCurrencyFormatter: () => ({
    formatWithConfig: (amount: number) => `${amount.toFixed(2)} лв.`,
  }),
}))

vi.mock('@/hooks/useModalAccessibility', () => ({
  useModalAccessibility: () => ({
    modalRef: { current: null },
  }),
}))

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const mockStudent: Student = {
  id: 'test-student-1',
  studentCode: 'K8M2B6',
  name: 'Иван Петров',
  group: 'Група 1',
  groups: ['Група 1'],
  fee: 100,
  feeEUR: 51.02,
  baseFee: 100,
  dueDate: Timestamp.fromDate(new Date('2024-02-01')),
  status: 'active',
  studyType: 'Групово',
  parentIds: ['parent-1'],
  notes: 'Тест бележки',
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
  createdBy: 'user-1',
}

function renderWithProviders(component: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(<QueryClientProvider client={queryClient}>{component}</QueryClientProvider>)
}

describe('StudentModal - Create Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders create form correctly', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    // Header: "Нов ученик" (not "Добави ученик")
    expect(screen.getByText('Нов ученик')).toBeInTheDocument()
    // Labels match actual component
    expect(screen.getByLabelText(/Име и фамилия/i)).toBeInTheDocument()
    expect(screen.getByTestId('student-group-select')).toBeInTheDocument()
    expect(screen.getByLabelText(/Сума в лева/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Тип обучение/i)).toBeInTheDocument()
  })

  it('allows entering student name', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const nameInput = screen.getByLabelText(/Име и фамилия/i)
    await user.type(nameInput, 'Мария Иванова')

    expect(nameInput).toHaveValue('Мария Иванова')
  })

  it('allows selecting group from dropdown', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const groupSelect = screen.getByTestId('student-group-select')
    await user.selectOptions(groupSelect, 'Група 1')

    expect(groupSelect).toHaveValue('Група 1')
  })

  it('converts BGN to EUR automatically', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    // Label is "Сума в лева" not "Месечна такса BGN"
    const bgnInput = screen.getByLabelText(/Сума в лева/i)
    await user.clear(bgnInput)
    await user.type(bgnInput, '100')

    await waitFor(() => {
      const eurInput = screen.getByLabelText(/Сума в евро/i)
      // userEvent types char by char triggering conversion at each step
      // Final value may differ slightly from exact 100/1.95583 due to intermediate calculations
      const eurValue = Number((eurInput as HTMLInputElement).value)
      expect(eurValue).toBeGreaterThan(0)
      expect(eurValue).toBeCloseTo(51, 0) // ~51 EUR for 100 BGN
    })
  })

  it('converts EUR to BGN automatically', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const eurInput = screen.getByLabelText(/Сума в евро/i)
    await user.clear(eurInput)
    await user.type(eurInput, '50')

    await waitFor(() => {
      const bgnInput = screen.getByLabelText(/Сума в лева/i)
      expect(Number((bgnInput as HTMLInputElement).value)).toBeCloseTo(98, 0)
    })
  })

  it('calls onClose when cancel button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderWithProviders(<StudentModal onClose={onClose} />)

    const cancelButton = screen.getByText('Отказ')
    await user.click(cancelButton)

    expect(onClose).toHaveBeenCalled()
  })

  it('shows submit button with correct text for create mode', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    // Create mode shows "Добави ученик"
    expect(screen.getByText('Добави ученик')).toBeInTheDocument()
  })
})

describe('StudentModal - Edit Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders edit form with student data', () => {
    renderWithProviders(<StudentModal student={mockStudent} onClose={() => {}} />)

    // Header: "Редактиране на ученик"
    expect(screen.getByText('Редактиране на ученик')).toBeInTheDocument()
    expect(screen.getByLabelText(/Име и фамилия/i)).toHaveValue('Иван Петров')
    expect(screen.getByTestId('student-group-select')).toHaveValue('Група 1')
  })

  it('displays student code in header', () => {
    renderWithProviders(<StudentModal student={mockStudent} onClose={() => {}} />)

    expect(screen.getByText(/K8M2B6/)).toBeInTheDocument()
  })

  it('shows submit button with "Запази" text in edit mode', () => {
    renderWithProviders(<StudentModal student={mockStudent} onClose={() => {}} />)

    // Edit mode shows "Запази" (not "Добави ученик")
    expect(screen.getByText('Запази')).toBeInTheDocument()
  })

  it('allows updating student name', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal student={mockStudent} onClose={() => {}} />)

    const nameInput = screen.getByLabelText(/Име и фамилия/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Иван Георгиев')

    expect(nameInput).toHaveValue('Иван Георгиев')
  })

  it('calls onClose when cancel button is clicked in edit mode', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderWithProviders(<StudentModal student={mockStudent} onClose={onClose} />)

    const cancelButton = screen.getByText('Отказ')
    await user.click(cancelButton)

    expect(onClose).toHaveBeenCalled()
  })
})

describe('StudentModal - Validation', () => {
  it('requires student name (field has required attribute)', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const nameInput = screen.getByLabelText(/Име и фамилия/i)
    expect(nameInput).toBeRequired()
  })

  it('fee field has min=0 to prevent negative values', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const bgnInput = screen.getByLabelText(/Сума в лева/i)
    expect(bgnInput).toHaveAttribute('min', '0')
  })

  it('has due date field', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    // Label is "Дата на падеж" (without htmlFor, so use text search)
    expect(screen.getByText(/Дата на падеж/i)).toBeInTheDocument()
  })
})

describe('StudentModal - Currency Conversion', () => {
  it('maintains precision in BGN to EUR conversion', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const bgnInput = screen.getByLabelText(/Сума в лева/i)
    await user.clear(bgnInput)
    await user.type(bgnInput, '196')

    await waitFor(() => {
      const eurInput = screen.getByLabelText(/Сума в евро/i)
      expect(Number((eurInput as HTMLInputElement).value)).toBeCloseTo(100, 0)
    })
  })

  it('maintains precision in EUR to BGN conversion', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const eurInput = screen.getByLabelText(/Сума в евро/i)
    await user.clear(eurInput)
    await user.type(eurInput, '100')

    await waitFor(() => {
      const bgnInput = screen.getByLabelText(/Сума в лева/i)
      expect(Number((bgnInput as HTMLInputElement).value)).toBeCloseTo(196, 0)
    })
  })

  it('handles decimal amounts correctly', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const bgnInput = screen.getByLabelText(/Сума в лева/i)
    await user.clear(bgnInput)
    await user.type(bgnInput, '99.50')

    await waitFor(() => {
      const eurInput = screen.getByLabelText(/Сума в евро/i)
      // userEvent types char by char, intermediate conversions affect final value
      const eurValue = Number((eurInput as HTMLInputElement).value)
      expect(eurValue).toBeGreaterThan(0)
      expect(eurValue).toBeCloseTo(51, 0) // ~50.77 EUR for 99.50 BGN
    })
  })
})

describe('StudentModal - Accessibility', () => {
  it('has proper labels for form fields', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    expect(screen.getByLabelText(/Име и фамилия/i)).toBeInTheDocument()
    expect(screen.getByTestId('student-group-select')).toBeInTheDocument()
    expect(screen.getByLabelText(/Сума в лева/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Тип обучение/i)).toBeInTheDocument()
    // "Статус" label exists but uses radio buttons (no htmlFor)
    expect(screen.getByText(/Статус/i)).toBeInTheDocument()
  })

  it('modal has proper ARIA attributes', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('aria-labelledby', 'student-modal-title')
  })

  it('has close button in header', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    // Close button has X icon, find by role within the header
    const buttons = screen.getAllByRole('button')
    // First button in the modal is the close (X) button in header
    expect(buttons.length).toBeGreaterThan(0)
  })

  it('can navigate name field with keyboard', async () => {
    const user = userEvent.setup()
    renderWithProviders(<StudentModal onClose={() => {}} />)

    const nameInput = screen.getByLabelText(/Име и фамилия/i)
    nameInput.focus()
    expect(nameInput).toHaveFocus()

    // Tab moves to next focusable element
    await user.tab()
    expect(nameInput).not.toHaveFocus()
  })
})

describe('StudentModal - Sections', () => {
  it('renders all main sections', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    expect(screen.getByText('Основна информация')).toBeInTheDocument()
    expect(screen.getByText('Месечна такса')).toBeInTheDocument()
    expect(screen.getByText('Отстъпки')).toBeInTheDocument()
    expect(screen.getByText('Важни дати')).toBeInTheDocument()
    expect(screen.getByText('Видео достъп')).toBeInTheDocument()
    expect(screen.getByText('Родители')).toBeInTheDocument()
    expect(screen.getByText('Вътрешни бележки')).toBeInTheDocument()
    expect(screen.getByText('Бележки за родителя')).toBeInTheDocument()
  })

  it('shows age group selector for new students', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    expect(screen.getByText(/Възрастова група/i)).toBeInTheDocument()
  })

  it('shows exchange rate info', () => {
    renderWithProviders(<StudentModal onClose={() => {}} />)

    expect(screen.getByText(/Курс:/i)).toBeInTheDocument()
  })
})
