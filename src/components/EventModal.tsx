import { useState, useEffect, memo, useMemo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Clock, MapPin, Briefcase, Users, CheckCircle, Search, Calendar, Tag, Palette, FileText } from 'lucide-react'
import { format } from 'date-fns'
import { useAddEvent, useUpdateEvent } from '@/hooks/useEvents'
import { useGroups } from '@/hooks/useGroups'
import { useStudents } from '@/hooks/useStudents'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { Event, EventFormValues } from '@/types'
import { Timestamp } from 'firebase/firestore'
import { eventColors, defaultEventColor } from '@/styles/colors'

interface EventModalProps {
  event?: Event | null
  onClose: () => void
  defaultDate?: Date // Pre-fill date when adding from calendar
}

function EventModal({ event, onClose, defaultDate }: EventModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addEvent = useAddEvent()
  const updateEvent = useUpdateEvent()
  const { groups, loading: loadingGroups } = useGroups()
  const { students, loading: loadingStudents } = useStudents()
  const { config } = useSystemConfig()

  const [formData, setFormData] = useState<EventFormValues>({
    title: '',
    type: (config.eventTypes[0] || 'Урок'),
    group: '',
    businessDescription: '',
    startTime: defaultDate || new Date(),
    endTime: defaultDate ? new Date(defaultDate.getTime() + 60 * 60 * 1000) : new Date(Date?.now() + 60 * 60 * 1000), // +1 hour
    location: '',
    teacherId: '',
    studentIds: [],
    notes: '',
    color: defaultEventColor,
  })

  const [customGroup, setCustomGroup] = useState(false)
  const [studentSearchTerm, setStudentSearchTerm] = useState('')
  const [timeError, setTimeError] = useState<string | null>(null)

  // Load event data if editing
  useEffect(() => {
    if (event) {
      setFormData({
        title: event?.title,
        type: event?.type,
        group: event?.group || '',
        businessDescription: event?.businessDescription || '',
        startTime:
          event?.startTime instanceof Timestamp ? event?.startTime.toDate() : event?.startTime,
        endTime: event?.endTime instanceof Timestamp ? event?.endTime.toDate() : event?.endTime,
        location: event?.location || '',
        teacherId: event?.teacherId || '',
        studentIds: event?.studentIds || [],
        notes: event?.notes || '',
        color: event?.color || defaultEventColor,
      })
    }
  }, [event])

  // Helper to convert Timestamp or Date to Date
  const toDate = (d: Date | Timestamp): Date => {
    return d instanceof Timestamp ? d.toDate() : d
  }

  // Format date for datetime-local input (preserves LOCAL timezone, not UTC!)
  const formatForInput = (date: Date | Timestamp | null): string => {
    if (!date) {return ''}
    const d = toDate(date)
    // Use date-fns format which respects local timezone
    return format(d, "yyyy-MM-dd'T'HH:mm")
  }

  // Auto-adjust end time when start time changes
  const handleStartTimeChange = (newStartTime: Date) => {
    // Calculate current duration (default 1 hour)
    const currentEnd = formData.endTime ? toDate(formData.endTime) : null
    const currentStart = formData.startTime ? toDate(formData.startTime) : null

    const currentDuration = currentEnd && currentStart
      ? currentEnd.getTime() - currentStart.getTime()
      : 60 * 60 * 1000 // 1 hour default

    // Set new end time maintaining the same duration
    const newEndTime = new Date(newStartTime.getTime() + currentDuration)

    setFormData({
      ...formData,
      startTime: newStartTime,
      endTime: newEndTime,
    })
    setTimeError(null)
  }

  // Validate end time when it changes
  const handleEndTimeChange = (newEndTime: Date) => {
    setFormData({ ...formData, endTime: newEndTime })

    const startDate = formData.startTime ? toDate(formData.startTime) : null
    if (startDate && newEndTime <= startDate) {
      setTimeError('Крайният час трябва да е след началния час')
    } else {
      setTimeError(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Validate that end time is after start time
    const startDate = formData.startTime ? toDate(formData.startTime) : null
    const endDate = formData.endTime ? toDate(formData.endTime) : null

    if (startDate && endDate && endDate <= startDate) {
      setTimeError('Крайният час трябва да е след началния час')
      return
    }

    if (event) {
      // Update existing event
      await updateEvent?.mutateAsync({
        id: event?.id,
        data: formData,
      })
    } else {
      // Add new event
      await addEvent?.mutateAsync(formData)
    }

    onClose()
  }

  // Student selection handlers
  const handleToggleStudent = (studentId: string) => {
    const currentIds = formData?.studentIds || []
    if (currentIds?.includes(studentId)) {
      setFormData({ ...formData, studentIds: currentIds?.filter((id) => id !== studentId) })
    } else {
      setFormData({ ...formData, studentIds: [...currentIds, studentId] })
    }
  }

  const handleSelectAllStudents = () => {
    const currentIds = formData?.studentIds || []
    if (currentIds.length === filteredStudents.length && filteredStudents.length > 0) {
      // Deselect all filtered students
      setFormData({
        ...formData,
        studentIds: currentIds?.filter((id) => !filteredStudents?.some((s) => s.id === id)),
      })
    } else {
      // Select all filtered students
      const allFilteredIds = filteredStudents?.map((s) => s.id)
      const newIds = [...new Set([...currentIds, ...allFilteredIds])]
      setFormData({ ...formData, studentIds: newIds })
    }
  }

  const handleClearAllStudents = () => {
    setFormData({ ...formData, studentIds: [] })
  }

  // Filter students by search term and optionally by selected group
  const filteredStudents = useMemo(() => {
    let filtered = students

    // Filter by search term
    if (studentSearchTerm?.trim()) {
      const searchLower = studentSearchTerm?.toLowerCase()
      filtered = filtered?.filter(
        (s) =>
          s.name?.toLowerCase().includes(searchLower) ||
          s.group?.toLowerCase().includes(searchLower) ||
          s.studentCode?.toLowerCase().includes(searchLower)
      )
    }

    // Filter by selected group if applicable
    if (formData?.group && formData?.group?.trim()) {
      filtered = filtered?.filter((s) => s.group === formData?.group)
    }

    // Sort by name
    return filtered?.sort((a, b) => a.name.localeCompare(b.name))
  }, [students, studentSearchTerm, formData?.group])

  // Group students by their group for better organization
  const studentsByGroup = useMemo(() => {
    const grouped: Record<string, typeof filteredStudents> = {}
    filteredStudents?.forEach((student) => {
      const groupName = student?.group || 'Без група'
      if (!grouped[groupName]) {
        grouped[groupName] = []
      }
      grouped[groupName].push(student)
    })
    return grouped
  }, [filteredStudents])

  const selectedStudentIds = formData?.studentIds || []
  const selectedCount = selectedStudentIds.length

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
        aria-labelledby="event-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-hidden animate-scale-in flex flex-col focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header */}
        <div className="bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              <Calendar className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 id="event-modal-title" className="text-xl font-bold text-white">
                {event ? 'Редактиране на събитие' : 'Ново събитие'}
              </h2>
              <p className="text-white/80 text-sm">
                {event ? 'Променете данните за събитието' : 'Добавете ново събитие в календара'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-xl transition-colors"
          >
            <X className="w-6 h-6 text-white" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-4">
            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* Title - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-pink-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-pink-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Заглавие</h3>
                </div>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Урок по ментална аритметика"
                  value={formData?.title}
                  onChange={(e) => setFormData({ ...formData, title: e?.target.value })}
                />
              </div>

              {/* Type */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Tag className="w-4 h-4 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Тип</h3>
                </div>
                <select
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                  value={formData?.type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      type: e?.target.value,
                    })
                  }
                >
                  {config.eventTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {/* Group */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Users className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Група</h3>
                </div>
                {loadingGroups ? (
                  <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 rounded-xl">
                    <div className="w-4 h-4 border-2 border-pink-500 border-t-transparent rounded-full animate-spin" />
                    Зареждане...
                  </div>
                ) : (
                  <>
                    <select
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                      value={customGroup ? '__custom__' : formData?.group || ''}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setCustomGroup(true)
                          setFormData({ ...formData, group: '' })
                        } else {
                          setCustomGroup(false)
                          setFormData({ ...formData, group: e?.target.value })
                        }
                      }}
                    >
                      <option value="">Без група</option>
                      {groups
                        .filter((g) => g.status === 'active')
                        .map((group) => (
                          <option key={group?.id} value={group?.name}>
                            {group?.name} {group?.subject ? `(${group?.subject})` : ''}
                          </option>
                        ))}
                      <option value="__custom__">+ Нова група</option>
                    </select>
                    {customGroup && (
                      <input
                        type="text"
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50 mt-2"
                        placeholder="Име на нова група..."
                        value={formData?.group}
                        onChange={(e) => setFormData({ ...formData, group: e?.target.value })}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Business Description */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Briefcase className="w-4 h-4 text-amber-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Бизнес описание</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Expo 2026, Семинар, Презентация..."
                  value={formData?.businessDescription}
                  onChange={(e) => setFormData({ ...formData, businessDescription: e?.target.value })}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Описание на бизнес събитието (напр. "Expo 2026", "Семинар за родители")
                </p>
              </div>

              {/* Start Time */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                    <Clock className="w-4 h-4 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Начален час</h3>
                </div>
                <input
                  type="datetime-local"
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                  value={formatForInput(formData?.startTime)}
                  onChange={(e) => handleStartTimeChange(new Date(e?.target.value))}
                />
                <p className="text-xs text-gray-500 mt-2">
                  При промяна крайният час се коригира автоматично
                </p>
              </div>

              {/* End Time */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${timeError ? 'bg-red-100' : 'bg-orange-100'}`}>
                    <Clock className={`w-4 h-4 ${timeError ? 'text-red-600' : 'text-orange-600'}`} />
                  </div>
                  <h3 className="font-semibold text-gray-900">Краен час</h3>
                </div>
                <input
                  type="datetime-local"
                  required
                  className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:border-transparent transition-all bg-gray-50 ${
                    timeError ? 'border-red-500 focus:ring-red-500' : 'border-gray-200 focus:ring-pink-500'
                  }`}
                  value={formatForInput(formData?.endTime)}
                  onChange={(e) => handleEndTimeChange(new Date(e?.target.value))}
                />
                {timeError && (
                  <p className="text-xs text-red-600 mt-2">{timeError}</p>
                )}
              </div>

              {/* Location */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <MapPin className="w-4 h-4 text-indigo-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Локация</h3>
                </div>
                <input
                  type="text"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                  placeholder="Зала 1, Онлайн..."
                  value={formData?.location}
                  onChange={(e) => setFormData({ ...formData, location: e?.target.value })}
                />
              </div>

              {/* Color */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                    <Palette className="w-4 h-4 text-rose-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Цвят в календара</h3>
                </div>
                <div className="flex gap-3 flex-wrap">
                  {eventColors.map((color) => (
                    <button
                      key={color?.value}
                      type="button"
                      onClick={() => setFormData({ ...formData, color: color?.value })}
                      className={`w-10 h-10 rounded-xl transition-all ${
                        formData.color === color?.value
                          ? 'ring-4 ring-offset-2 ring-gray-300 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color?.value }}
                      title={color?.name}
                    />
                  ))}
                </div>
              </div>

              {/* Student Selection - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                      <Users className="w-4 h-4 text-cyan-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">
                      Избор на ученици
                      {selectedCount > 0 && (
                        <span className="ml-2 text-sm font-normal text-gray-600">
                          ({selectedCount} избрани)
                        </span>
                      )}
                    </h3>
                  </div>
                  <div className="flex gap-2">
                    {selectedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllStudents}
                        className="text-sm text-red-600 hover:text-red-700 font-medium"
                      >
                        Изчисти
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSelectAllStudents}
                      className="text-sm text-pink-600 hover:text-pink-700 font-medium"
                    >
                      {selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0
                        ? 'Размаркирай всички'
                        : 'Избери всички'}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-gray-500 mb-4">
                  Опционално: Изберете конкретни ученици за това събитие.
                </p>

                {/* Search Bar */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50"
                    placeholder="Търси по име, група или код..."
                    value={studentSearchTerm}
                    onChange={(e) => setStudentSearchTerm(e?.target.value)}
                  />
                  {studentSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setStudentSearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Students List */}
                <div className="border border-gray-200 rounded-xl max-h-64 overflow-y-auto">
                  {loadingStudents ? (
                    <div className="p-8 text-center">
                      <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-gray-500">Зареждане на ученици...</p>
                    </div>
                  ) : filteredStudents.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                      <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>
                        {studentSearchTerm
                          ? 'Няма ученици, отговарящи на търсенето'
                          : formData?.group
                            ? 'Няма ученици в тази група'
                            : 'Няма налични ученици'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {Object.entries(studentsByGroup)?.map(([groupName, groupStudents]) => (
                        <div key={groupName}>
                          {/* Group Header */}
                          <div className="bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700 sticky top-0">
                            {groupName} ({groupStudents?.length})
                          </div>

                          {/* Students in this group */}
                          {groupStudents?.map((student) => {
                            const isSelected = selectedStudentIds?.includes(student?.id)
                            return (
                              <label
                                key={student?.id}
                                className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 transition-colors ${
                                  isSelected ? 'bg-pink-50' : ''
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleToggleStudent(student?.id)}
                                  className="w-5 h-5 text-pink-500 rounded focus:ring-pink-500"
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-gray-900 truncate">{student?.name}</p>
                                  <p className="text-sm text-gray-600 truncate">
                                    Код: {student?.studentCode}
                                    {student?.status === 'inactive' && (
                                      <span className="ml-2 text-red-600">(Неактивен)</span>
                                    )}
                                  </p>
                                </div>
                                {isSelected && <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />}
                              </label>
                            )
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Selection Summary */}
                {selectedCount > 0 && (
                  <div className="mt-3 bg-pink-50 rounded-xl p-3 flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-pink-600" />
                    <p className="text-sm font-medium text-pink-700">
                      {selectedCount} {selectedCount === 1 ? 'ученик избран' : 'ученици избрани'}
                    </p>
                  </div>
                )}
              </div>

              {/* Notes - Full Width */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                    <FileText className="w-4 h-4 text-gray-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Бележки</h3>
                </div>
                <textarea
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all bg-gray-50 min-h-[80px] resize-y"
                  placeholder="Допълнителна информация..."
                  value={formData?.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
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
              disabled={addEvent?.isPending || updateEvent?.isPending || !!timeError}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl hover:from-pink-600 hover:to-rose-600 transition-all font-medium shadow-lg shadow-pink-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addEvent?.isPending || updateEvent?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {event ? 'Запази промените' : 'Добави събитие'}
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
export default memo(EventModal)
