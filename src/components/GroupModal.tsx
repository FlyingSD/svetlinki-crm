import { useState, useEffect, memo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import { X, Save, Calendar, Plus, Trash2, Video } from 'lucide-react'
import { useAddGroup, useUpdateGroup } from '@/hooks/useGroups'
import { useTeachers } from '@/hooks/useTeachers'
import { useVideoProfiles } from '@/hooks/useVideoSystem'
import { Group } from '@/types'
import { bgnToEur, eurToBgn } from '@/utils/formatters'
import { Timestamp } from 'firebase/firestore'
import {
  GROUP_STATUS,
  GROUP_STATUS_OPTIONS,
  GROUP_STATUS_LABELS,
  GROUP_LEVEL_OPTIONS,
  GROUP_LEVEL_LABELS,
  DAYS_OF_WEEK_OPTIONS,
} from '@/constants/appConstants'

interface GroupModalProps {
  group?: Group | null
  onClose: () => void
}

interface ScheduleItem {
  dayOfWeek: string
  startTime: string
  endTime: string
  location?: string
}

function GroupModal({ group, onClose }: GroupModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const addGroup = useAddGroup()
  const updateGroup = useUpdateGroup()

  // Fetch teachers using hook (HIGH PRIORITY FIX: Extracted direct Firestore query)
  const { teachers, loading: loadingTeachers } = useTeachers()

  // Fetch video profiles for the dropdown
  const { profiles: videoProfiles, loading: loadingVideoProfiles } = useVideoProfiles()

  const [formData, setFormData] = useState<{
    name: string
    description: string
    teacherId: string
    teacherName: string
    subject: string
    level: string
    price: number
    priceEUR: number
    capacity: number | undefined
    currentStudents: number
    status: 'active' | 'inactive' | 'archived'
    startDate: Date | undefined
    endDate: Date | undefined
    notes: string
    videoProfileId: string
  }>({
    name: '',
    description: '',
    teacherId: '',
    teacherName: '',
    subject: '',
    level: '',
    price: 0,
    priceEUR: 0,
    capacity: undefined,
    currentStudents: 0,
    status: GROUP_STATUS?.ACTIVE,
    startDate: undefined,
    endDate: undefined,
    notes: '',
    videoProfileId: '',
  })

  const [schedule, setSchedule] = useState<ScheduleItem[]>([])

  // Load group data if editing
  useEffect(() => {
    if (group) {
      setFormData({
        name: group?.name,
        description: group?.description || '',
        teacherId: group?.teacherId || '',
        teacherName: group?.teacherName || '',
        subject: group?.subject || '',
        level: group?.level || '',
        price: group?.price,
        priceEUR: group?.priceEUR || 0,
        capacity: group?.capacity,
        currentStudents: group?.currentStudents,
        status: group?.status,
        startDate:
          group?.startDate instanceof Timestamp ? group?.startDate.toDate() : group?.startDate,
        endDate: group?.endDate instanceof Timestamp ? group?.endDate.toDate() : group?.endDate,
        notes: group?.notes || '',
        videoProfileId: group?.videoProfileId || '',
      })

      // Load schedule if exists
      if (group?.schedule && group?.schedule.length > 0) {
        setSchedule(group?.schedule)
      }
    }
  }, [group])

  const handleSubmit = async (e: React.FormEvent) => {
    e?.preventDefault()

    // Build the update data (only include defined values)
    const groupData: Partial<Group> = {
      name: formData.name,
      level: formData.level as Group['level'],
      price: formData.price,
      priceEUR: formData.priceEUR,
      currentStudents: formData.currentStudents,
      status: formData.status,
      // Schedule - always include, empty array if no schedule
      schedule:
        schedule.length > 0
          ? schedule.map((s) => ({
              dayOfWeek: s.dayOfWeek as
                | 'Понеделник'
                | 'Вторник'
                | 'Сряда'
                | 'Четвъртък'
                | 'Петък'
                | 'Събота'
                | 'Неделя',
              startTime: s.startTime,
              endTime: s.endTime,
              ...(s.location ? { location: s.location } : {}),
            }))
          : [],
    }

    // Only add optional fields if they have values (Firestore doesn't accept undefined)
    if (formData.description) {
      groupData.description = formData.description
    }
    if (formData.teacherId) {
      groupData.teacherId = formData.teacherId
    }
    if (formData.teacherName) {
      groupData.teacherName = formData.teacherName
    }
    if (formData.subject) {
      groupData.subject = formData.subject
    }
    if (formData.capacity !== undefined) {
      groupData.capacity = formData.capacity
    }
    if (formData.startDate) {
      groupData.startDate = formData.startDate
    }
    if (formData.endDate) {
      groupData.endDate = formData.endDate
    }
    if (formData.notes) {
      groupData.notes = formData.notes
    }
    if (formData.videoProfileId) {
      groupData.videoProfileId = formData.videoProfileId
    }

    console.log('📅 GroupModal saving schedule:', schedule)
    console.log('📦 GroupModal saving data:', groupData)

    if (group) {
      // Update existing group
      await updateGroup?.mutateAsync({
        id: group?.id,
        data: groupData,
      })
    } else {
      // Add new group
      await addGroup?.mutateAsync(groupData as any)
    }

    onClose()
  }

  const handlePriceChange = (value: number, currency: 'BGN' | 'EUR') => {
    if (currency === 'BGN') {
      setFormData({
        ...formData,
        price: value,
        priceEUR: bgnToEur(value),
      })
    } else {
      setFormData({
        ...formData,
        priceEUR: value,
        price: eurToBgn(value),
      })
    }
  }

  const handleTeacherChange = (teacherId: string) => {
    const teacher = teachers?.find((t) => t.id === teacherId)
    setFormData({
      ...formData,
      teacherId,
      teacherName: teacher?.name || '',
    })
  }

  const addScheduleItem = () => {
    setSchedule([
      ...schedule,
      {
        dayOfWeek: DAYS_OF_WEEK_OPTIONS[0],
        startTime: '17:00',
        endTime: '18:00',
        location: '',
      },
    ])
  }

  const removeScheduleItem = (index: number) => {
    setSchedule(schedule?.filter((_, i) => i !== index))
  }

  const updateScheduleItem = (index: number, field: keyof ScheduleItem, value: string) => {
    const newSchedule = [...schedule]
    newSchedule[index] = { ...newSchedule[index], [field]: value }
    setSchedule(newSchedule)
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-2 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95dvh] sm:max-h-[90dvh] overflow-y-auto animate-scale-in focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient Header - Bento Style */}
        <div className="bg-gradient-to-r from-violet-500 to-purple-500 p-4 sm:p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Calendar className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
            </div>
            <div>
              <h2 id="group-modal-title" className="text-lg sm:text-2xl font-bold text-white">
                {group ? 'Редактиране на група' : 'Нова група'}
              </h2>
              {group && <p className="text-white/80 text-sm">{group.name}</p>}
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
                <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-violet-600" />
                </div>
                <h3 className="font-bold text-gray-900">Основна информация</h3>
              </div>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Име на групата <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="Група по китара - напреднали"
                    value={formData?.name}
                    onChange={(e) => setFormData({ ...formData, name: e?.target.value })}
                  />
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Предмет
                  </label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="Китара, Абакус, Рисуване..."
                    value={formData?.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e?.target.value })}
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Описание
                  </label>
                  <textarea
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all text-gray-900 min-h-[80px] resize-y"
                    placeholder="Кратко описание на групата..."
                    value={formData?.description}
                    onChange={(e) => setFormData({ ...formData, description: e?.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section: Учител и ниво */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">Учител и ниво</h3>
              </div>

              <div className="space-y-4">
                {/* Teacher */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Учител
                  </label>
                  {loadingTeachers ? (
                    <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-gray-500">Зареждане...</span>
                    </div>
                  ) : (
                    <select
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                      value={formData?.teacherId}
                      onChange={(e) => handleTeacherChange(e?.target.value)}
                    >
                      <option value="">Без учител</option>
                      {teachers?.map((teacher) => (
                        <option key={teacher?.id} value={teacher?.id}>
                          {teacher?.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Level - Age Group */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Възрастова група
                  </label>
                  <select
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                    value={formData?.level}
                    onChange={(e) => setFormData({ ...formData, level: e?.target.value })}
                  >
                    <option value="">Без възрастова група</option>
                    {GROUP_LEVEL_OPTIONS?.map((level) => (
                      <option key={level} value={level}>
                        {GROUP_LEVEL_LABELS[level] || level}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Video Profile */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1">
                      <Video className="w-3 h-3" />
                      Видео профил
                    </span>
                  </label>
                  {loadingVideoProfiles ? (
                    <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-gray-500">Зареждане...</span>
                    </div>
                  ) : (
                    <select
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all text-gray-900"
                      value={formData?.videoProfileId}
                      onChange={(e) =>
                        setFormData({ ...formData, videoProfileId: e?.target.value })
                      }
                    >
                      <option value="">Без видео профил</option>
                      {videoProfiles?.map((profile) => (
                        <option key={profile?.id} value={profile?.id}>
                          {profile?.name} {profile?.isDefault && '(По подразбиране)'}
                        </option>
                      ))}
                    </select>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    Учениците в групата ще наследят този профил
                  </p>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-2">
                    Статус
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GROUP_STATUS_OPTIONS?.map((status) => (
                      <label
                        key={status}
                        className={`flex-1 min-w-[80px] flex items-center justify-center gap-2 p-3 rounded-xl cursor-pointer transition-all ${
                          formData.status === status
                            ? status === 'active'
                              ? 'bg-emerald-100 border-2 border-emerald-500 text-emerald-700'
                              : status === 'inactive'
                                ? 'bg-gray-200 border-2 border-gray-500 text-gray-700'
                                : 'bg-amber-100 border-2 border-amber-500 text-amber-700'
                            : 'bg-gray-50 border-2 border-gray-200 text-gray-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="status"
                          value={status}
                          checked={formData.status === status}
                          onChange={() => setFormData({ ...formData, status: status })}
                          className="sr-only"
                        />
                        <span className="font-medium text-sm">{GROUP_STATUS_LABELS[status]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Section: Месечна цена */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-emerald-600" />
                </div>
                <h3 className="font-bold text-gray-900">Месечна цена</h3>
              </div>

              <div className="space-y-4">
                {/* BGN */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Сума в лева
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="0.00"
                      value={formData?.price || ''}
                      onChange={(e) => handlePriceChange(Number(e?.target.value), 'BGN')}
                    />
                    <div className="px-4 py-3 bg-emerald-100 text-emerald-700 rounded-xl font-semibold flex items-center">
                      BGN
                    </div>
                  </div>
                </div>

                {/* EUR */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Сума в евро
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-900"
                      placeholder="0.00"
                      value={formData?.priceEUR || ''}
                      onChange={(e) => handlePriceChange(Number(e?.target.value), 'EUR')}
                    />
                    <div className="px-4 py-3 bg-blue-100 text-blue-700 rounded-xl font-semibold flex items-center">
                      EUR
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section: Капацитет */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-amber-600" />
                </div>
                <h3 className="font-bold text-gray-900">Капацитет</h3>
              </div>

              <div className="space-y-4">
                {/* Max Capacity */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Максимален брой ученици
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="напр. 12"
                    value={formData?.capacity || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        capacity: e?.target.value ? Number(e?.target.value) : undefined,
                      })
                    }
                  />
                </div>

                {/* Current Students */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Текущ брой ученици
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all text-gray-900"
                    placeholder="0"
                    value={formData?.currentStudents || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, currentStudents: Number(e?.target.value) || 0 })
                    }
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Автоматично обновяване при добавяне на ученици
                  </p>
                </div>
              </div>
            </div>

            {/* Section: Дати */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-rose-600" />
                </div>
                <h3 className="font-bold text-gray-900">Период на групата</h3>
              </div>

              <div className="space-y-4">
                {/* Start Date */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Дата на започване
                  </label>
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all text-gray-900"
                    value={
                      formData?.startDate instanceof Date
                        ? formData?.startDate?.toISOString().split('T')[0]
                        : ''
                    }
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        startDate: e?.target.value ? new Date(e?.target.value) : undefined,
                      })
                    }
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-xs text-gray-500 uppercase tracking-wider mb-1">
                    Дата на приключване
                  </label>
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all text-gray-900"
                    value={
                      formData?.endDate instanceof Date
                        ? formData?.endDate?.toISOString().split('T')[0]
                        : ''
                    }
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        endDate: e?.target.value ? new Date(e?.target.value) : undefined,
                      })
                    }
                  />
                  <p className="text-xs text-gray-500 mt-1">За сезонни групи (напр. летен курс)</p>
                </div>
              </div>
            </div>

            {/* Section: График на занятията - Full Width */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                    <Calendar className="w-4 h-4 text-cyan-600" />
                  </div>
                  <h3 className="font-bold text-gray-900">График на занятията</h3>
                  {schedule.length > 0 && (
                    <span className="px-2 py-0.5 bg-cyan-100 text-cyan-700 text-xs rounded-full">
                      {schedule.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={addScheduleItem}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-cyan-600 hover:bg-cyan-50 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Добави час
                </button>
              </div>

              {schedule.length === 0 ? (
                <div className="text-center py-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
                  <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-500">Няма добавени часове</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Натиснете "Добави час" за да добавите график
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {schedule?.map((item, index) => (
                    <div
                      key={index}
                      className="p-4 bg-gradient-to-r from-cyan-50 to-blue-50 rounded-xl border border-cyan-200"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-cyan-700">Час {index + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeScheduleItem(index)}
                          className="p-2 hover:bg-red-100 text-red-600 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="text-xs text-gray-600 mb-1 block">Ден</label>
                          <select
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-cyan-500 text-sm"
                            value={item?.dayOfWeek}
                            onChange={(e) =>
                              updateScheduleItem(index, 'dayOfWeek', e?.target.value)
                            }
                          >
                            {DAYS_OF_WEEK_OPTIONS?.map((day) => (
                              <option key={day} value={day}>
                                {day}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-xs text-gray-600 mb-1 block">Начало</label>
                          <input
                            type="time"
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-cyan-500 text-sm"
                            value={item?.startTime}
                            onChange={(e) =>
                              updateScheduleItem(index, 'startTime', e?.target.value)
                            }
                          />
                        </div>

                        <div>
                          <label className="text-xs text-gray-600 mb-1 block">Край</label>
                          <input
                            type="time"
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-cyan-500 text-sm"
                            value={item?.endTime}
                            onChange={(e) => updateScheduleItem(index, 'endTime', e?.target.value)}
                          />
                        </div>

                        <div>
                          <label className="text-xs text-gray-600 mb-1 block">Локация</label>
                          <input
                            type="text"
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-cyan-500 text-sm"
                            placeholder="Зала 1"
                            value={item?.location || ''}
                            onChange={(e) => updateScheduleItem(index, 'location', e?.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section: Бележки - Full Width */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-100 lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                  <Save className="w-4 h-4 text-gray-600" />
                </div>
                <h3 className="font-bold text-gray-900">Бележки</h3>
              </div>
              <textarea
                className="w-full h-24 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all text-gray-900"
                placeholder="Допълнителна информация за групата..."
                value={formData?.notes}
                onChange={(e) => setFormData({ ...formData, notes: e?.target.value })}
              />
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
              disabled={addGroup?.isPending || updateGroup?.isPending}
              className="flex-1 py-3 px-4 bg-gradient-to-r from-violet-500 to-purple-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-violet-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {addGroup?.isPending || updateGroup?.isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Запазване...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  {group ? 'Запази' : 'Добави група'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default memo(GroupModal)
