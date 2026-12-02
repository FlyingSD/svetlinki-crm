import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  AlertCircle,
  CreditCard,
  Plus,
  UserPlus,
  Gamepad2,
  CheckCircle,
  Clock,
  XCircle,
  HelpCircle,
  ChevronRight,
  CalendarDays,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePendingDeletionRequests } from '@/hooks/useDeletionRequests'
import { useStudents, useUpdateStudent } from '@/hooks/useStudents'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { useHomework, useUpdateHomework } from '@/hooks/useHomework'
import { useAttendance } from '@/hooks/useAttendance'
import { useUpdateEvent } from '@/hooks/useEvents'
import { useGroups, useUpdateGroup } from '@/hooks/useGroups'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { formatDate, isOverdue } from '@/utils/formatters'
import { Link, useNavigate } from 'react-router-dom'
import { DashboardCalendar, LessonProfileModal, EventProfileModal } from '@/components/calendar'
import type { CalendarEvent } from '@/components/calendar'
import StudentProfileModal from '@/components/StudentProfileModal'
import PaymentModal from '@/components/PaymentModal'
import EventModal from '@/components/EventModal'
import type { Student, ClassEvent, Group } from '@/types'
import { useMemo, useState } from 'react'
import { format, getDay } from 'date-fns'
import toast from 'react-hot-toast'

/**
 * DashboardPage - Main Dashboard with Calendar
 *
 * @description Central hub showing calendar, stats, and activity
 *
 * @features
 * - Full calendar with lessons, events, payments, homework
 * - Stats 2x2 grid (admin only)
 * - Overdue payments compact list
 * - Recent activity feed
 */
// Day index to Bulgarian name mapping
const dayIndexToBulgarian: Record<
  number,
  'Понеделник' | 'Вторник' | 'Сряда' | 'Четвъртък' | 'Петък' | 'Събота' | 'Неделя'
> = {
  0: 'Неделя',
  1: 'Понеделник',
  2: 'Вторник',
  3: 'Сряда',
  4: 'Четвъртък',
  5: 'Петък',
  6: 'Събота',
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { isAdmin, isTeacher, isParent, userData } = useAuth()
  const { requests: pendingDeletionRequests } = usePendingDeletionRequests()
  const { students } = useStudents()
  const { payments } = usePayments()
  const { expenses } = useExpenses()
  const { homework } = useHomework()
  const { attendance } = useAttendance()
  const { groups } = useGroups()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

  // Mutation hooks for drag & drop
  const updateEvent = useUpdateEvent()
  const updateHomework = useUpdateHomework()
  const updateStudent = useUpdateStudent()
  const updateGroup = useUpdateGroup()

  // Student Profile Modal state
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null)

  // Calendar modal states
  const [isEventModalOpen, setIsEventModalOpen] = useState(false)
  const [isEventProfileOpen, setIsEventProfileOpen] = useState(false)
  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedCalendarEvent, setSelectedCalendarEvent] = useState<CalendarEvent | null>(null)
  const [editingEvent, setEditingEvent] = useState<ClassEvent | null>(null)
  const [selectedLessonGroup, setSelectedLessonGroup] = useState<Group | null>(null)

  // Handle click on overdue/upcoming payment student
  const handleStudentClick = (student: Student) => {
    setViewingStudent(student)
    setIsProfileModalOpen(true)
  }

  const handleCloseProfileModal = () => {
    setIsProfileModalOpen(false)
    setViewingStudent(null)
  }

  // Handle payment from profile modal
  const handleAddPaymentFromProfile = () => {
    if (viewingStudent) {
      setStudentIdForPayment(viewingStudent.id)
      setIsProfileModalOpen(false)
      setIsPaymentModalOpen(true)
    }
  }

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false)
    setStudentIdForPayment(null)
    setSelectedDate(null)
  }

  // Calendar event handlers
  const handleCalendarAddEvent = (
    date: Date,
    type: 'lesson' | 'event' | 'homework' | 'payment'
  ) => {
    setSelectedDate(date)
    if (type === 'event' || type === 'lesson') {
      setEditingEvent(null)
      setIsEventModalOpen(true)
    } else if (type === 'homework') {
      navigate('/game-center')
    } else if (type === 'payment') {
      setIsPaymentModalOpen(true)
    }
  }

  const handleCalendarEventClick = (event: CalendarEvent) => {
    setSelectedCalendarEvent(event)
    if (event.type === 'lesson') {
      // Open LessonProfileModal for lessons
      const group = groups?.find((g) => g.id === event.resource?.groupId)
      if (group) {
        setSelectedLessonGroup(group)
        setIsLessonModalOpen(true)
      }
    } else if (event.type === 'event') {
      // Open EventProfileModal first (Bento style view)
      if (event.resource?.originalData) {
        setEditingEvent(event.resource.originalData)
        setIsEventProfileOpen(true)
      }
    } else if (event.type === 'homework') {
      navigate('/game-center')
    } else if (event.type === 'payment') {
      // Find student and open profile
      const student = students?.find((s) => s.id === event.resource?.studentId)
      if (student) {
        handleStudentClick(student)
      }
    }
  }

  const handleCloseLessonModal = () => {
    setIsLessonModalOpen(false)
    setSelectedLessonGroup(null)
    setSelectedCalendarEvent(null)
  }

  // Navigate to GameCenter from lesson profile
  const handleAddHomeworkFromLesson = () => {
    setIsLessonModalOpen(false)
    navigate('/game-center')
  }

  // Close event profile and optionally open edit modal
  const handleCloseEventProfile = () => {
    setIsEventProfileOpen(false)
    setEditingEvent(null)
    setSelectedCalendarEvent(null)
  }

  // Open event edit modal from profile
  const handleEditEventFromProfile = () => {
    setIsEventProfileOpen(false)
    setIsEventModalOpen(true)
  }

  const handleCloseEventModal = () => {
    setIsEventModalOpen(false)
    setEditingEvent(null)
    setSelectedCalendarEvent(null)
    setSelectedDate(null)
  }

  // 🆕 Drag & Drop Handler - Updates Firestore when calendar events are moved
  const handleCalendarEventDrop = async (event: CalendarEvent, newStart: Date, newEnd: Date) => {
    try {
      switch (event.type) {
        case 'event': {
          // Update Event startTime and endTime
          const eventId = event.resource?.eventId
          if (!eventId) {
            toast.error('Не може да се премести това събитие')
            return
          }
          await updateEvent.mutateAsync({
            id: eventId,
            data: {
              startTime: newStart,
              endTime: newEnd,
            },
          })
          break
        }

        case 'homework': {
          // Update Homework dueDate
          const homeworkId = event.resource?.homeworkId
          if (!homeworkId) {
            toast.error('Не може да се премести това домашно')
            return
          }
          await updateHomework.mutateAsync({
            id: homeworkId,
            data: {
              dueDate: newStart,
            },
          })
          break
        }

        case 'payment': {
          // Update Student dueDate
          const studentId = event.resource?.studentId
          if (!studentId) {
            toast.error('Не може да се премести този падеж')
            return
          }
          await updateStudent.mutateAsync({
            id: studentId,
            data: {
              dueDate: newStart,
            },
          })
          break
        }

        case 'lesson': {
          // Update Group schedule - change the day of week and time
          const groupId = event.resource?.groupId
          const originalGroup = event.resource?.originalData as Group | undefined

          if (!groupId || !originalGroup?.schedule) {
            toast.error('Не може да се премести този урок')
            return
          }

          // Find which schedule entry this lesson came from
          const originalDayIndex = getDay(event.start)
          const originalDayName = dayIndexToBulgarian[originalDayIndex]
          const originalStartTime = format(event.start, 'HH:mm')

          // Find matching schedule entry
          const scheduleIndex = originalGroup.schedule.findIndex(
            (s) => s.dayOfWeek === originalDayName && s.startTime === originalStartTime
          )

          if (scheduleIndex === -1) {
            toast.error('Не може да се намери графикът на урока')
            return
          }

          // Calculate new day and times
          const newDayIndex = getDay(newStart)
          const newDayName = dayIndexToBulgarian[newDayIndex]
          const newStartTime = format(newStart, 'HH:mm')
          const newEndTime = format(newEnd, 'HH:mm')

          // Create updated schedule array
          const updatedSchedule = [...originalGroup.schedule]
          updatedSchedule[scheduleIndex] = {
            ...updatedSchedule[scheduleIndex],
            dayOfWeek: newDayName,
            startTime: newStartTime,
            endTime: newEndTime,
          }

          await updateGroup.mutateAsync({
            id: groupId,
            data: {
              schedule: updatedSchedule,
            },
          })

          toast.success(
            `Графикът на "${originalGroup.name}" е обновен: ${newDayName} ${newStartTime}-${newEndTime}`
          )
          break
        }

        default:
          toast.error('Неподдържан тип събитие за преместване')
      }
    } catch (error) {
      console.error('Error moving calendar event:', error)
      // Toast is already shown by mutation hooks
    }
  }

  // 🔒 SECURITY: Filter data by role
  const myStudentIds = useMemo(() => {
    if (isParent && userData?.studentIds) {
      return userData?.studentIds
    }
    return []
  }, [isParent, userData?.studentIds])

  // Filter data based on role
  const visiblePayments = useMemo(() => {
    if (isAdmin || isTeacher) {
      return payments
    }
    if (isParent) {
      return payments?.filter((p) => myStudentIds?.includes(p?.studentId))
    }
    return []
  }, [isAdmin, isTeacher, isParent, payments, myStudentIds])

  const visibleHomework = useMemo(() => {
    if (isAdmin || isTeacher) {
      return homework
    }
    if (isParent) {
      return homework?.filter((h) => myStudentIds?.includes(h?.studentId))
    }
    return []
  }, [isAdmin, isTeacher, isParent, homework, myStudentIds])

  const visibleAttendance = useMemo(() => {
    if (isAdmin || isTeacher) {
      return attendance
    }
    if (isParent) {
      return attendance?.filter((a) => myStudentIds?.includes(a?.studentId))
    }
    return []
  }, [isAdmin, isTeacher, isParent, attendance, myStudentIds])

  // Calculate stats (only for admins)
  const activeStudents = students?.filter((s) => s.status === 'active')
  const totalRevenue = isAdmin ? payments?.reduce((sum, p) => sum + p?.amount, 0) : 0
  const totalExpenses = isAdmin ? expenses?.reduce((sum, e) => sum + e?.amount, 0) : 0
  const profit = totalRevenue - totalExpenses

  // Overdue payments - students with past due dates
  const overduePayments = activeStudents?.filter((s) => {
    const dueDate = s?.dueDate instanceof Date ? s?.dueDate : s?.dueDate?.toDate?.()
    return dueDate && isOverdue(dueDate)
  })

  // Upcoming payments - next 7 days
  const upcomingPayments = activeStudents?.filter((s) => {
    const dueDate = s?.dueDate instanceof Date ? s?.dueDate : s?.dueDate?.toDate?.()
    if (!dueDate) {
      return false
    }
    const now = new Date()
    const weekLater = new Date(now?.getTime() + 7 * 24 * 60 * 60 * 1000)
    return dueDate > now && dueDate <= weekLater
  })

  // Quick actions for admins/teachers
  const quickActions = [
    {
      label: 'Добави ученик',
      icon: UserPlus,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
      hoverColor: 'hover:bg-blue-100',
      onClick: () => navigate('/students', { state: { openModal: true } }),
    },
    {
      label: 'Добави плащане',
      icon: CreditCard,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      hoverColor: 'hover:bg-green-100',
      onClick: () => navigate('/payments', { state: { openModal: true } }),
    },
    {
      label: 'Game Center',
      icon: Gamepad2,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50',
      hoverColor: 'hover:bg-purple-100',
      onClick: () => navigate('/game-center'),
    },
    {
      label: 'Добави събитие',
      icon: CalendarDays,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
      hoverColor: 'hover:bg-orange-100',
      onClick: () => navigate('/events', { state: { openModal: true } }),
    },
  ]

  return (
    <div className="p-4 lg:p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="relative mb-4 lg:mb-8">
        <div className="relative z-10">
          <h1 className="text-2xl lg:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-gray-900 to-gray-600 mb-1 lg:mb-2">
            Dashboard
          </h1>
          <p className="text-gray-500 text-sm lg:text-lg">
            Добре дошли в <span className="font-semibold text-indigo-600">Светлинки CRM</span>
          </p>
        </div>
        {/* Abstract shapes/blobs for background vibe */}
        <div className="absolute top-0 right-0 -z-10 opacity-30 blur-3xl transform translate-x-1/2 -translate-y-1/2 hidden lg:block">
          <div className="w-64 h-64 bg-indigo-300 rounded-full mix-blend-multiply filter blur-xl animate-blob"></div>
          <div className="w-64 h-64 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl animate-blob animation-delay-2000 ml-12"></div>
        </div>
      </div>

      {/* GDPR Deletion Requests Banner */}
      {isAdmin && pendingDeletionRequests.length > 0 && (
        <Link
          to="/archive"
          className="block bg-amber-50 border border-amber-200 rounded-xl p-4 hover:bg-amber-100 transition"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <p className="text-amber-800 font-medium">
              Има {pendingDeletionRequests.length} заявк
              {pendingDeletionRequests.length === 1 ? 'а' : 'и'} за изтриване на данни (GDPR)
            </p>
            <ChevronRight className="w-5 h-5 text-amber-400 ml-auto" />
          </div>
        </Link>
      )}

      {/* Quick Actions - Only for admins and teachers - NOW ABOVE CALENDAR */}
      {(isAdmin || isTeacher) && (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 lg:p-6 shadow-sm">
          <h2 className="text-base lg:text-lg font-bold text-gray-900 mb-3 lg:mb-4 flex items-center gap-2">
            <div className="p-1.5 bg-indigo-100 rounded-lg">
              <Plus className="w-4 h-4 text-indigo-600" />
            </div>
            Бързи действия
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
            {quickActions?.map((action, idx) => {
              const Icon = action.icon
              return (
                <button
                  key={idx}
                  onClick={action?.onClick}
                  className="relative group p-3 lg:p-4 bg-gray-50 hover:bg-white border border-gray-100 hover:border-indigo-100 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-indigo-500/5 hover:-translate-y-1 text-left overflow-hidden"
                >
                  <div
                    className={`p-2 lg:p-3 rounded-xl w-fit mb-2 lg:mb-3 transition-colors ${action?.bgColor} group-hover:scale-110 duration-300`}
                  >
                    <Icon className={`w-5 h-5 lg:w-6 lg:h-6 ${action?.color}`} />
                  </div>
                  <span className="font-bold text-gray-700 group-hover:text-gray-900 block text-sm lg:text-base">
                    {action?.label}
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-br from-transparent to-white/0 group-hover:to-indigo-50/30 transition-all pointer-events-none" />
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* MAIN LAYOUT: Calendar LEFT (first visible), Stats + Lists RIGHT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar - Takes 2/3 width on desktop, FULL WIDTH on mobile (appears FIRST) */}
        <div className="lg:col-span-2 order-1">
          <DashboardCalendar
            onAddEvent={handleCalendarAddEvent}
            onEventClick={handleCalendarEventClick}
            onEventDrop={handleCalendarEventDrop}
            className="min-h-[520px] sm:min-h-[550px] lg:min-h-[600px]"
          />
        </div>

        {/* Right Side - Stats + Overdue + Upcoming */}
        <div className="lg:col-span-1 order-2 space-y-4 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto lg:scrollbar-thin">
          {/* Stats - 2x2 Grid */}
          {isAdmin ? (
            <div className="grid grid-cols-2 gap-2 sm:gap-3 overflow-hidden">
              {/* Revenue Card - Emerald Gradient */}
              <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20 group hover:scale-[1.02] transition-transform duration-300">
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-2">
                    <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                      <TrendingUp className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <p className="text-emerald-50 text-xs font-medium mb-0.5">Приходи</p>
                  <h3 className="text-xl font-bold tracking-tight">
                    {formatCurrency(totalRevenue)}
                  </h3>
                </div>
              </div>

              {/* Expenses Card - Rose Gradient */}
              <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/20 group hover:scale-[1.02] transition-transform duration-300">
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-2">
                    <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                      <TrendingDown className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <p className="text-rose-50 text-xs font-medium mb-0.5">Разходи</p>
                  <h3 className="text-xl font-bold tracking-tight">
                    {formatCurrency(totalExpenses)}
                  </h3>
                </div>
              </div>

              {/* Profit Card - Indigo Gradient */}
              <div
                className={`relative overflow-hidden rounded-xl p-4 text-white shadow-lg transition-transform duration-300 hover:scale-[1.02] ${
                  profit >= 0
                    ? 'bg-gradient-to-br from-indigo-500 to-violet-600 shadow-indigo-500/20'
                    : 'bg-gradient-to-br from-slate-700 to-slate-800 shadow-slate-500/20'
                }`}
              >
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-2">
                    <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                      <Wallet className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <p className="text-indigo-50 text-xs font-medium mb-0.5">Печалба</p>
                  <h3 className="text-xl font-bold tracking-tight">{formatCurrency(profit)}</h3>
                </div>
              </div>

              {/* Active Students - Blue Gradient */}
              <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-blue-500 to-cyan-600 text-white shadow-lg shadow-blue-500/20 group hover:scale-[1.02] transition-transform duration-300">
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-2">
                    <div className="p-1.5 bg-white/20 backdrop-blur-md rounded-lg">
                      <Users className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <p className="text-blue-50 text-xs font-medium mb-0.5">Ученици</p>
                  <h3 className="text-xl font-bold tracking-tight">{activeStudents?.length}</h3>
                </div>
              </div>
            </div>
          ) : (
            // Simple stat for non-admins
            <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-blue-500 to-cyan-600 text-white shadow-lg shadow-blue-500/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 backdrop-blur-md rounded-xl">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-blue-100 text-sm font-medium">Активни ученици</p>
                  <h3 className="text-2xl font-bold">{activeStudents?.length}</h3>
                </div>
              </div>
            </div>
          )}

          {/* Overdue Payments - Compact */}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
            <div className="p-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                Просрочени
              </h2>
              {overduePayments && overduePayments.length > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 bg-red-100 text-red-600 rounded-full">
                  {overduePayments.length}
                </span>
              )}
            </div>
            <div className="p-2 max-h-[180px] overflow-y-auto">
              {!overduePayments || overduePayments.length === 0 ? (
                <div className="flex items-center justify-center py-4 text-gray-400">
                  <CheckCircle className="w-5 h-5 mr-2 text-emerald-500/50" />
                  <span className="text-sm text-emerald-600/70">Всичко е платено!</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {overduePayments?.slice(0, 4).map((student) => (
                    <div
                      key={student?.id}
                      onClick={() => handleStudentClick(student)}
                      className="cursor-pointer p-2 rounded-lg bg-red-50/50 hover:bg-red-50 border border-transparent hover:border-red-100 transition-all flex justify-between items-center"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <span className="font-medium text-gray-800 text-sm truncate">
                          {student?.name}
                        </span>
                      </div>
                      <span className="font-bold text-red-600 text-sm shrink-0">
                        {formatCurrency(student?.fee)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {overduePayments && overduePayments.length > 4 && (
                <Link
                  to="/students"
                  className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 py-2"
                >
                  Виж всички ({overduePayments.length})
                  <ChevronRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>

          {/* Upcoming Payments - Compact */}
          <div className="bg-white border border-gray-100 rounded-xl shadow-sm overflow-hidden">
            <div className="p-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-500" />
                Предстоящи (7 дни)
              </h2>
              {upcomingPayments && upcomingPayments.length > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-600 rounded-full">
                  {upcomingPayments.length}
                </span>
              )}
            </div>
            <div className="p-2 max-h-[180px] overflow-y-auto">
              {!upcomingPayments || upcomingPayments.length === 0 ? (
                <div className="flex items-center justify-center py-4 text-gray-400">
                  <CalendarDays className="w-5 h-5 mr-2 opacity-30" />
                  <span className="text-sm">Няма предстоящи</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {upcomingPayments?.slice(0, 4).map((student) => (
                    <div
                      key={student?.id}
                      onClick={() => handleStudentClick(student)}
                      className="cursor-pointer p-2 rounded-lg bg-amber-50/50 hover:bg-amber-50 border border-transparent hover:border-amber-100 transition-all flex justify-between items-center"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium text-gray-800 text-sm block truncate">
                            {student?.name}
                          </span>
                          <span className="text-xs text-amber-600">
                            {formatDate(student?.dueDate)}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-amber-600 text-sm shrink-0">
                        {formatCurrency(student?.fee)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {upcomingPayments && upcomingPayments.length > 4 && (
                <Link
                  to="/students"
                  className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-800 py-2"
                >
                  Виж всички ({upcomingPayments.length})
                  <ChevronRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Getting Started Guide */}
      {students && students.length === 0 && payments && payments.length === 0 && (
        <div className="card bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
          <h2 className="text-lg lg:text-xl font-bold text-gray-900 mb-4">Първи стъпки</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              to="/students"
              className="bg-white p-4 rounded-lg hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  1
                </div>
                <h3 className="font-semibold">Добавете ученици</h3>
              </div>
              <p className="text-sm text-gray-600">
                Започнете със създаването на профили на вашите ученици
              </p>
            </Link>
            <Link
              to="/payments"
              className="bg-white p-4 rounded-lg hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  2
                </div>
                <h3 className="font-semibold">Въведете плащания</h3>
              </div>
              <p className="text-sm text-gray-600">Проследявайте месечните такси и плащания</p>
            </Link>
            <Link
              to="/events"
              className="bg-white p-4 rounded-lg hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  3
                </div>
                <h3 className="font-semibold">Създайте събития</h3>
              </div>
              <p className="text-sm text-gray-600">Организирайте уроци и специални събития</p>
            </Link>
          </div>
        </div>
      )}

      {/* Student Profile Modal - for viewing overdue/upcoming payment students */}
      {isProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseProfileModal}
          onPay={handleAddPaymentFromProfile}
        />
      )}

      {/* Payment Modal - allows paying directly from dashboard */}
      {isPaymentModalOpen && (
        <PaymentModal
          onClose={handleClosePaymentModal}
          preselectedStudentId={studentIdForPayment || undefined}
        />
      )}

      {/* Event Modal - for adding/editing events from calendar */}
      {isEventModalOpen && (
        <EventModal
          key={selectedDate?.toISOString() || 'event-modal'}
          onClose={handleCloseEventModal}
          event={editingEvent}
          defaultDate={selectedDate || undefined}
        />
      )}

      {/* Lesson Profile Modal - for viewing lesson details with attendance */}
      {isLessonModalOpen && selectedCalendarEvent && selectedLessonGroup && (
        <LessonProfileModal
          event={selectedCalendarEvent}
          group={selectedLessonGroup}
          onClose={handleCloseLessonModal}
          onAddHomework={handleAddHomeworkFromLesson}
          onStudentClick={(student) => {
            handleCloseLessonModal()
            handleStudentClick(student)
          }}
        />
      )}

      {/* Event Profile Modal - Bento style view for events */}
      {isEventProfileOpen && editingEvent && (
        <EventProfileModal
          event={editingEvent}
          onClose={handleCloseEventProfile}
          onEdit={handleEditEventFromProfile}
          onStudentClick={(student) => {
            handleCloseEventProfile()
            handleStudentClick(student)
          }}
        />
      )}
    </div>
  )
}
