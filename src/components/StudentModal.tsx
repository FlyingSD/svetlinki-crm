import { useState, useEffect, memo, useMemo, useCallback } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Save,
  Calendar,
  UserPlus,
  Tag,
  Plus,
  Trash2,
  Gamepad2,
  MessageSquare,
  Send,
  Video,
  Film,
  Check,
} from 'lucide-react'
import { useAddStudent, useUpdateStudent } from '@/hooks/useStudents'
import { useGroups } from '@/hooks/useGroups'
import { useParents } from '@/hooks/useParents'
import { useDiscountsByStudent, useAddDiscount, useDeleteDiscount } from '@/hooks/useDiscounts'
import { useVideos, useVideoProfiles, useVideoSettings } from '@/hooks/useVideoSystem'
import { useInitGameProfile } from '@/hooks/useStudentGameProfile'
import { useAuth } from '@/hooks/useAuth'
import { Student, StudentFormValues, Discount, StudyAgeGroup, ParentNote } from '@/types'
import ParentModal from './ParentModal'
import { bgnToEur, eurToBgn, formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Timestamp } from 'firebase/firestore'
import {
  STUDENT_STATUS,
  STUDY_TYPES,
  STUDY_TYPE_OPTIONS,
  STUDENT_STATUS_LABELS,
  CURRENCY,
} from '@/constants/appConstants'
import toast from 'react-hot-toast'

interface StudentModalProps {
  student?: Student | null
  onClose: () => void
  onSuccess?: (student: Student) => void // Callback after successful create/update
}

function StudentModal({ student, onClose, onSuccess }: StudentModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const addStudent = useAddStudent()
  const updateStudent = useUpdateStudent()
  const initGameProfile = useInitGameProfile()
  const { groups, loading: loadingGroups } = useGroups()
  const { parents, loading: loadingParents } = useParents()

  // 🆕 ПРИОРИТЕТ 3.1: Discount management
  const { discounts, loading: loadingDiscounts } = useDiscountsByStudent(student?.id || '')
  const addDiscount = useAddDiscount()
  const deleteDiscount = useDeleteDiscount()

  // 📬 Parent Notes - get current user for note creation
  const { userData } = useAuth()

  // 📹 Video Access System
  const { videos } = useVideos()
  const { profiles: videoProfiles } = useVideoProfiles()
  const { settings: videoSettings } = useVideoSettings()

  const [formData, setFormData] = useState<StudentFormValues>({
    name: '',
    group: '',
    groups: [], // 🔧 FIX: Initialize groups array (required field)
    fee: 0,
    feeEUR: 0,
    baseFee: 0, // 🔧 FIX: Initialize with default value (not undefined)
    discountId: '', // 🔧 FIX: Initialize with empty string (not undefined)
    dueDate: new Date(),
    status: STUDENT_STATUS?.ACTIVE,
    studyType: STUDY_TYPES?.GROUP,
    parentIds: [],
    notes: '',
  })

  const [currencyInput, setCurrencyInput] = useState<'BGN' | 'EUR'>('BGN')
  const [showParentModal, setShowParentModal] = useState(false)
  const [newParentId, setNewParentId] = useState<string | null>(null)

  // 🎮 GameCenter: Възрастова група за определяне на уроци за Level 1
  const [studyAgeGroup, setStudyAgeGroup] = useState<StudyAgeGroup>('7-8')

  // 🆕 ПРИОРИТЕТ 3.1: Discount form state
  const [showDiscountForm, setShowDiscountForm] = useState(false)
  const [discountFormData, setDiscountFormData] = useState({
    type: 'Процент' as 'Процент' | 'Фиксирана сума',
    value: 0,
    reason: '',
    startDate: new Date(),
    endDate: new Date(new Date().setMonth(new Date().getMonth() + 1)), // Default 1 месец напред
  })

  // 🆕 Queue discounts for new students (before they're created)
  const [queuedDiscounts, setQueuedDiscounts] = useState<
    Array<{
      type: 'Процент' | 'Фиксирана сума'
      value: number
      reason: string
      startDate: Date
      endDate: Date
    }>
  >([])

  // 📬 Parent Notes state
  const [parentNotes, setParentNotes] = useState<ParentNote[]>([])
  const [newNoteText, setNewNoteText] = useState('')

  // 📹 Video Access state
  const [videoProfileId, setVideoProfileId] = useState<string>('')
  const [videoOverride, setVideoOverride] = useState<string[]>([])

  // Add newly created parent to the student's parentIds
  useEffect(() => {
    if (newParentId) {
      setFormData((prev) => {
        // Avoid adding duplicate
        if (prev?.parentIds?.includes(newParentId)) {
          return prev
        }
        return {
          ...prev,
          parentIds: [...prev?.parentIds, newParentId],
        }
      })
      setNewParentId(null)
    }
  }, [newParentId])

  // Load student data if editing
  useEffect(() => {
    if (student) {
      setFormData({
        name: student?.name,
        group: student?.group,
        groups: student?.groups || [], // 🔧 FIX: Add groups array (required field)
        // 🔧 FIX: Load baseFee if exists (for students with discount), otherwise load fee
        fee: student?.baseFee || student?.fee,
        // 🔧 FIX: Calculate EUR from base fee (not discounted fee)
        feeEUR: bgnToEur(student?.baseFee || student?.fee),
        dueDate:
          student?.dueDate instanceof Timestamp ? student?.dueDate.toDate() : student?.dueDate,
        dateOfBirth: student?.dateOfBirth
          ? student?.dateOfBirth instanceof Timestamp
            ? student?.dateOfBirth.toDate()
            : student?.dateOfBirth
          : undefined,
        status: student?.status,
        studyType: student?.studyType,
        parentIds: student?.parentIds || [],
        notes: student?.notes || '',
        // 🆕 FIX DISCOUNT BUG: Load baseFee and discountId to preserve discount on edit
        baseFee: student?.baseFee || 0,
        discountId: student?.discountId || '',
      })
      // 📬 Load parent notes
      setParentNotes(student?.parentNotes || [])
      // 📹 Load video access
      setVideoProfileId(student?.videoProfileId || '')
      setVideoOverride(student?.videoOverride || [])
    }
  }, [student])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // 🔧 FIX: Build submitData WITHOUT baseFee/discountId initially
    const { baseFee: _baseFee, discountId: _discountId, ...restFormData } = formData

    const submitData: any = {
      ...restFormData,
      fee: activeDiscount ? finalFee : formData.fee, // Use final discounted fee
      feeEUR: activeDiscount ? finalFeeEUR : formData.feeEUR,
      parentNotes, // 📬 Include parent notes
      // 📹 Include video access
      videoProfileId: videoProfileId || videoSettings?.defaultProfileId || null,
      videoOverride: videoOverride.length > 0 ? videoOverride : null,
    }

    // 🔧 FIX: Remove undefined values - Firebase doesn't accept undefined in updateDoc()
    Object.keys(submitData).forEach((key) => {
      if (submitData[key] === undefined) {
        delete submitData[key]
      }
    })

    // 🔧 FIX DISCOUNT BUG: Preserve baseFee and discountId in two cases:
    // 1. If there's an active discount right now
    // 2. If the student already has a discount (even if activeDiscount is null due to loading issues)
    const shouldPreserveDiscount =
      activeDiscount || (student && (student.baseFee || student.discountId))

    if (shouldPreserveDiscount) {
      // If there's an active discount, use it
      if (activeDiscount) {
        submitData.baseFee = formData.baseFee || formData.fee // Store original fee before discount
        submitData.discountId = activeDiscount.id
      }
      // Otherwise, preserve the existing discount info from the student
      else if (student) {
        submitData.baseFee = student.baseFee
        submitData.discountId = student.discountId
        // Keep the discounted fee, don't overwrite with base fee
        submitData.fee = student.fee
        submitData.feeEUR = student.feeEUR
      }
    }

    if (student) {
      // Update existing student
      await updateStudent?.mutateAsync({
        id: student?.id,
        data: submitData,
      })

      // Call onSuccess with updated student data
      if (onSuccess) {
        onSuccess({ ...student, ...submitData })
      }
    } else {
      // Add new student
      const result = await addStudent?.mutateAsync(submitData)
      const newStudentId = result?.id // 🔧 FIX: Extract ID from result object

      // 🎮 GameCenter: Initialize game profile for new student
      if (newStudentId) {
        try {
          const isIndividual = formData.studyType === 'Индивидуално'
          await initGameProfile.mutateAsync({
            studentId: newStudentId,
            ageGroup: studyAgeGroup,
            isIndividual,
          })
        } catch (error) {
          console.error('Error initializing game profile:', error)
          // Don't block student creation if game profile fails
          toast.error('Ученикът е създаден, но GameCenter профилът не беше инициализиран')
        }
      }

      // 🆕 Apply queued discounts after student creation
      if (newStudentId && queuedDiscounts.length > 0) {
        try {
          for (const discount of queuedDiscounts) {
            await addDiscount.mutateAsync({
              studentId: newStudentId,
              studentName: formData.name,
              type: discount.type,
              value: discount.value,
              reason: discount.reason,
              startDate: discount.startDate,
              endDate: discount.endDate,
              isActive: true,
            })
          }
          toast.success(`Ученикът е създаден с ${queuedDiscounts.length} отстъпка/и`)
        } catch (error) {
          console.error('Error applying queued discounts:', error)
          toast.error('Ученикът е създаден, но отстъпките не бяха приложени')
        }
      }

      // 🆕 Call onSuccess callback with the newly created student
      // We need to fetch the student to get the auto-generated studentCode
      if (onSuccess && newStudentId) {
        // Import getDoc to fetch the newly created student
        const { doc, getDoc } = await import('firebase/firestore')
        const { db } = await import('@/lib/firebase')
        const { COLLECTIONS } = await import('@/lib/collections')

        try {
          const studentDoc = await getDoc(doc(db, COLLECTIONS.STUDENTS, newStudentId))
          if (studentDoc.exists()) {
            const newStudent = { id: studentDoc.id, ...studentDoc.data() } as Student
            onSuccess(newStudent)
            return // Don't close modal, let parent handle it
          }
        } catch (error) {
          console.error('Error fetching newly created student:', error)
        }
      }
    }

    onClose()
  }

  const handleFeeChange = (value: number, currency: 'BGN' | 'EUR') => {
    if (currency === 'BGN') {
      setFormData({
        ...formData,
        fee: value,
        feeEUR: bgnToEur(value),
      })
    } else {
      setFormData({
        ...formData,
        feeEUR: value,
        fee: eurToBgn(value),
      })
    }
  }

  // 🆕 ПРИОРИТЕТ 3.1: Handle discount creation (for both new and existing students)
  const handleAddDiscount = async () => {
    // Validation
    if (!discountFormData.reason.trim()) {
      toast.error('Моля, попълнете причината за отстъпката')
      return
    }

    if (discountFormData.value <= 0) {
      toast.error('Моля, въведете стойност за отстъпката')
      return
    }

    if (student?.id) {
      // Existing student: Save directly to database
      try {
        await addDiscount.mutateAsync({
          studentId: student.id,
          studentName: student.name,
          type: discountFormData.type,
          value: discountFormData.value,
          reason: discountFormData.reason,
          startDate: discountFormData.startDate,
          endDate: discountFormData.endDate,
          isActive: true,
        })

        toast.success('Отстъпката е добавена')
      } catch (error) {
        console.error('Error adding discount:', error)
        return
      }
    } else {
      // New student: Add to queue
      setQueuedDiscounts([
        ...queuedDiscounts,
        {
          type: discountFormData.type,
          value: discountFormData.value,
          reason: discountFormData.reason,
          startDate: discountFormData.startDate,
          endDate: discountFormData.endDate,
        },
      ])

      toast.success('Отстъпката ще бъде добавена след създаване на ученика')
    }

    // Reset form
    setDiscountFormData({
      type: 'Процент',
      value: 0,
      reason: '',
      startDate: new Date(),
      endDate: new Date(new Date().setMonth(new Date().getMonth() + 1)),
    })
    setShowDiscountForm(false)
  }

  // 🆕 ПРИОРИТЕТ 3.1: Handle discount deletion
  const handleDeleteDiscount = async (discountId: string) => {
    if (!confirm('Сигурни ли сте, че искате да изтриете тази отстъпка?')) {
      return
    }

    try {
      await deleteDiscount.mutateAsync(discountId)
    } catch (error) {
      // Error already handled by mutation
      console.error('Error deleting discount:', error)
    }
  }

  // 🆕 Handle queued discount removal (for new students)
  const handleRemoveQueuedDiscount = (index: number) => {
    setQueuedDiscounts(queuedDiscounts.filter((_, i) => i !== index))
    toast.success('Отстъпката е премахната')
  }

  // 📬 Handle adding a new parent note
  const handleAddParentNote = () => {
    if (!newNoteText.trim()) {
      toast.error('Моля, въведете текст на бележката')
      return
    }

    const newNote: ParentNote = {
      id: `note_${Date.now()}`,
      text: newNoteText.trim(),
      createdAt: new Date(),
      createdBy: userData?.id || 'unknown',
      createdByName: userData?.name || 'Учител',
    }

    setParentNotes([...parentNotes, newNote])
    setNewNoteText('')
    toast.success('Бележката е добавена')
  }

  // 📬 Handle removing a parent note
  const handleRemoveParentNote = (noteId: string) => {
    setParentNotes(parentNotes.filter((n) => n.id !== noteId))
    toast.success('Бележката е премахната')
  }

  // 🆕 TASK 1: Calculate final fee based on active discounts
  const { finalFee, finalFeeEUR, activeDiscount } = useMemo(() => {
    // Get active discounts (for existing students)
    const now = new Date()
    const active = discounts?.find(
      (d) => d.isActive && new Date(d.startDate as any) <= now && new Date(d.endDate as any) >= now
    )

    // If no active discount, return base fee
    if (!active) {
      return {
        finalFee: formData.fee,
        finalFeeEUR: formData.feeEUR,
        activeDiscount: null,
      }
    }

    // Calculate discounted fee
    let discountedFee = formData.fee
    if (active.type === 'Процент') {
      discountedFee = formData.fee * (1 - active.value / 100)
    } else if (active.type === 'Фиксирана сума') {
      discountedFee = formData.fee - active.value
    }

    // Ensure fee doesn't go below 0
    discountedFee = Math.max(0, discountedFee)

    return {
      finalFee: discountedFee,
      finalFeeEUR: bgnToEur(discountedFee),
      activeDiscount: active,
    }
  }, [discounts, formData.fee, formData.feeEUR])

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center sm:justify-center z-50 p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-modal-title"
        tabIndex={-1}
        className="bg-gray-50 w-full sm:max-w-4xl max-h-[95dvh] sm:max-h-[90dvh] overflow-y-auto animate-slide-up sm:animate-scale-in rounded-t-3xl sm:rounded-2xl shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header - Bento Style */}
        <div className="bg-gradient-to-r from-blue-500 to-cyan-500 p-4 sm:p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <UserPlus className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
            </div>
            <div>
              <h2 id="student-modal-title" className="text-lg sm:text-2xl font-bold text-white">
                {student ? 'Редактиране на ученик' : 'Нов ученик'}
              </h2>
              {student && <p className="text-white/80 text-sm">Код: {student.studentCode}</p>}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6">
          {/* Bento Grid Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Section: Основна информация */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">Основна информация</h3>
              </div>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label
                    htmlFor="student-name"
                    className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                  >
                    Име и фамилия <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    required
                    data-testid="student-name-input"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="Иван Петров"
                    value={formData?.name}
                    onChange={(e) => setFormData({ ...formData, name: e?.target.value })}
                  />
                </div>

                {/* Group */}
                <div>
                  <label
                    htmlFor="student-group"
                    className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                  >
                    Група
                  </label>
                  {loadingGroups ? (
                    <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-gray-500">Зареждане...</span>
                    </div>
                  ) : (
                    <>
                      <select
                        id="student-group"
                        data-testid="student-group-select"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                        value={formData?.group}
                        onChange={(e) => {
                          const groupValue = e?.target.value
                          setFormData({
                            ...formData,
                            group: groupValue,
                            groups: groupValue ? [groupValue] : [],
                          })

                          // 🎮 AUTO-INHERIT: Set studyAgeGroup from group's level (if not mixed)
                          if (!student) {
                            // Only for new students
                            const selectedGroup = groups.find((g) => g.name === groupValue)
                            if (selectedGroup?.level && selectedGroup.level !== 'Смесено') {
                              setStudyAgeGroup(selectedGroup.level as StudyAgeGroup)
                            }
                          }
                        }}
                      >
                        <option value="">Изберете група</option>
                        {groups
                          .filter((g) => g.status === 'active')
                          .map((group) => (
                            <option key={group?.id} value={group?.name}>
                              {group?.name} {group?.subject ? `(${group?.subject})` : ''}
                            </option>
                          ))}
                      </select>
                      {groups.filter((g) => g.status === 'active').length === 0 && (
                        <p className="text-xs text-amber-600 mt-1">
                          Няма активни групи. Създайте група от меню Групи.
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Study Type */}
                <div>
                  <label
                    htmlFor="student-study-type"
                    className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                  >
                    Тип обучение <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="student-study-type"
                    required
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    value={formData?.studyType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        studyType: e?.target
                          .value as (typeof STUDY_TYPES)[keyof typeof STUDY_TYPES],
                      })
                    }
                  >
                    {STUDY_TYPE_OPTIONS?.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 🎮 Age Group for GameCenter */}
                {!student &&
                  (() => {
                    const selectedGroup = groups.find((g) => g.name === formData?.group)
                    const isMixedGroup = selectedGroup?.level === 'Смесено'

                    return (
                      <div>
                        <label
                          htmlFor="student-age-group"
                          className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                        >
                          <span className="flex items-center gap-1">
                            <Gamepad2 className="w-3 h-3" />
                            Възрастова група
                            {isMixedGroup && <span className="text-amber-500">⚠️</span>}
                          </span>
                        </label>
                        <select
                          id="student-age-group"
                          className={`w-full px-4 py-3 bg-gray-50 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900 ${
                            isMixedGroup ? 'border-amber-300 bg-amber-50' : 'border-gray-200'
                          }`}
                          value={studyAgeGroup}
                          onChange={(e) => setStudyAgeGroup(e.target.value as StudyAgeGroup)}
                        >
                          <option value="5-6">5-6 години (26 урока)</option>
                          <option value="7-8">7-8 години (16 урока)</option>
                          <option value="9-12">9-12 години (10 урока)</option>
                        </select>
                        <p
                          className={`text-xs mt-1 flex items-center gap-1 ${isMixedGroup ? 'text-amber-600 font-medium' : 'text-gray-500'}`}
                        >
                          <Gamepad2 className="w-3 h-3" />
                          {isMixedGroup
                            ? 'Смесена група - изберете ръчно!'
                            : 'За GameCenter прогресия'}
                        </p>
                      </div>
                    )
                  })()}
              </div>
            </div>

            {/* Section: Месечна такса */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-bold text-gray-900">Месечна такса</h3>
              </div>

              <div className="space-y-4">
                {/* BGN */}
                <div>
                  <label
                    htmlFor="student-fee"
                    className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                  >
                    Сума в лева <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="student-fee"
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="0.00"
                      value={formData?.fee || ''}
                      onChange={(e) => handleFeeChange(Number(e?.target.value), 'BGN')}
                      onFocus={() => setCurrencyInput('BGN')}
                    />
                    <div className="px-4 py-3 bg-emerald-100 text-emerald-700 rounded-xl font-semibold flex items-center">
                      BGN
                    </div>
                  </div>
                  {activeDiscount && (
                    <p className="text-sm text-emerald-600 mt-2 flex items-center gap-1">
                      <span className="line-through text-gray-400">
                        {formatCurrency(formData.fee, 'BGN')}
                      </span>
                      <span>→</span>
                      <span className="font-semibold">{formatCurrency(finalFee, 'BGN')}</span>
                      <span className="text-xs bg-emerald-100 px-2 py-0.5 rounded-full">
                        -
                        {activeDiscount.type === 'Процент'
                          ? `${activeDiscount.value}%`
                          : formatCurrency(activeDiscount.value, 'BGN')}
                      </span>
                    </p>
                  )}
                </div>

                {/* EUR */}
                <div>
                  <label
                    htmlFor="student-fee-eur"
                    className="block text-xs text-gray-500 uppercase tracking-wider mb-1"
                  >
                    Сума в евро
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="student-fee-eur"
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="0.00"
                      value={formData?.feeEUR || ''}
                      onChange={(e) => handleFeeChange(Number(e?.target.value), 'EUR')}
                      onFocus={() => setCurrencyInput('EUR')}
                    />
                    <div className="px-4 py-3 bg-blue-100 text-blue-700 rounded-xl font-semibold flex items-center">
                      EUR
                    </div>
                  </div>
                  {activeDiscount && (
                    <p className="text-sm text-blue-600 mt-2">
                      <span className="line-through text-gray-400">
                        {formatCurrency(formData.feeEUR, 'EUR')}
                      </span>
                      {' → '}
                      <span className="font-semibold">{formatCurrency(finalFeeEUR, 'EUR')}</span>
                    </p>
                  )}
                </div>

                <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl">
                  💡 Курс: 1 EUR = {CURRENCY?.BGN_TO_EUR_RATE} BGN
                </p>
              </div>
            </div>

            {/* Section: Отстъпки */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Tag className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Отстъпки</h3>
                  {!student && queuedDiscounts.length > 0 && (
                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full">
                      {queuedDiscounts.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowDiscountForm(!showDiscountForm)}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {showDiscountForm ? 'Откажи' : 'Добави'}
                </button>
              </div>

              {/* Discount Form */}
              {showDiscountForm && (
                <div className="bg-purple-50 rounded-xl p-4 mb-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                        Тип
                      </label>
                      <select
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                        value={discountFormData.type}
                        onChange={(e) =>
                          setDiscountFormData({
                            ...discountFormData,
                            type: e.target.value as 'Процент' | 'Фиксирана сума',
                          })
                        }
                      >
                        <option value="Процент">Процент (%)</option>
                        <option value="Фиксирана сума">Фиксирана (BGN)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                        Стойност
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                        placeholder={discountFormData.type === 'Процент' ? '10' : '50'}
                        value={discountFormData.value || ''}
                        onChange={(e) =>
                          setDiscountFormData({
                            ...discountFormData,
                            value: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                      Причина
                    </label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-white border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                      placeholder="Напр. Втори член на семейството"
                      value={discountFormData.reason}
                      onChange={(e) =>
                        setDiscountFormData({
                          ...discountFormData,
                          reason: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                        От
                      </label>
                      <input
                        type="date"
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                        value={
                          discountFormData.startDate instanceof Date &&
                          !isNaN(discountFormData.startDate.getTime())
                            ? discountFormData.startDate.toISOString().split('T')[0]
                            : ''
                        }
                        onChange={(e) => {
                          const dateValue = e.target.value
                          if (!dateValue) {
                            return
                          }
                          const newDate = new Date(dateValue)
                          if (isNaN(newDate.getTime())) {
                            return
                          }
                          setDiscountFormData({ ...discountFormData, startDate: newDate })
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                        До
                      </label>
                      <input
                        type="date"
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm"
                        value={
                          discountFormData.endDate instanceof Date &&
                          !isNaN(discountFormData.endDate.getTime())
                            ? discountFormData.endDate.toISOString().split('T')[0]
                            : ''
                        }
                        onChange={(e) => {
                          const dateValue = e.target.value
                          if (!dateValue) {
                            return
                          }
                          const newDate = new Date(dateValue)
                          if (isNaN(newDate.getTime())) {
                            return
                          }
                          setDiscountFormData({ ...discountFormData, endDate: newDate })
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddDiscount}
                    disabled={addDiscount.isPending}
                    className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg transition-colors text-sm"
                  >
                    {addDiscount.isPending ? 'Добавяне...' : 'Запази отстъпка'}
                  </button>
                </div>
              )}

              {/* Queued Discounts (for new students) */}
              {!student && queuedDiscounts.length > 0 && (
                <div className="space-y-2">
                  {queuedDiscounts.map((discount, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-purple-50 rounded-xl"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-purple-700">
                            {discount.type === 'Процент'
                              ? `${discount.value}%`
                              : formatCurrency(discount.value, 'BGN')}
                          </span>
                          <span className="px-2 py-0.5 bg-purple-200 text-purple-700 text-xs rounded-full">
                            В опашка
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{discount.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveQueuedDiscount(index)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Active Discounts List (for existing students) */}
              {student &&
                (loadingDiscounts ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : discounts.filter((d) => d.isActive).length > 0 ? (
                  <div className="space-y-2">
                    {discounts
                      .filter((d) => d.isActive)
                      .map((discount) => {
                        const startDate =
                          discount.startDate instanceof Date
                            ? discount.startDate
                            : discount.startDate?.toDate?.() || new Date()
                        const endDate =
                          discount.endDate instanceof Date
                            ? discount.endDate
                            : discount.endDate?.toDate?.() || new Date()
                        const now = new Date()
                        const isActive = startDate <= now && endDate >= now

                        return (
                          <div
                            key={discount.id}
                            className={`flex items-center justify-between p-3 rounded-xl ${isActive ? 'bg-emerald-50' : 'bg-amber-50'}`}
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-purple-700">
                                  {discount.type === 'Процент'
                                    ? `${discount.value}%`
                                    : formatCurrency(discount.value, 'BGN')}
                                </span>
                                <span
                                  className={`px-2 py-0.5 text-xs rounded-full ${isActive ? 'bg-emerald-200 text-emerald-700' : 'bg-amber-200 text-amber-700'}`}
                                >
                                  {isActive ? 'Активна' : endDate < now ? 'Изтекла' : 'Предстояща'}
                                </span>
                              </div>
                              <p className="text-sm text-gray-600 mt-1">{discount.reason}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteDiscount(discount.id)}
                              disabled={deleteDiscount.isPending}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )
                      })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-3">Няма активни отстъпки</p>
                ))}
            </div>

            {/* Section: Дати */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="font-bold text-gray-900">Важни дати</h3>
              </div>

              <div className="space-y-4">
                {/* Due Date */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Дата на падеж <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    value={
                      formData?.dueDate instanceof Date && !isNaN(formData?.dueDate.getTime())
                        ? formData?.dueDate?.toISOString().split('T')[0]
                        : ''
                    }
                    onChange={(e) => {
                      const dateValue = e?.target.value
                      if (!dateValue) {
                        return
                      }
                      const newDate = new Date(dateValue)
                      if (isNaN(newDate.getTime())) {
                        return
                      }
                      setFormData({ ...formData, dueDate: newDate })
                    }}
                  />
                  <p className="text-xs text-gray-500 mt-1">За месечна такса</p>
                </div>

                {/* Date of Birth */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Дата на раждане
                  </label>
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    value={
                      formData?.dateOfBirth instanceof Date &&
                      !isNaN(formData?.dateOfBirth.getTime())
                        ? formData?.dateOfBirth?.toISOString().split('T')[0]
                        : ''
                    }
                    onChange={(e) => {
                      const dateValue = e?.target.value
                      if (!dateValue) {
                        setFormData({ ...formData, dateOfBirth: undefined })
                        return
                      }
                      const newDate = new Date(dateValue)
                      if (isNaN(newDate.getTime())) {
                        return
                      }
                      setFormData({ ...formData, dateOfBirth: newDate })
                    }}
                  />
                  <p className="text-xs text-gray-500 mt-1">Опционално</p>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
                    Статус
                  </label>
                  <div className="flex gap-3">
                    <label
                      className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl cursor-pointer transition-all ${formData.status === STUDENT_STATUS?.ACTIVE ? 'bg-emerald-100 border-2 border-emerald-500 text-emerald-700' : 'bg-gray-50 border-2 border-gray-200 text-gray-600'}`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value={STUDENT_STATUS?.ACTIVE}
                        checked={formData.status === STUDENT_STATUS?.ACTIVE}
                        onChange={() =>
                          setFormData({ ...formData, status: STUDENT_STATUS?.ACTIVE })
                        }
                        className="sr-only"
                      />
                      <span className="font-medium">
                        {STUDENT_STATUS_LABELS[STUDENT_STATUS?.ACTIVE]}
                      </span>
                    </label>
                    <label
                      className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl cursor-pointer transition-all ${formData.status === STUDENT_STATUS?.INACTIVE ? 'bg-gray-200 border-2 border-gray-500 text-gray-700' : 'bg-gray-50 border-2 border-gray-200 text-gray-600'}`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value={STUDENT_STATUS?.INACTIVE}
                        checked={formData.status === STUDENT_STATUS?.INACTIVE}
                        onChange={() =>
                          setFormData({ ...formData, status: STUDENT_STATUS?.INACTIVE })
                        }
                        className="sr-only"
                      />
                      <span className="font-medium">
                        {STUDENT_STATUS_LABELS[STUDENT_STATUS?.INACTIVE]}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Section: Видео достъп */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                  <Video className="w-4 h-4 text-rose-600" />
                </div>
                <h3 className="font-bold text-gray-900">Видео достъп</h3>
              </div>

              <div className="space-y-4">
                {/* Profile Selection */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Профил за достъп
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all text-gray-900"
                    value={videoProfileId}
                    onChange={(e) => setVideoProfileId(e.target.value)}
                  >
                    <option value="">
                      {videoSettings?.defaultProfileId
                        ? `По подразбиране (${videoProfiles.find((p) => p.id === videoSettings.defaultProfileId)?.name || 'Неизвестен'})`
                        : 'Без профил'}
                    </option>
                    {videoProfiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name}
                        {profile.type === 'all'
                          ? ' (Всички видеа)'
                          : profile.type === 'range'
                            ? ` (${profile.videoRange?.from}-${profile.videoRange?.to})`
                            : profile.type === 'progressive'
                              ? ` (Прогресивно: +${profile.progressiveSettings?.videosPerUnlock || 1}/${profile.progressiveSettings?.lessonsPerUnlock || 5} урока)`
                              : ` (${profile.videoIds?.length || 0} видеа)`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Video Override - Additional videos */}
                {videos.filter((v) => v.isActive).length > 0 && (
                  <div>
                    <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
                      <span className="flex items-center gap-1">
                        <Film className="w-3 h-3" />
                        Допълнителни видеа
                      </span>
                    </label>
                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                      {videos
                        .filter((v) => v.isActive)
                        .sort((a, b) => a.order - b.order)
                        .map((video) => {
                          const isSelected = videoOverride.includes(video.id)
                          return (
                            <label
                              key={video.id}
                              className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${
                                isSelected ? 'bg-rose-50' : 'hover:bg-gray-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setVideoOverride([...videoOverride, video.id])
                                  } else {
                                    setVideoOverride(videoOverride.filter((id) => id !== video.id))
                                  }
                                }}
                                className="w-4 h-4 text-rose-500 rounded focus:ring-rose-500"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  #{video.order} {video.title}
                                </p>
                              </div>
                              {isSelected && (
                                <Check className="w-4 h-4 text-rose-500 flex-shrink-0" />
                              )}
                            </label>
                          )
                        })}
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Тези видеа ще са достъпни допълнително към профила
                    </p>
                  </div>
                )}

                {videoProfiles.length === 0 && videos.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">
                    Няма налични видеа или профили. Добавете от Административни настройки → Видео
                    достъп.
                  </p>
                )}
              </div>
            </div>

            {/* Section: Родители - Full Width */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                    <UserPlus className="w-4 h-4 text-rose-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Родители</h3>
                  {formData?.parentIds?.length > 0 && (
                    <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-xs rounded-full">
                      {formData.parentIds.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowParentModal(true)}
                  data-testid="create-parent-button"
                  className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Нов родител
                </button>
              </div>

              {loadingParents ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {/* Selected Parents */}
                  {formData?.parentIds?.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                      {formData?.parentIds?.map((parentId) => {
                        const parent = parents?.find((p) => p?.id === parentId)
                        return parent ? (
                          <div
                            key={parentId}
                            className="flex items-center gap-3 p-3 bg-gradient-to-r from-rose-50 to-orange-50 rounded-xl"
                          >
                            <div className="w-10 h-10 bg-gradient-to-br from-rose-400 to-orange-500 rounded-xl flex items-center justify-center text-white font-bold shadow-md">
                              {parent?.name?.charAt(0) || '?'}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-gray-900 truncate">{parent?.name}</p>
                              <p className="text-sm text-gray-500 truncate">{parent?.phone}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setFormData({
                                  ...formData,
                                  parentIds: formData?.parentIds?.filter((id) => id !== parentId),
                                })
                              }
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : null
                      })}
                    </div>
                  )}

                  {/* Available Parents - Clickable List */}
                  <div className="border border-gray-200 rounded-xl max-h-[200px] overflow-y-auto">
                    {parents?.filter((p) => !formData?.parentIds?.includes(p?.id)).length === 0 ? (
                      <p className="text-center text-gray-400 py-6">Всички родители са добавени</p>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {parents
                          ?.filter((p) => !formData?.parentIds?.includes(p?.id))
                          .map((parent) => (
                            <button
                              key={parent?.id}
                              type="button"
                              onClick={() =>
                                setFormData({
                                  ...formData,
                                  parentIds: [...(formData?.parentIds || []), parent?.id],
                                })
                              }
                              className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors text-left"
                            >
                              <div className="w-8 h-8 bg-gray-200 rounded-lg flex items-center justify-center text-gray-600 font-medium">
                                {parent?.name?.charAt(0) || '?'}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-gray-900 truncate">{parent?.name}</p>
                                <p className="text-sm text-gray-500 truncate">{parent?.phone}</p>
                              </div>
                              <Plus className="w-5 h-5 text-gray-400" />
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Section: Вътрешни бележки (само за учители) */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-cyan-600" />
                </div>
                <h3 className="font-bold text-gray-900">Вътрешни бележки</h3>
                <span className="text-xs text-gray-400">(само за учители)</span>
              </div>
              <textarea
                className="w-full h-24 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all text-gray-900"
                placeholder="Вътрешна информация за ученика (не се вижда от родители)..."
                value={formData?.notes}
                onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
              />
            </div>

            {/* Section: Бележки за родителя (видими в Parent Portal) */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-indigo-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">Бележки за родителя</h3>
                  {parentNotes.length > 0 && (
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-xs rounded-full">
                      {parentNotes.length}
                    </span>
                  )}
                </div>
                <span className="text-xs text-indigo-500">Вижда се в Parent Portal</span>
              </div>

              {/* Add new note input */}
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-gray-900"
                  placeholder="Напиши бележка за родителя..."
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddParentNote()
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddParentNote}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Добави
                </button>
              </div>

              {/* Parent notes list (small icons/chips) */}
              {parentNotes.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {parentNotes.map((note, index) => {
                    const noteDate =
                      note.createdAt instanceof Date
                        ? note.createdAt
                        : 'toDate' in note.createdAt
                          ? note.createdAt.toDate()
                          : new Date()

                    return (
                      <div
                        key={note.id}
                        className={`flex items-start gap-3 p-3 rounded-xl ${
                          index % 2 === 0 ? 'bg-indigo-50' : 'bg-purple-50'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800 break-words">{note.text}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-gray-500">{formatDate(noteDate)}</span>
                            <span className="text-xs text-gray-400">•</span>
                            <span className="text-xs text-gray-500">{note.createdByName}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveParentNote(note.id)}
                          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-4">Няма бележки за родителя</p>
              )}
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="sticky bottom-0 z-20 mt-4 -mx-4 sm:-mx-6 px-4 sm:px-6 py-4 bg-gray-50 border-t border-gray-200 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 bg-white border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
            >
              Отказ
            </button>
            <button
              type="submit"
              disabled={addStudent?.isPending || updateStudent?.isPending}
              data-testid="student-submit-button"
              className="flex-1 py-3 px-4 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-blue-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {addStudent?.isPending || updateStudent?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {student ? 'Запази' : 'Добави ученик'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ParentModal for creating new parent */}
      {showParentModal && (
        <ParentModal
          onClose={() => setShowParentModal(false)}
          onParentCreated={(parentId) => {
            setNewParentId(parentId)
            setShowParentModal(false)
            toast?.success('Родител създаден успешно! Автоматично добавен към ученика.')
          }}
        />
      )}
    </div>
  )
}

// PERFORMANCE FIX: Wrap in React.memo to prevent unnecessary re-renders
export default memo(StudentModal)
