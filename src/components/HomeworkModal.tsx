import { useState, useEffect, useMemo, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  Calendar,
  BookOpen,
  User,
  FileText,
  MessageSquare,
  CheckCircle2,
  Plus,
  Trash2,
  ListChecks,
  Coins,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAddHomework, useUpdateHomework } from '@/hooks/useHomework'
import { useCreateHomeworkRows } from '@/hooks/useHomeworkRows'
import { useStudents } from '@/hooks/useStudents'
import { useAuth } from '@/hooks/useAuth'
import { useGameSettings } from '@/hooks/useGameSettings'
import { Homework, HomeworkFormValues } from '@/types'
import ErrorAlert from '@/components/ErrorAlert'
import { Timestamp } from 'firebase/firestore'
import { ErrorMessage } from '@/utils/errorMessages'

// Type for homework rows during creation
interface HomeworkRowInput {
  id: string // Temporary ID for React key
  description: string
}

/**
 * HomeworkModal Component
 *
 * ARCHITECTURE PRINCIPLES APPLIED:
 * - SSOT: Uses centralized constants for homework statuses
 * - PoLP: Only Teachers/Admins can create homework (enforced by hooks)
 * - SoC: Separated validation, submission, and rendering logic
 * - DRY: Reuses existing modal patterns from codebase
 * - Clean Code: Clear naming, logical grouping, comments
 * - Loose Coupling: Uses hooks instead of direct Firestore calls
 * - RBAC: Role-based permissions checked in hooks
 */

// SSOT: Homework status options (Single Source of Truth)
const HOMEWORK_STATUS_OPTIONS = ['assigned', 'completed', 'overdue'] as const

interface HomeworkModalProps {
  homework?: Homework | null
  studentId?: string // Pre-select student if provided
  onClose: () => void
  defaultDueDate?: Date // Pre-fill due date when adding from calendar
}

function HomeworkModal({
  homework,
  studentId: initialStudentId,
  onClose,
  defaultDueDate,
}: HomeworkModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  // ============================================================================
  // HOOKS & STATE MANAGEMENT
  // ============================================================================

  const { userData, isAdmin, isTeacher, loading: authLoading } = useAuth()
  const addHomework = useAddHomework()
  const updateHomework = useUpdateHomework()
  const createHomeworkRows = useCreateHomeworkRows()
  const { students } = useStudents()
  const { settings: gameSettings } = useGameSettings()

  // State for homework rows (gamification)
  const [rows, setRows] = useState<HomeworkRowInput[]>([
    { id: crypto.randomUUID(), description: '' },
  ])
  const [newRowDescription, setNewRowDescription] = useState('')

  // Form state
  const [formData, setFormData] = useState<HomeworkFormValues>({
    studentId: initialStudentId || '',
    studentName: '',
    title: '',
    description: '',
    assignedDate: new Date(),
    dueDate: defaultDueDate || new Date(Date?.now() + 7 * 24 * 60 * 60 * 1000), // +7 days default
    status: 'assigned',
    completedDate: undefined,
    grade: undefined,
    teacherNotes: '',
    parentNotes: '',
  })

  // Validation state
  const [errors, setErrors] = useState<ErrorMessage[]>([])
  const [warnings, setWarnings] = useState<ErrorMessage[]>([])

  // ============================================================================
  // EFFECTS
  // ============================================================================

  /**
   * Load existing homework data for editing
   * Handles Timestamp to Date conversion (Firebase compatibility)
   */
  useEffect(() => {
    if (homework) {
      setFormData({
        studentId: homework?.studentId,
        studentName: homework?.studentName,
        title: homework?.title,
        description: homework?.description,
        assignedDate:
          homework?.assignedDate instanceof Timestamp
            ? homework?.assignedDate.toDate()
            : homework?.assignedDate,
        dueDate:
          homework?.dueDate instanceof Timestamp ? homework?.dueDate.toDate() : homework?.dueDate,
        status: homework?.status,
        completedDate:
          homework?.completedDate instanceof Timestamp
            ? homework?.completedDate.toDate()
            : homework?.completedDate,
        grade: homework?.grade,
        teacherNotes: homework?.teacherNotes || '',
        parentNotes: homework?.parentNotes || '',
      })
    }
  }, [homework])

  /**
   * Pre-select student if studentId is provided
   */
  useEffect(() => {
    if (initialStudentId && students?.length > 0 && !homework) {
      const student = students?.find((s) => s.id === initialStudentId)
      if (student) {
        setFormData((prev) => ({
          ...prev,
          studentId: student?.id,
          studentName: student?.name,
        }))
      }
    }
  }, [initialStudentId, students, homework])

  // PERFORMANCE FIX: Memoize activeStudents filter to prevent re-computation on every render
  // IMPORTANT: This MUST be before any early returns to avoid React Hooks order violation
  const activeStudents = useMemo(
    () => students?.filter((s) => s.status === 'active') || [],
    [students]
  )

  // ============================================================================
  // VALIDATION LOGIC (SoC: Separated Concern)
  // ============================================================================

  /**
   * Validates homework form data
   *
   * VALIDATION RULES:
   * - Due date must be after assigned date (ERROR)
   * - Due date > 30 days away (WARNING)
   * - Grade must be 1-6 if provided (ERROR)
   */
  const validateForm = (data: HomeworkFormValues) => {
    const newErrors: ErrorMessage[] = []
    const newWarnings: ErrorMessage[] = []

    // RULE 1: Due date validation
    // Allow same day, but due date cannot be BEFORE assigned date
    if (data?.dueDate < data?.assignedDate) {
      newErrors?.push({
        type: 'error',
        title: 'Невалидна крайна дата',
        message: 'Крайната дата не може да е преди датата на задаване',
        solution: 'Изберете дата след или на същия ден като датата на задаване',
      })
    }

    // RULE 2: Far future due date warning
    const thirtyDaysFromNow = new Date()
    thirtyDaysFromNow?.setDate(thirtyDaysFromNow?.getDate() + 30)
    if (data?.dueDate > thirtyDaysFromNow) {
      newWarnings?.push({
        type: 'warning',
        title: 'Далечна крайна дата',
        message: 'Крайната дата е повече от 30 дни напред',
        solution: 'Проверете дали това е правилно',
      })
    }

    // RULE 3: Grade validation (Bulgarian system: 1-6)
    if (data?.grade !== undefined && (data?.grade < 1 || data?.grade > 6)) {
      newErrors?.push({
        type: 'error',
        title: 'Невалидна оценка',
        message: 'Оценката трябва да е между 1 и 6',
        solution: 'Въведете оценка от 1 до 6 (Български 6-бален)',
      })
    }

    // RULE 4: Assigned date in past warning
    const yesterday = new Date()
    yesterday?.setDate(yesterday?.getDate() - 1)
    if (data?.assignedDate < yesterday) {
      newWarnings?.push({
        type: 'warning',
        title: 'Стара дата на задаване',
        message: 'Датата на задаване е в миналото',
        solution: 'Проверете дали това е правилно',
      })
    }

    setErrors(newErrors)
    setWarnings(newWarnings)

    return newErrors.length === 0 // Return true if no errors
  }

  // ============================================================================
  // FORM HANDLERS (SoC: Event Handling Logic)
  // ============================================================================

  /**
   * Handle student selection
   * Populates studentName from selected student (denormalization)
   */
  const handleStudentChange = (studentId: string) => {
    const selectedStudent = students?.find((s) => s.id === studentId)
    const newFormData = {
      ...formData,
      studentId,
      studentName: selectedStudent?.name || '',
    }
    setFormData(newFormData)
  }

  /**
   * Handle date changes with validation
   */
  const handleDateChange = (field: 'assignedDate' | 'dueDate', value: string) => {
    const newFormData = {
      ...formData,
      [field]: new Date(value),
    }
    setFormData(newFormData)
    validateForm(newFormData) // Re-validate on date change
  }

  /**
   * Handle grade input with validation
   */
  const handleGradeChange = (value: string) => {
    const grade = value === '' ? undefined : Number(value)
    const newFormData = {
      ...formData,
      grade,
    }
    setFormData(newFormData)
    validateForm(newFormData) // Re-validate on grade change
  }

  // ============================================================================
  // ROW MANAGEMENT HANDLERS (GameCenter Integration)
  // ============================================================================

  /**
   * Add a new row to the homework
   */
  const handleAddRow = () => {
    if (newRowDescription.trim()) {
      setRows([...rows, { id: crypto.randomUUID(), description: newRowDescription.trim() }])
      setNewRowDescription('')
    }
  }

  /**
   * Remove a row from the homework
   */
  const handleRemoveRow = (rowId: string) => {
    setRows(rows.filter((r) => r.id !== rowId))
  }

  /**
   * Update a row description
   */
  const handleUpdateRow = (rowId: string, description: string) => {
    setRows(rows.map((r) => (r.id === rowId ? { ...r, description } : r)))
  }

  /**
   * Calculate total potential tokens for all rows
   */
  const totalPotentialTokens = useMemo(() => {
    const validRows = rows.filter((r) => r.description.trim())
    return validRows.length * (gameSettings?.tokensPerHomeworkRow || 1)
  }, [rows, gameSettings?.tokensPerHomeworkRow])

  // ============================================================================
  // FORM SUBMISSION (SoC: Business Logic)
  // ============================================================================

  /**
   * Handle form submission
   *
   * WORKFLOW:
   * 1. Validate form
   * 2. Check student selection
   * 3. Determine CREATE vs UPDATE mode
   * 4. Submit via hooks (with automatic PoLP enforcement)
   * 5. Close modal on success
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Step 1: Validate
    const isValid = validateForm(formData)
    if (!isValid || errors?.length > 0) {
      return // Block submission if validation errors exist
    }

    // Step 2: Check student selection
    const selectedStudent = students?.find((s) => s.id === formData?.studentId)
    if (!selectedStudent && !homework) {
      toast.error('Моля изберете ученик')
      return
    }

    // Step 3: Prepare data for submission
    // Remove undefined values (Firestore doesn't allow undefined, only null or omitted fields)
    const dataToSubmit: any = {
      ...formData,
      studentName: selectedStudent?.name || formData?.studentName,
    }

    // Clean up undefined values before submission
    if (dataToSubmit.completedDate === undefined) {
      delete dataToSubmit.completedDate
    }
    if (dataToSubmit.grade === undefined) {
      delete dataToSubmit.grade
    }

    try {
      // Step 4: Submit (CREATE vs UPDATE)
      if (homework) {
        // UPDATE MODE - No rows modification for existing homework
        await updateHomework?.mutateAsync({
          id: homework?.id,
          data: dataToSubmit,
        })
      } else {
        // CREATE MODE - Create homework + rows
        const homeworkId = await addHomework?.mutateAsync(dataToSubmit)

        // Step 4b: Create homework rows (for GameCenter gamification)
        const validRows = rows.filter((r) => r.description.trim())
        if (homeworkId && validRows.length > 0) {
          await createHomeworkRows?.mutateAsync({
            homeworkId,
            studentId: formData.studentId,
            studentName: selectedStudent?.name || formData.studentName,
            rows: validRows.map((r) => ({ description: r.description.trim() })),
          })
        }
      }

      // Step 5: Close modal on success
      onClose()
    } catch (error) {
      // Error handling is done automatically by hooks (toast notifications)
      console.error('Homework submission error:', error)

      // Show error to user if toast failed
      setErrors([
        {
          type: 'error',
          title: 'Грешка при запазване',
          message:
            error instanceof Error ? error.message : 'Неочаквана грешка при запазване на домашното',
          solution: 'Моля опитайте отново или се свържете с администратор',
        },
      ])
    }
  }

  // ============================================================================
  // PERMISSION CHECK (PoLP: Principle of Least Privilege)
  // ============================================================================

  // Wait for auth to load before checking permissions
  if (authLoading) {
    return (
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        role="presentation"
      >
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // Only Teachers and Admins can create/edit homework
  if (!isAdmin && !isTeacher) {
    return (
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        role="presentation"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <h2 className="text-xl font-bold text-red-600 mb-4">Няма достъп</h2>
          <p className="text-gray-700 mb-6">
            Само учители и администратори могат да създават домашни.
          </p>
          <button onClick={onClose} className="btn btn-primary w-full">
            Затвори
          </button>
        </div>
      </div>
    )
  }

  // ============================================================================
  // RENDER (SoC: UI Layer)
  // ============================================================================

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="homework-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========== GRADIENT HEADER ========== */}
        <div className="bg-gradient-to-r from-teal-500 to-cyan-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="homework-modal-title" className="text-xl font-bold text-white">
                {homework ? 'Редактирай домашно' : 'Задай домашно'}
              </h2>
              <p className="text-white/80 text-sm">
                {homework ? 'Промени данните за домашното' : 'Добави ново домашно за ученик'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-xl transition-colors"
            title="Затвори"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* ========== FORM ========== */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-4">
            {/* ========== ERROR/WARNING ALERTS ========== */}
            {errors?.length > 0 && (
              <div className="space-y-2">
                {errors?.map((error, index) => (
                  <ErrorAlert
                    key={`error-${index}`}
                    error={error}
                    onClose={() => setErrors(errors?.filter((_, i) => i !== index))}
                  />
                ))}
              </div>
            )}

            {warnings?.length > 0 && (
              <div className="space-y-2">
                {warnings?.map((warning, index) => (
                  <ErrorAlert
                    key={`warning-${index}`}
                    error={warning}
                    onClose={() => setWarnings(warnings?.filter((_, i) => i !== index))}
                  />
                ))}
              </div>
            )}

            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* ========== STUDENT SELECTION ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center">
                    <User className="w-4 h-4 text-teal-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Ученик</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.studentId}
                  onChange={(e) => handleStudentChange(e?.target.value)}
                  disabled={!!homework} // Cannot change student when editing
                >
                  <option value="">Избери ученик</option>
                  {activeStudents?.map((student) => (
                    <option key={student?.id} value={student?.id}>
                      {student?.name} - {student?.group}
                    </option>
                  ))}
                </select>
                {homework && (
                  <p className="text-xs text-gray-500 mt-2">
                    Ученикът не може да бъде променен след създаване
                  </p>
                )}
              </div>

              {/* ========== STATUS & GRADE ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Статус и оценка</h3>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Статус</label>
                    <select
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                      value={formData?.status}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          status: e?.target.value as HomeworkFormValues['status'],
                        })
                      }
                    >
                      {HOMEWORK_STATUS_OPTIONS?.map((status) => (
                        <option key={status} value={status}>
                          {status === 'assigned' && 'Зададено'}
                          {status === 'completed' && 'Завършено'}
                          {status === 'overdue' && 'Просрочено'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Оценка <span className="text-gray-400 text-xs">(1-6)</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="6"
                      step="1"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                      placeholder="1-6"
                      value={formData?.grade || ''}
                      onChange={(e) => handleGradeChange(e?.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* ========== HOMEWORK TITLE ========== */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-4 h-4 text-cyan-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Заглавие</h3>
                </div>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Глава 5: Алгебра"
                  value={formData?.title}
                  onChange={(e) => setFormData({ ...formData, title: e?.target.value })}
                />
              </div>

              {/* ========== DESCRIPTION ========== */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Описание</h3>
                </div>
                <textarea
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50 min-h-[100px] resize-y"
                  placeholder="Какво трябва да направят учениците? Включи конкретни инструкции..."
                  value={formData?.description}
                  onChange={(e) => setFormData({ ...formData, description: e?.target.value })}
                />
              </div>

              {/* ========== HOMEWORK ROWS (GameCenter) ========== */}
              {!homework && (
                <div className="lg:col-span-2 bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-5 shadow-sm border border-amber-200">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                        <ListChecks className="w-4 h-4 text-amber-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">Задачи за токени</h3>
                        <p className="text-xs text-gray-500">
                          Всяка задача = {gameSettings?.tokensPerHomeworkRow || 1} токен при
                          изпълнение
                        </p>
                      </div>
                    </div>
                    {rows.filter((r) => r.description.trim()).length > 0 && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 rounded-full">
                        <Coins className="w-4 h-4 text-amber-600" />
                        <span className="text-sm font-semibold text-amber-700">
                          {totalPotentialTokens} токена
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Existing rows */}
                  <div className="space-y-2 mb-3">
                    {rows.map((row, index) => (
                      <div key={row.id} className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-5">{index + 1}.</span>
                        <input
                          type="text"
                          className="flex-1 px-3 py-2 border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-400 focus:border-transparent transition-all bg-white text-sm"
                          placeholder="Описание на задачата..."
                          value={row.description}
                          onChange={(e) => handleUpdateRow(row.id, e.target.value)}
                        />
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Премахни задача"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Add new row */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      className="flex-1 px-3 py-2 border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-400 focus:border-transparent transition-all bg-white text-sm"
                      placeholder="Добави нова задача..."
                      value={newRowDescription}
                      onChange={(e) => setNewRowDescription(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddRow()
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddRow}
                      disabled={!newRowDescription.trim()}
                      className="p-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Добави задача"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-gray-500 mt-3">
                    Учениците ще отбелязват задачите като завършени. Учителите верифицират и дават
                    токени.
                  </p>
                </div>
              )}

              {/* ========== ASSIGNED DATE ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Дата на задаване</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.assignedDate instanceof Date
                      ? formData?.assignedDate?.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) => handleDateChange('assignedDate', e?.target.value)}
                />
              </div>

              {/* ========== DUE DATE ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-orange-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Краен срок</h3>
                </div>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50"
                  value={
                    formData?.dueDate instanceof Date
                      ? formData?.dueDate?.toISOString().split('T')[0]
                      : ''
                  }
                  onChange={(e) => handleDateChange('dueDate', e?.target.value)}
                />
              </div>

              {/* ========== TEACHER NOTES ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-indigo-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Бележки на учителя</h3>
                </div>
                <textarea
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Обратна връзка, забележки за оценяването..."
                  value={formData?.teacherNotes}
                  onChange={(e) => setFormData({ ...formData, teacherNotes: e?.target.value })}
                />
              </div>

              {/* ========== PARENT NOTES ========== */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-pink-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Бележки за родителите</h3>
                </div>
                <textarea
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Опционални бележки за родителите..."
                  value={formData?.parentNotes}
                  onChange={(e) => setFormData({ ...formData, parentNotes: e?.target.value })}
                />
              </div>
            </div>
          </div>

          {/* ========== STICKY FOOTER ========== */}
          <div className="sticky bottom-0 z-20 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
            >
              Отказ
            </button>
            <button
              type="submit"
              disabled={
                addHomework?.isPending ||
                updateHomework?.isPending ||
                createHomeworkRows?.isPending ||
                errors?.length > 0
              }
              className="flex-1 px-6 py-3 bg-gradient-to-r from-teal-500 to-cyan-500 text-white rounded-xl hover:from-teal-600 hover:to-cyan-600 transition-all font-medium shadow-lg shadow-teal-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addHomework?.isPending ||
              updateHomework?.isPending ||
              createHomeworkRows?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  {createHomeworkRows?.isPending ? 'Създава задачи...' : 'Запазва се...'}
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {homework ? 'Запази промени' : 'Задай домашно'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(HomeworkModal)
