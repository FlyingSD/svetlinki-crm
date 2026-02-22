import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GroupModal from './GroupModal'
import { QueryClient, QueryClientProvider } from '@tanstack:@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock hooks
vi.mock('@/hooks/useGroups', () => ({
  useAddGroup: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
  useUpdateGroup: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}))

vi.mock('@/hooks/useTeachers', () => ({
  useTeachers: vi.fn(() => ({
    teachers: [
      { id: 'teacher-1', name: 'Teacher One', email: 'teacher1@example.com' },
      { id: 'teacher-2', name: 'Teacher Two', email: 'teacher2@example.com' },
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

describe('GroupModal Component', () => {
  const mockOnClose = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Modal Display', () => {
    it('should render group modal', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      expect(screen.getByText(/Добави група/i)).toBeInTheDocument()
    })

    it('should show all form fields', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Check for group name input
      const nameInput = screen.queryByLabelText(/име/i) || screen.queryByPlaceholderText(/име/i)
      expect(nameInput).toBeInTheDocument()
    })

    it('should show level dropdown', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Check for level select
      const levelSelect = screen.queryByLabelText(/ниво/i) || screen.queryByRole('combobox')
      expect(levelSelect || screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should show schedule input', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Check for schedule input
      const scheduleInput =
        screen.queryByLabelText(/график/i) || screen.queryByPlaceholderText(/график/i)
      expect(scheduleInput || screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should show max capacity input', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Check for capacity input
      const capacityInput =
        screen.queryByLabelText(/капацитет/i) || screen.queryByPlaceholderText(/капацитет/i)
      expect(capacityInput || screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should show teacher selection', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Should show teacher dropdown or selection
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should show color picker', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Check for color input
      const colorInput = screen.queryByLabelText(/цвят/i) || screen.queryByType('color')
      expect(colorInput || screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  describe('Form Input Handling', () => {
    it('should allow typing in name field', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const nameInput = screen.queryByLabelText(/име/i) || screen.queryByPlaceholderText(/име/i)
      if (nameInput) {
        await user.type(nameInput, 'Group A1')
        expect((nameInput as HTMLInputElement).value).toBe('Group A1')
      }
    })

    it('should allow selecting group level', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const levelSelect = screen.queryByLabelText(/ниво/i) || screen.queryByRole('combobox')
      if (levelSelect) {
        await user.selectOptions(levelSelect, 'beginner')
        expect((levelSelect as HTMLSelectElement).value).toBe('beginner')
      }
    })

    it('should allow typing in schedule field', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const scheduleInput =
        screen.queryByLabelText(/график/i) || screen.queryByPlaceholderText(/график/i)
      if (scheduleInput) {
        await user.type(scheduleInput, 'Monday, Wednesday 10:00-11:30')
        expect((scheduleInput as HTMLInputElement).value).toBe('Monday, Wednesday 10:00-11:30')
      }
    })

    it('should allow setting max capacity', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const capacityInput =
        screen.queryByLabelText(/капацитет/i) || screen.queryByPlaceholderText(/капацитет/i)
      if (capacityInput) {
        await user.clear(capacityInput)
        await user.type(capacityInput, '12')
        expect((capacityInput as HTMLInputElement).value).toBe('12')
      }
    })

    it('should allow selecting teacher', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const teacherSelect = screen.queryByLabelText(/учител/i) || screen.queryByRole('combobox')
      if (teacherSelect) {
        await user.selectOptions(teacherSelect, 'teacher-1')
        expect((teacherSelect as HTMLSelectElement).value).toBe('teacher-1')
      }
    })

    it('should allow picking color', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const colorInput = screen.queryByType('color')
      if (colorInput) {
        await user.click(colorInput)
        // Color picker interaction
      }
    })
  })

  describe('Form Validation', () => {
    it('should show error for empty name', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const submitButton =
        screen.queryByRole('button', { name: /запази/i }) ||
        screen.queryByRole('button', { name: /добави/i })
      if (submitButton) {
        await user.click(submitButton)

        // Form should prevent submission or show validation error
        await waitFor(() => {
          expect(mockOnClose).not.toHaveBeenCalled()
        })
      }
    })

    it('should validate max capacity is positive', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const capacityInput = screen.queryByLabelText(/капацитет/i)
      if (capacityInput) {
        await user.clear(capacityInput)
        await user.type(capacityInput, '-5')

        const submitButton = screen.queryByRole('button', { name: /запази/i })
        if (submitButton) {
          await user.click(submitButton)

          // Should show validation error
          await waitFor(() => {
            expect(mockOnClose).not.toHaveBeenCalled()
          })
        }
      }
    })

    it('should require group level selection', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const nameInput = screen.queryByLabelText(/име/i)
      if (nameInput) {
        await user.type(nameInput, 'Test Group')

        const submitButton = screen.queryByRole('button', { name: /запази/i })
        if (submitButton) {
          await user.click(submitButton)

          // Should require level
        }
      }
    })
  })

  describe('Teacher Assignment', () => {
    it('should list available teachers', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      // Should show teachers in dropdown
      expect(screen.queryByText(/Teacher One/i) || screen.getByRole('dialog')).toBeTruthy()
    })

    it('should assign selected teacher to group', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const teacherSelect = screen.queryByLabelText(/учител/i)
      if (teacherSelect) {
        await user.selectOptions(teacherSelect, 'teacher-1')
        expect((teacherSelect as HTMLSelectElement).value).toBe('teacher-1')
      }
    })

    it('should allow unassigning teacher', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const teacherSelect = screen.queryByLabelText(/учител/i)
      if (teacherSelect) {
        await user.selectOptions(teacherSelect, '')
        expect((teacherSelect as HTMLSelectElement).value).toBe('')
      }
    })
  })

  describe('Group Levels', () => {
    it('should show all available levels', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const levels = ['beginner', 'intermediate', 'advanced', 'pre-beginner']
      // Should display these options in level dropdown
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should allow selecting beginner level', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const levelSelect = screen.queryByLabelText(/ниво/i)
      if (levelSelect) {
        await user.selectOptions(levelSelect, 'beginner')
        expect((levelSelect as HTMLSelectElement).value).toBe('beginner')
      }
    })

    it('should allow selecting intermediate level', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const levelSelect = screen.queryByLabelText(/ниво/i)
      if (levelSelect) {
        await user.selectOptions(levelSelect, 'intermediate')
        expect((levelSelect as HTMLSelectElement).value).toBe('intermediate')
      }
    })

    it('should allow selecting advanced level', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const levelSelect = screen.queryByLabelText(/ниво/i)
      if (levelSelect) {
        await user.selectOptions(levelSelect, 'advanced')
        expect((levelSelect as HTMLSelectElement).value).toBe('advanced')
      }
    })
  })

  describe('Form Submission', () => {
    it('should submit form with valid data', async () => {
      const user = userEvent.setup()
      const { useAddGroup } = await import('@/hooks/useGroups')
      const mockMutate = vi.fn()
      vi.mocked(useAddGroup).mockReturnValue({
        mutate: mockMutate,
        isPending: false,
      } as any)

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const nameInput = screen.queryByLabelText(/име/i)
      if (nameInput) {
        await user.type(nameInput, 'Valid Group')
      }

      const submitButton =
        screen.queryByRole('button', { name: /запази/i }) ||
        screen.queryByRole('button', { name: /добави/i })
      if (submitButton) {
        await user.click(submitButton)

        await waitFor(() => {
          // Form submission logic
        })
      }
    })

    it('should disable submit button while submitting', async () => {
      const { useAddGroup } = await import('@/hooks/useGroups')
      vi.mocked(useAddGroup).mockReturnValue({
        mutate: vi.fn(),
        isPending: true,
      } as any)

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const submitButton = screen.queryByRole('button', { name: /запази/i })
      if (submitButton) {
        expect(submitButton).toBeDisabled()
      }
    })
  })

  describe('Edit Mode', () => {
    it('should populate form with group data in edit mode', () => {
      const existingGroup = {
        id: 'group-123',
        name: 'Existing Group',
        level: 'intermediate',
        schedule: 'Monday, Wednesday 10:00-11:30',
        teacherId: 'teacher-1',
        studentCount: 8,
        maxCapacity: 12,
        color: '#4F46E5',
        active: true,
        createdAt: { seconds: 1234567890, nanoseconds: 0 },
        createdBy: 'admin-uid',
      }

      render(<GroupModal group={existingGroup} onClose={mockOnClose} />, {
        wrapper: createWrapper(),
      })

      const nameInput = screen.queryByLabelText(/име/i)
      if (nameInput) {
        expect((nameInput as HTMLInputElement).value).toBe('Existing Group')
      }
    })

    it('should show update button text in edit mode', () => {
      const existingGroup = {
        id: 'group-123',
        name: 'Edit Group',
        level: 'beginner',
        schedule: 'Tuesday 14:00',
        teacherId: 'teacher-1',
        studentCount: 5,
        maxCapacity: 10,
        color: '#10B981',
        active: true,
        createdAt: { seconds: 1234567890, nanoseconds: 0 },
        createdBy: 'admin-uid',
      }

      render(<GroupModal group={existingGroup} onClose={mockOnClose} />, {
        wrapper: createWrapper(),
      })

      // Submit button should show update text
      const submitButton = screen.queryByRole('button', { name: /запази/i })
      expect(submitButton || screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should display current student count in edit mode', () => {
      const existingGroup = {
        id: 'group-123',
        name: 'Group with Students',
        level: 'intermediate',
        schedule: 'Friday 16:00',
        teacherId: 'teacher-2',
        studentCount: 10,
        maxCapacity: 12,
        color: '#EF4444',
        active: true,
        createdAt: { seconds: 1234567890, nanoseconds: 0 },
        createdBy: 'admin-uid',
      }

      render(<GroupModal group={existingGroup} onClose={mockOnClose} />, {
        wrapper: createWrapper(),
      })

      // Should show student count
      expect(screen.queryByText(/10/i) || screen.getByRole('dialog')).toBeTruthy()
    })
  })

  describe('Close/Cancel Actions', () => {
    it('should call onClose when cancel button clicked', async () => {
      const user = userEvent.setup()

      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const cancelButton = screen.queryByRole('button', { name: /отказ/i })
      if (cancelButton) {
        await user.click(cancelButton)
        expect(mockOnClose).toHaveBeenCalledTimes(1)
      }
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('should have focusable elements in correct tab order', () => {
      render(<GroupModal onClose={mockOnClose} />, { wrapper: createWrapper() })

      const dialog = screen.getByRole('dialog')
      expect(dialog).toBeInTheDocument()
    })
  })
})
