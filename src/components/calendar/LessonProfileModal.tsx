import { useState, useMemo, useEffect } from 'react'
import { useModalAccessibility } from '@/hooks/useModalAccessibility'
import {
  X,
  Calendar,
  Users,
  Clock,
  Edit,
  Trash2,
  GraduationCap,
  BookOpen,
  StickyNote,
  AlertCircle,
  CheckCircle,
  XCircle,
  HelpCircle,
  Save,
  CreditCard,
  Plus,
} from 'lucide-react'
import { format } from 'date-fns'
import { bg } from 'date-fns/locale'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import type { Group, Student } from '@/types'
import type { CalendarEvent } from '@/hooks/useCalendarEvents'
import { useStudents } from '@/hooks/useStudents'
import { useAttendance, useAddAttendance, useUpdateAttendance } from '@/hooks/useAttendance'
import { useAuth } from '@/hooks/useAuth'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import toast from 'react-hot-toast'

interface LessonProfileModalProps {
  event: CalendarEvent
  group: Group
  onClose: () => void
  onEdit?: () => void
  onDelete?: () => void
  onAddHomework?: () => void
  onStudentClick?: (student: Student) => void
}

/**
 * LessonProfileModal - Bento Grid Design for Lessons
 *
 * @description Displays lesson information with student list and attendance
 *
 * @features
 * - Gradient header with group name and time
 * - Stats row (students count, duration, teacher)
 * - Students list with payment status indicators
 * - Quick attendance marking
 * - Notes section (editable)
 */
export default function LessonProfileModal({
  event,
  group,
  onClose,
  onEdit,
  onDelete,
  onAddHomework,
  onStudentClick,
}: LessonProfileModalProps) {
  // 🔒 Accessibility: ESC key, focus trap, body scroll lock
  const { modalRef } = useModalAccessibility({ isOpen: true, onClose })

  const { isAdmin, user } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { students } = useStudents()
  const { attendance: allAttendance } = useAttendance()
  const addAttendance = useAddAttendance()
  const updateAttendance = useUpdateAttendance()

  const [notes, setNotes] = useState('')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  // Document ID: groupId_YYYY-MM-DD
  const noteDocId = `${group.id}_${format(event.start, 'yyyy-MM-dd')}`

  // Load existing notes
  useEffect(() => {
    const loadNotes = async () => {
      try {
        const noteRef = doc(db, COLLECTIONS.LESSON_NOTES, noteDocId)
        const noteSnap = await getDoc(noteRef)
        if (noteSnap.exists()) {
          setNotes(noteSnap.data().notes || '')
        }
      } catch (error) {
        console.error('Error loading lesson notes:', error)
      }
    }
    void loadNotes()
  }, [noteDocId])

  // Get students in this group (check both 'group' string and 'groups' array)
  const groupStudents = useMemo(() => {
    if (!students || !group) {
      return []
    }
    return students.filter((s) => {
      if (s.status !== 'active' || s.isDeleted) {
        return false
      }
      // Check if student belongs to this group via groups array OR group string
      if (s.groups && Array.isArray(s.groups)) {
        return s.groups.includes(group.name)
      }
      return s.group === group.name
    })
  }, [students, group])

  // Get today's date string for attendance
  const lessonDateStr = format(event.start, 'yyyy-MM-dd')

  // Get attendance for this lesson (match by studentId and date)
  const lessonAttendance = useMemo(() => {
    if (!allAttendance) {
      return {}
    }
    const attendanceMap: Record<string, { id: string; status: string }> = {}

    // Get student IDs in this group for filtering
    const groupStudentIds = new Set(groupStudents.map((s) => s.id))

    allAttendance.forEach((att) => {
      const attDate = att.date instanceof Date ? att.date : att.date?.toDate?.()
      if (
        attDate &&
        format(attDate, 'yyyy-MM-dd') === lessonDateStr &&
        groupStudentIds.has(att.studentId)
      ) {
        attendanceMap[att.studentId] = { id: att.id, status: att.status }
      }
    })

    return attendanceMap
  }, [allAttendance, lessonDateStr, groupStudents])

  // Check if student has overdue payment
  const isStudentOverdue = (student: Student) => {
    if (!student.dueDate) {
      return false
    }
    const dueDate = student.dueDate instanceof Date ? student.dueDate : student.dueDate?.toDate?.()
    return dueDate && dueDate < new Date()
  }

  // Calculate lesson duration
  const duration = useMemo(() => {
    const diff = event.end.getTime() - event.start.getTime()
    const minutes = Math.round(diff / 60000)
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      return mins > 0 ? `${hours}ч ${mins}мин` : `${hours}ч`
    }
    return `${minutes}мин`
  }, [event.start, event.end])

  // Handle attendance toggle
  const handleAttendanceToggle = async (
    student: Student,
    status: 'present' | 'absent' | 'late' | 'excused'
  ) => {
    const existing = lessonAttendance[student.id]

    try {
      if (existing) {
        // Update existing
        await updateAttendance.mutateAsync({
          id: existing.id,
          data: { status },
        })
      } else {
        // Create new attendance record
        await addAttendance.mutateAsync({
          studentId: student.id,
          studentName: student.name,
          date: event.start,
          status,
          notes: '',
        })
      }
    } catch (error) {
      console.error('Error updating attendance:', error)
    }
  }

  const handleSaveNotes = async () => {
    setIsSavingNotes(true)
    try {
      const noteRef = doc(db, COLLECTIONS.LESSON_NOTES, noteDocId)
      await setDoc(
        noteRef,
        {
          groupId: group.id,
          date: format(event.start, 'yyyy-MM-dd'),
          notes,
          updatedBy: user?.uid || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
      toast.success('Бележките са запазени')
    } catch (error) {
      console.error('Error saving lesson notes:', error)
      toast.error('Грешка при запазване на бележките')
    } finally {
      setIsSavingNotes(false)
    }
  }

  // Format time
  const timeRange = `${format(event.start, 'HH:mm')} - ${format(event.end, 'HH:mm')}`
  const dateFormatted = format(event.start, 'd MMMM yyyy, EEEE', { locale: bg })

  // Count attendance stats
  const attendanceStats = useMemo(() => {
    let present = 0,
      absent = 0,
      late = 0,
      excused = 0,
      unmarked = 0

    groupStudents.forEach((student) => {
      const att = lessonAttendance[student.id]
      if (!att) {
        unmarked++
      } else {
        switch (att.status) {
          case 'present':
            present++
            break
          case 'absent':
            absent++
            break
          case 'late':
            late++
            break
          case 'excused':
            excused++
            break
          default:
            unmarked++
        }
      }
    })

    return { present, absent, late, excused, unmarked }
  }, [groupStudents, lessonAttendance])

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
        aria-labelledby="lesson-profile-modal-title"
        tabIndex={-1}
        className="bg-gray-50 rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl max-h-[90dvh] overflow-y-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-6 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <Users className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 id="lesson-profile-modal-title" className="text-2xl font-bold text-white">
                {group.name}
              </h2>
              <p className="text-white/80">{dateFormatted}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onAddHomework && (
              <button
                onClick={onAddHomework}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                title="Добави домашно"
              >
                <BookOpen className="w-5 h-5 text-white" />
              </button>
            )}
            {isAdmin && onEdit && (
              <button
                onClick={onEdit}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                title="Редактиране"
              >
                <Edit className="w-5 h-5 text-white" />
              </button>
            )}
            {isAdmin && onDelete && (
              <button
                onClick={onDelete}
                className="p-2 bg-white/20 hover:bg-red-400/50 rounded-xl transition-colors"
                title="Изтриване"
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
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-4 shadow-lg shadow-blue-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-blue-100 text-xs font-medium uppercase tracking-wider">
                Час
              </span>
              <Clock className="w-4 h-4 text-blue-200" />
            </div>
            <p className="text-white text-lg font-bold">{timeRange}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl p-4 shadow-lg shadow-emerald-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-emerald-100 text-xs font-medium uppercase tracking-wider">
                Ученици
              </span>
              <Users className="w-4 h-4 text-emerald-200" />
            </div>
            <p className="text-white text-xl font-bold">{groupStudents.length}</p>
          </div>
          <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-4 shadow-lg shadow-purple-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-purple-100 text-xs font-medium uppercase tracking-wider">
                Продължителност
              </span>
              <Calendar className="w-4 h-4 text-purple-200" />
            </div>
            <p className="text-white text-lg font-bold">{duration}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl p-4 shadow-lg shadow-amber-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-amber-900/80 text-xs font-medium uppercase tracking-wider">
                Учител
              </span>
              <GraduationCap className="w-4 h-4 text-amber-800" />
            </div>
            <p className="text-amber-900 text-lg font-bold truncate">
              {group.teacherName || 'Не е зададен'}
            </p>
          </div>
        </div>

        {/* Bento Grid Content */}
        <div className="p-6 pt-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Students List with Attendance */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Users className="w-4 h-4 text-blue-600" />
                </div>
                <h3 className="font-bold text-gray-900">Ученици и Присъствие</h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1 text-green-600">
                  <CheckCircle className="w-3 h-3" /> {attendanceStats.present}
                </span>
                <span className="flex items-center gap-1 text-red-600">
                  <XCircle className="w-3 h-3" /> {attendanceStats.absent}
                </span>
                <span className="flex items-center gap-1 text-amber-600">
                  <Clock className="w-3 h-3" /> {attendanceStats.late}
                </span>
                <span className="flex items-center gap-1 text-gray-400">
                  <HelpCircle className="w-3 h-3" /> {attendanceStats.unmarked}
                </span>
              </div>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {groupStudents.length > 0 ? (
                groupStudents.map((student) => {
                  const att = lessonAttendance[student.id]
                  const isOverdue = isStudentOverdue(student)

                  return (
                    <div
                      key={student.id}
                      className={`flex items-center justify-between p-3 rounded-xl transition-colors ${
                        isOverdue
                          ? 'bg-gradient-to-r from-red-50 to-orange-50 border border-red-200'
                          : 'bg-gradient-to-r from-gray-50 to-blue-50'
                      }`}
                    >
                      <div
                        className="flex items-center gap-3 flex-1 cursor-pointer hover:opacity-80"
                        onClick={() => onStudentClick?.(student)}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shadow-md ${
                            isOverdue
                              ? 'bg-gradient-to-br from-red-400 to-red-500'
                              : 'bg-gradient-to-br from-blue-400 to-indigo-500'
                          }`}
                        >
                          {student.name?.charAt(0) || '?'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 truncate">{student.name}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">{student.studyType}</span>
                            {isOverdue && (
                              <span className="flex items-center gap-1 text-xs text-red-600">
                                <AlertCircle className="w-3 h-3" />
                                Дължи {formatCurrency(student.fee)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Attendance Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleAttendanceToggle(student, 'present')}
                          className={`p-2 rounded-lg transition-colors ${
                            att?.status === 'present'
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-100 text-gray-400 hover:bg-green-100 hover:text-green-600'
                          }`}
                          title="Присъства"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAttendanceToggle(student, 'absent')}
                          className={`p-2 rounded-lg transition-colors ${
                            att?.status === 'absent'
                              ? 'bg-red-500 text-white'
                              : 'bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-600'
                          }`}
                          title="Отсъства"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAttendanceToggle(student, 'late')}
                          className={`p-2 rounded-lg transition-colors ${
                            att?.status === 'late'
                              ? 'bg-amber-500 text-white'
                              : 'bg-gray-100 text-gray-400 hover:bg-amber-100 hover:text-amber-600'
                          }`}
                          title="Закъснял"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAttendanceToggle(student, 'excused')}
                          className={`p-2 rounded-lg transition-colors ${
                            att?.status === 'excused'
                              ? 'bg-purple-500 text-white'
                              : 'bg-gray-100 text-gray-400 hover:bg-purple-100 hover:text-purple-600'
                          }`}
                          title="Извинен"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="text-gray-400 text-center py-8">Няма ученици в тази група</p>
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
                <h3 className="font-bold text-gray-900">Бележки за урока</h3>
              </div>
              <button
                onClick={handleSaveNotes}
                disabled={isSavingNotes || !notes.trim()}
                className="flex items-center gap-2 px-3 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                {isSavingNotes ? 'Запазване...' : 'Запази'}
              </button>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Какво беше преминато на този урок? Бележки за ученици..."
              className="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-xl resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="font-bold text-gray-900">Бързи действия</h3>
            </div>
            <div className="space-y-2">
              {onAddHomework && (
                <button
                  onClick={onAddHomework}
                  className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 rounded-xl transition-colors"
                >
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-orange-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-gray-900">Добави домашно</p>
                    <p className="text-xs text-gray-500">За учениците от тази група</p>
                  </div>
                  <Plus className="w-5 h-5 text-gray-400 ml-auto" />
                </button>
              )}
              <button
                onClick={() => {
                  // Mark all as present
                  groupStudents.forEach((student) => {
                    if (!lessonAttendance[student.id]) {
                      void handleAttendanceToggle(student, 'present')
                    }
                  })
                }}
                className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 rounded-xl transition-colors"
              >
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">Маркирай всички присъстващи</p>
                  <p className="text-xs text-gray-500">Бързо маркиране на целия клас</p>
                </div>
              </button>
            </div>
          </div>

          {/* Group Info */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
              </div>
              <h3 className="font-bold text-gray-900">Информация за групата</h3>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                <BookOpen className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Предмет</p>
                  <p className="font-medium text-gray-900">{group.subject || 'Не е зададен'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                <Users className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Ниво</p>
                  <p className="font-medium text-gray-900">{group.level || 'Не е зададено'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                <CreditCard className="w-4 h-4 text-gray-400" />
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">Цена</p>
                  <p className="font-medium text-gray-900">{formatCurrency(group.price || 0)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
