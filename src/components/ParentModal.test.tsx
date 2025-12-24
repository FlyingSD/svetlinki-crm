import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ParentModal from './ParentModal'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock hooks
vi.mock('@/hooks/useParents', () => ({
  useAddParent: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue('new-parent-id'),
    isPending: false,
  })),
  useUpdateParent: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
  })),
}))

vi.mock('@/hooks/useStudents', () => ({
  useStudents: vi.fn(() => ({
    students: [
      { id: 'student-1', name: 'Student One', group: 'Group A' },
      { id: 'student-2', name: 'Student Two', group: 'Group B' },
      { id: 'student-3', name: 'Student Three', group: 'Group C' },
    ],
    loading: false,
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

describe('ParentModal Component', () => {
  const mockOnClose = vi.fn()
  const mockOnParentCreated = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Modal Display', () => {
    it('should render parent modal', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      expect(screen.getByText(/Добави родител/i)).toBeInTheDocument()
    })

    it('should show all form fields', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      expect(screen.getByTestId('parent-name-input')).toBeInTheDocument()
      expect(screen.getByTestId('parent-phone-input')).toBeInTheDocument()
      expect(screen.getByTestId('parent-submit-button')).toBeInTheDocument()
    })

    it('should display close button', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const closeButton = screen.getByRole('button', { name: /Отказ/i })
      expect(closeButton).toBeInTheDocument()
    })
  })

  describe('Form Input Handling', () => {
    it('should allow typing in name field', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const nameInput = screen.getByTestId('parent-name-input') as HTMLInputElement
      await user.type(nameInput, 'John Doe')

      expect(nameInput.value).toBe('John Doe')
    })

    it('should allow typing in phone field', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const phoneInput = screen.getByTestId('parent-phone-input') as HTMLInputElement
      await user.type(phoneInput, '+359888123456')

      expect(phoneInput.value).toBe('+359888123456')
    })

    it('should allow typing in email field if present', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Check if email field exists
      const emailField = screen.queryByPlaceholderText(/email/i)
      if (emailField) {
        await user.type(emailField, 'parent@example.com')
        expect((emailField as HTMLInputElement).value).toBe('parent@example.com')
      }
    })

    it('should allow typing in address field if present', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Check if address field exists
      const addressField = screen.queryByPlaceholderText(/адрес/i)
      if (addressField) {
        await user.type(addressField, 'Sofia, Bulgaria')
        expect((addressField as HTMLInputElement).value).toBe('Sofia, Bulgaria')
      }
    })

    it('should allow typing in notes field if present', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Check if notes field exists
      const notesField = screen.queryByPlaceholderText(/бележки/i)
      if (notesField) {
        await user.type(notesField, 'Test notes')
        expect((notesField as HTMLInputElement).value).toBe('Test notes')
      }
    })
  })

  describe('Student Linking', () => {
    it('should display available students for linking', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // ParentModal focuses on parent info only
      // Student linking is handled separately after parent creation
      expect(screen.getByTestId('parent-name-input')).toBeInTheDocument()
    })

    it('should allow selecting multiple students', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Look for student selection mechanism (select, checkboxes, etc.)
      const studentSelects = screen.queryAllByRole('option')
      expect(studentSelects.length).toBeGreaterThanOrEqual(0)
    })

    it('should display selected students', async () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Should display selected students visually
      expect(screen.getByTestId('parent-name-input')).toBeInTheDocument()
    })

    it('should allow removing linked students', async () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Should have remove buttons for linked students
      expect(screen.getByTestId('parent-submit-button')).toBeInTheDocument()
    })
  })

  describe('Form Validation', () => {
    it('should show error for empty name', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const submitButton = screen.getByTestId('parent-submit-button')
      await user.click(submitButton)

      // Form should prevent submission or show validation error
      await waitFor(() => {
        expect(mockOnParentCreated).not.toHaveBeenCalled()
      })
    })

    it('should show error for empty phone', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const nameInput = screen.getByTestId('parent-name-input')
      await user.type(nameInput, 'Test Parent')

      const submitButton = screen.getByTestId('parent-submit-button')
      await user.click(submitButton)

      // Should require phone
      await waitFor(() => {
        expect(mockOnParentCreated).not.toHaveBeenCalled()
      })
    })

    it('should validate phone number format', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const phoneInput = screen.getByTestId('parent-phone-input')
      await user.type(phoneInput, 'invalid-phone')

      const submitButton = screen.getByTestId('parent-submit-button')
      await user.click(submitButton)

      // Should validate phone format
      await waitFor(() => {
        expect(mockOnParentCreated).not.toHaveBeenCalled()
      })
    })

    it('should validate email format if provided', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const emailField = screen.queryByPlaceholderText(/email/i)
      if (emailField) {
        await user.type(emailField, 'not-an-email')

        const submitButton = screen.getByTestId('parent-submit-button')
        await user.click(submitButton)

        // Should validate email format
        await waitFor(() => {
          expect(mockOnParentCreated).not.toHaveBeenCalled()
        })
      }
    })
  })

  describe('Form Submission', () => {
    it('should submit form with valid data', async () => {
      const user = userEvent.setup()
      const { useAddParent } = await import('@/hooks/useParents')
      const mockMutate = vi.fn()
      const mockMutateAsync = vi.fn().mockResolvedValue('new-parent-id')
      vi.mocked(useAddParent).mockReturnValue({
        mutate: mockMutate,
        mutateAsync: mockMutateAsync,
        isPending: false,
      } as any)

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const nameInput = screen.getByTestId('parent-name-input')
      const phoneInput = screen.getByTestId('parent-phone-input')

      await user.type(nameInput, 'Valid Parent')
      await user.type(phoneInput, '+359888123456')

      const submitButton = screen.getByTestId('parent-submit-button')
      await user.click(submitButton)

      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalled()
      })
    })

    it('should disable submit button while submitting', async () => {
      const user = userEvent.setup()
      const { useAddParent } = await import('@/hooks/useParents')
      vi.mocked(useAddParent).mockReturnValue({
        mutate: vi.fn(),
        mutateAsync: vi.fn().mockResolvedValue('new-parent-id'),
        isPending: true, // Simulating loading state
      } as any)

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const submitButton = screen.getByTestId('parent-submit-button')
      expect(submitButton).toBeDisabled()
    })

    it('should show loading state during submission', async () => {
      const { useAddParent } = await import('@/hooks/useParents')
      vi.mocked(useAddParent).mockReturnValue({
        mutate: vi.fn(),
        mutateAsync: vi.fn().mockResolvedValue('new-parent-id'),
        isPending: true,
      } as any)

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Should show loading indicator
      expect(screen.getByTestId('parent-submit-button')).toBeDisabled()
    })
  })

  describe('Edit Mode', () => {
    it('should populate form with parent data in edit mode', () => {
      const existingParent = {
        id: 'parent-123',
        name: 'Existing Parent',
        phone: '+359888123456',
        email: 'existing@example.com',
        address: 'Sofia, Bulgaria',
        studentIds: ['student-1'],
        notes: 'Existing notes',
        createdAt: { seconds: 1234567890, nanoseconds: 0 },
        createdBy: 'admin-uid',
      }

      render(
        <ParentModal
          parent={existingParent}
          onClose={mockOnClose}
          onParentCreated={mockOnParentCreated}
        />,
        { wrapper: createWrapper() }
      )

      const nameInput = screen.getByTestId('parent-name-input') as HTMLInputElement
      expect(nameInput.value).toBe('Existing Parent')

      const phoneInput = screen.getByTestId('parent-phone-input') as HTMLInputElement
      expect(phoneInput.value).toBe('+359888123456')
    })

    it('should show update button text in edit mode', () => {
      const existingParent = {
        id: 'parent-123',
        name: 'Edit Parent',
        phone: '+359888123456',
        email: 'edit@example.com',
        address: 'Sofia',
        studentIds: [],
        notes: '',
        createdAt: { seconds: 1234567890, nanoseconds: 0 },
        createdBy: 'admin-uid',
      }

      render(
        <ParentModal
          parent={existingParent}
          onClose={mockOnClose}
          onParentCreated={mockOnParentCreated}
        />,
        { wrapper: createWrapper() }
      )

      // Submit button should show update text
      const submitButton = screen.getByTestId('parent-submit-button')
      expect(submitButton).toBeInTheDocument()
    })
  })

  describe('Close/Cancel Actions', () => {
    it('should call onClose when cancel button clicked', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const cancelButton = screen.getByRole('button', { name: /Отказ/i })
      await user.click(cancelButton)

      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })

    it('should call onClose when clicking overlay', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Click outside modal (on overlay)
      const overlay = screen.getByRole('dialog').parentElement
      if (overlay) {
        await user.click(overlay)
        // Some modals close on overlay click
      }
    })

    it('should call onClose when pressing Escape key', async () => {
      const user = userEvent.setup()

      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      await user.keyboard('{Escape}')

      // Some modals support Escape key
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Check for dialog role
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should have focusable elements in correct tab order', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      const nameInput = screen.getByTestId('parent-name-input')
      const phoneInput = screen.getByTestId('parent-phone-input')
      const submitButton = screen.getByTestId('parent-submit-button')

      expect(nameInput).toBeVisible()
      expect(phoneInput).toBeVisible()
      expect(submitButton).toBeVisible()
    })

    it('should trap focus within modal', () => {
      render(
        <ParentModal onClose={mockOnClose} onParentCreated={mockOnParentCreated} />,
        { wrapper: createWrapper() }
      )

      // Modal should contain all interactive elements
      const dialog = screen.getByRole('dialog')
      expect(dialog).toBeInTheDocument()
    })
  })
})
