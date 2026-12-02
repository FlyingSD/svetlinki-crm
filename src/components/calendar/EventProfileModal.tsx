import { useState, useMemo } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Calendar,
  Clock,
  Edit,
  Trash2,
  MapPin,
  Users,
  StickyNote,
  Save,
  Briefcase,
  Tag,
} from 'lucide-react'
import { format } from 'date-fns'
import { bg } from 'date-fns/locale'
import type { ClassEvent, Student } from '@/types'
import { useStudents } from '@/hooks/useStudents'
import { useDeleteEvent, useUpdateEvent } from '@/hooks/useEvents'
import { useAuth } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

interface EventProfileModalProps {
  event: ClassEvent
  onClose: () => void
  onEdit?: () => void
  onStudentClick?: (student: Student) => void
}

/**
 * EventProfileModal - Bento Grid Design for Events
 *
 * @description Displays event information in a modern bento grid layout
 *
 * @features
 * - Gradient header with event color
 * - Stats row (time, duration, type, location)
 * - Selected students list
 * - Editable notes section
 * - Edit/Delete actions
 */
export default function EventProfileModal({
  event,
  onClose,
  onEdit,
  onStudentClick,
}: EventProfileModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { isAdmin } = useAuth()
  const { students } = useStudents()
  const deleteEvent = useDeleteEvent()
  const updateEvent = useUpdateEvent()

  const [notes, setNotes] = useState(event.notes || '')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  // Get event times
  const startTime = event.startTime instanceof Date ? event.startTime : event.startTime?.toDate?.()
  const endTime = event.endTime instanceof Date ? event.endTime : event.endTime?.toDate?.()

  // Format times
  const timeRange =
    startTime && endTime
      ? `${format(startTime, 'HH:mm')} - ${format(endTime, 'HH:mm')}`
      : 'Не е зададено'

  const dateFormatted = startTime
    ? format(startTime, 'd MMMM yyyy, EEEE', { locale: bg })
    : 'Не е зададена дата'

  // Calculate duration
  const duration = useMemo(() => {
    if (!startTime || !endTime) {
      return 'N/A'
    }
    const diff = endTime.getTime() - startTime.getTime()
    const minutes = Math.round(diff / 60000)
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      return mins > 0 ? `${hours}ч ${mins}мин` : `${hours}ч`
    }
    return `${minutes}мин`
  }, [startTime, endTime])

  // Get selected students
  const selectedStudents = useMemo(() => {
    if (!students || !event.studentIds || event.studentIds.length === 0) {
      return []
    }
    return students.filter((s) => event.studentIds?.includes(s.id))
  }, [students, event.studentIds])

  // Handle delete
  const handleDelete = async () => {
    if (!window.confirm(`Сигурни ли сте, че искате да изтриете "${event.title}"?`)) {
      return
    }

    try {
      await deleteEvent.mutateAsync(event.id)
      toast.success('Събитието е изтрито')
      onClose()
    } catch (error) {
      console.error('Error deleting event:', error)
    }
  }

  // Handle save notes
  const handleSaveNotes = async () => {
    setIsSavingNotes(true)
    try {
      await updateEvent.mutateAsync({
        id: event.id,
        data: { notes },
      })
      toast.success('Бележките са запазени')
    } catch (error) {
      console.error('Error saving notes:', error)
      toast.error('Грешка при запазване')
    }
    setIsSavingNotes(false)
  }

  // Get gradient colors based on event color
  const eventColor = event.color || '#8B5CF6'
  const gradientStyle = {
    background: `linear-gradient(135deg, ${eventColor} 0%, ${eventColor}dd 100%)`,
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-profile-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90dvh] overflow-y-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with gradient */}
        <div
          className="p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl"
          style={gradientStyle}
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Calendar className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 id="event-profile-modal-title" className="text-2xl font-bold text-white">
                {event.title}
              </h2>
              <p className="text-white/80">{dateFormatted}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && onEdit && (
              <button
                onClick={onEdit}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                title="Редактиране"
              >
                <Edit className="w-5 h-5 text-white" />
              </button>
            )}
            {isAdmin && (
              <button
                onClick={handleDelete}
                className="p-2 bg-white/20 hover:bg-red-400/50 rounded-xl transition-colors"
                title="Изтриване"
                disabled={deleteEvent.isPending}
              >
                <Trash2 className="w-5 h-5 text-white" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
            >
              <X className="w-6 h-6 text-white" />
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 -mt-4">
          <div className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl p-4 shadow-lg shadow-violet-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-violet-100 text-xs font-medium uppercase tracking-wider">
                Час
              </span>
              <Clock className="w-4 h-4 text-violet-200" />
            </div>
            <p className="text-white text-lg font-bold">{timeRange}</p>
          </div>
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-4 shadow-lg shadow-blue-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-blue-100 text-xs font-medium uppercase tracking-wider">
                Продължителност
              </span>
              <Calendar className="w-4 h-4 text-blue-200" />
            </div>
            <p className="text-white text-xl font-bold">{duration}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-4 shadow-lg shadow-emerald-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-emerald-100 text-xs font-medium uppercase tracking-wider">
                Тип
              </span>
              <Tag className="w-4 h-4 text-emerald-200" />
            </div>
            <p className="text-white text-lg font-bold truncate">{event.type || 'Събитие'}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl p-4 shadow-lg shadow-amber-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-amber-900/80 text-xs font-medium uppercase tracking-wider">
                Ученици
              </span>
              <Users className="w-4 h-4 text-amber-800" />
            </div>
            <p className="text-amber-900 text-xl font-bold">{selectedStudents.length}</p>
          </div>
        </div>

        {/* Bento Grid Content */}
        <div className="p-6 pt-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Event Info */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
                <Calendar className="w-4 h-4 text-violet-600" />
              </div>
              <h3 className="font-bold text-gray-900">Информация</h3>
            </div>
            <div className="space-y-3">
              {event.group && (
                <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                  <Users className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider">Група</p>
                    <p className="font-medium text-gray-900">{event.group}</p>
                  </div>
                </div>
              )}
              {event.location && (
                <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wider">Локация</p>
                    <p className="font-medium text-gray-900">{event.location}</p>
                  </div>
                </div>
              )}
              {event.businessDescription && (
                <div className="flex items-center gap-3 p-2 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl">
                  <Briefcase className="w-4 h-4 text-amber-600" />
                  <div>
                    <p className="text-xs text-amber-600 uppercase tracking-wider">
                      Бизнес описание
                    </p>
                    <p className="font-medium text-gray-900">{event.businessDescription}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                <div className="w-6 h-6 rounded-lg" style={{ backgroundColor: eventColor }} />
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Цвят</p>
                  <p className="font-medium text-gray-900">{eventColor}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Selected Students */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-bold text-gray-900">Ученици ({selectedStudents.length})</h3>
            </div>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {selectedStudents.length > 0 ? (
                selectedStudents.map((student) => (
                  <div
                    key={student.id}
                    onClick={() => onStudentClick?.(student)}
                    className="flex items-center gap-3 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl cursor-pointer hover:from-blue-100 hover:to-indigo-100 transition-colors"
                  >
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-xl flex items-center justify-center text-white font-bold shadow-md">
                      {student.name?.charAt(0) || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{student.name}</p>
                      <p className="text-xs text-gray-500">
                        {student.group} • {student.studyType}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-gray-400 text-center py-4">Събитието е за всички ученици</p>
              )}
            </div>
          </div>

          {/* Notes Section */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                  <StickyNote className="w-4 h-4 text-gray-600" />
                </div>
                <h3 className="font-bold text-gray-900">Бележки</h3>
              </div>
              <button
                onClick={handleSaveNotes}
                disabled={isSavingNotes || notes === (event.notes || '')}
                className="flex items-center gap-2 px-3 py-2 bg-violet-500 hover:bg-violet-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                {isSavingNotes ? 'Запазване...' : 'Запази'}
              </button>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Добавете бележки за това събитие..."
              className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
