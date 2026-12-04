import { useState, useMemo, useEffect, useRef } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Users,
  Calendar,
  X,
  MoreVertical,
  MapPin,
  Clock,
  TrendingUp,
  CheckCircle,
  ClipboardList,
  FileText,
  ChevronDown,
  UserPlus,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import { useGroups, useDeleteGroup } from '@/hooks/useGroups'
import { useStudents, useUpdateStudent } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import toast from 'react-hot-toast'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import GroupModal from '@/components/GroupModal'
import StudentProfileModal from '@/components/StudentProfileModal'
import PaymentModal from '@/components/PaymentModal'
import { Group, Student } from '@/types'
import { GROUP_STATUS_LABELS } from '@/constants/appConstants'

export default function GroupsPage() {
  const { userData, isAdmin } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { groups, loading } = useGroups({ limit: 50 })
  const { students } = useStudents()
  const updateStudent = useUpdateStudent()
  const deleteGroup = useDeleteGroup()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const highlightProcessed = useRef(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<Group | null>(null)
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'today' | 'inactive'>('all')
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)

  // State for add student dropdown
  const [openAddStudentDropdown, setOpenAddStudentDropdown] = useState<string | null>(null)
  const [addStudentSearchTerm, setAddStudentSearchTerm] = useState('')

  // State for viewing individual student profile
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isStudentProfileModalOpen, setIsStudentProfileModalOpen] = useState(false)

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null)

  // Pull-to-refresh
  const { isRefreshing, pullDistance, pullProgress, containerRef } = usePullToRefresh({
    onRefresh: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
    disabled: loading,
  })

  // Handle highlight parameter from notification navigation
  useEffect(() => {
    if (loading || highlightProcessed.current) {
      return
    }

    const highlightId = searchParams.get('highlight')
    if (highlightId && groups && groups.length > 0) {
      const groupToHighlight = groups.find((g) => g.id === highlightId)
      if (groupToHighlight) {
        // Open the group edit modal
        setEditingGroup(groupToHighlight)
        setIsModalOpen(true)
        highlightProcessed.current = true
        // Clear the highlight parameter from URL
        setSearchParams({}, { replace: true })
      }
    }
  }, [loading, groups, searchParams, setSearchParams])

  // Calculate stats
  const stats = useMemo(() => {
    const activeGroups = groups?.filter((g) => g.status === 'active') || []
    const today = new Date()
    const dayNames = ['Неделя', 'Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота']
    const todayName = dayNames[today.getDay()]

    const groupsToday = activeGroups.filter((g) =>
      g.schedule?.some((s) => s.dayOfWeek === todayName)
    )

    // Calculate monthly revenue in BGN (price field stores BGN values)
    const monthlyRevenue = activeGroups.reduce((sum, g) => {
      return sum + (g.price ?? 0) * (g.currentStudents || 0)
    }, 0)

    return {
      total: groups?.length || 0,
      active: activeGroups.length,
      today: groupsToday.length,
      monthlyRevenue,
    }
  }, [groups])

  // Filter groups
  const filteredGroups = useMemo(() => {
    let result = groups || []

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(term) ||
          g.subject?.toLowerCase().includes(term) ||
          g.teacherName?.toLowerCase().includes(term)
      )
    }

    // Status filter
    if (activeFilter === 'active') {
      result = result.filter((g) => g.status === 'active')
    } else if (activeFilter === 'inactive') {
      result = result.filter((g) => g.status !== 'active')
    } else if (activeFilter === 'today') {
      const today = new Date()
      const dayNames = ['Неделя', 'Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота']
      const todayName = dayNames[today.getDay()]
      result = result.filter((g) => g.schedule?.some((s) => s.dayOfWeek === todayName))
    }

    return result
  }, [groups, searchTerm, activeFilter])

  const handleEdit = (group: Group) => {
    setEditingGroup(group)
    setIsModalOpen(true)
    setOpenDropdown(null)
  }

  const handleDelete = async (groupId: string, groupName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете "${groupName}"?`)) {
      await deleteGroup?.mutateAsync(groupId)
    }
    setOpenDropdown(null)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingGroup(null)
  }

  const handleViewStudents = (groupName: string) => {
    navigate('/students', { state: { filterGroup: groupName } })
    setOpenDropdown(null)
  }

  const handleAttendance = (groupId: string) => {
    navigate('/attendance', { state: { filterGroupId: groupId } })
    setOpenDropdown(null)
  }

  const handleStudentClick = (student: Student) => {
    setViewingStudent(student)
    setIsStudentProfileModalOpen(true)
  }

  const handleCloseStudentProfileModal = () => {
    setIsStudentProfileModalOpen(false)
    setViewingStudent(null)
  }

  // Handle payment from profile modal
  const handleAddPaymentFromProfile = () => {
    if (viewingStudent) {
      setStudentIdForPayment(viewingStudent.id)
      setIsStudentProfileModalOpen(false)
      setIsPaymentModalOpen(true)
    }
  }

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false)
    setStudentIdForPayment(null)
  }

  // Handle adding student to group
  const handleAddStudentToGroup = async (student: Student, groupName: string) => {
    try {
      await updateStudent.mutateAsync({
        id: student.id,
        data: {
          group: groupName,
          groups: [groupName], // Also update groups array
        },
      })
      toast.success(`${student.name} добавен в ${groupName}`)
      setOpenAddStudentDropdown(null)
      setAddStudentSearchTerm('')
    } catch (error) {
      console.error('Error adding student to group:', error)
      toast.error('Грешка при добавяне на ученик')
    }
  }

  // Get students not in this group (for add student dropdown)
  const getAvailableStudentsForGroup = (groupName: string) => {
    const availableStudents =
      students?.filter(
        (s) => !getStudentGroups(s).includes(groupName) && !s.isDeleted && s.status === 'active'
      ) || []

    if (!addStudentSearchTerm) {
      return availableStudents.slice(0, 10)
    } // Show first 10 by default

    const term = addStudentSearchTerm.toLowerCase()
    return availableStudents.filter((s) => s.name.toLowerCase().includes(term)).slice(0, 10)
  }

  const formatSchedule = (schedule?: Group['schedule']) => {
    if (!schedule || schedule.length === 0) {
      return null
    }
    return schedule.map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime}`).join(', ')
  }

  const getGroupColor = (index: number) => {
    const colors = [
      'from-blue-500 to-blue-600',
      'from-purple-500 to-purple-600',
      'from-emerald-500 to-emerald-600',
      'from-amber-500 to-orange-500',
      'from-pink-500 to-rose-500',
      'from-cyan-500 to-teal-500',
    ]
    return colors[index % colors.length]
  }

  const getCapacityColor = (current: number, max: number) => {
    if (!max) {
      return 'bg-gray-400'
    }
    const ratio = current / max
    if (ratio >= 1) {
      return 'bg-red-500'
    }
    if (ratio >= 0.8) {
      return 'bg-amber-500'
    }
    return 'bg-emerald-500'
  }

  // 🔒 SECURITY: Only teachers and admins can view groups
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане на групи...</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-screen p-4 md:p-6 relative">
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Групи</h1>
          <p className="text-gray-500 mt-1">Управление на класове и курсове</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-gradient-to-r from-amber-400 to-orange-500 text-gray-900 px-5 py-2.5 rounded-xl font-semibold hover:shadow-lg hover:shadow-amber-500/25 transition flex items-center gap-2 w-full md:w-auto justify-center"
        >
          <Plus className="w-5 h-5" />
          Нова група
        </button>
      </div>

      {/* Stats - Clickable Filters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {/* All Groups */}
        <button
          onClick={() => setActiveFilter('all')}
          className={`rounded-2xl p-4 transition-all ${
            activeFilter === 'all'
              ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30 scale-[1.02]'
              : 'bg-white border border-cream-400 hover:bg-cream-100/50'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Users
              className={`w-5 h-5 ${activeFilter === 'all' ? 'text-blue-200' : 'text-gray-500'}`}
            />
            <span
              className={`text-sm font-medium ${activeFilter === 'all' ? 'text-blue-100' : 'text-gray-500'}`}
            >
              Всички
            </span>
          </div>
          <p
            className={`text-2xl font-bold ${activeFilter === 'all' ? 'text-gray-900' : 'text-gray-900'}`}
          >
            {stats.total}
          </p>
          <p className={`text-xs ${activeFilter === 'all' ? 'text-blue-200' : 'text-gray-400'}`}>
            групи
          </p>
        </button>

        {/* Active Groups */}
        <button
          onClick={() => setActiveFilter('active')}
          className={`rounded-2xl p-4 transition-all ${
            activeFilter === 'active'
              ? 'bg-gradient-to-br from-emerald-500 to-green-600 shadow-lg shadow-emerald-500/30 scale-[1.02]'
              : 'bg-white border border-cream-400 hover:bg-cream-100/50'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle
              className={`w-5 h-5 ${activeFilter === 'active' ? 'text-emerald-200' : 'text-gray-500'}`}
            />
            <span
              className={`text-sm font-medium ${activeFilter === 'active' ? 'text-emerald-100' : 'text-gray-500'}`}
            >
              Активни
            </span>
          </div>
          <p
            className={`text-2xl font-bold ${activeFilter === 'active' ? 'text-gray-900' : 'text-gray-900'}`}
          >
            {stats.active}
          </p>
          <p
            className={`text-xs ${activeFilter === 'active' ? 'text-emerald-200' : 'text-gray-400'}`}
          >
            групи
          </p>
        </button>

        {/* Today */}
        <button
          onClick={() => setActiveFilter('today')}
          className={`rounded-2xl p-4 transition-all ${
            activeFilter === 'today'
              ? 'bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg shadow-purple-500/30 scale-[1.02]'
              : 'bg-white border border-cream-400 hover:bg-cream-100/50'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Calendar
              className={`w-5 h-5 ${activeFilter === 'today' ? 'text-purple-200' : 'text-gray-500'}`}
            />
            <span
              className={`text-sm font-medium ${activeFilter === 'today' ? 'text-purple-100' : 'text-gray-500'}`}
            >
              Днес
            </span>
          </div>
          <p
            className={`text-2xl font-bold ${activeFilter === 'today' ? 'text-gray-900' : 'text-gray-900'}`}
          >
            {stats.today}
          </p>
          <p
            className={`text-xs ${activeFilter === 'today' ? 'text-purple-200' : 'text-gray-400'}`}
          >
            имат час
          </p>
        </button>

        {/* Monthly Revenue */}
        <div className="bg-gradient-to-br from-amber-400 to-yellow-500 rounded-2xl p-4 shadow-lg shadow-amber-500/20">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5 text-amber-800" />
            <span className="text-sm font-medium text-amber-800">Приходи</span>
          </div>
          <p className="text-xl font-bold text-amber-900">{formatCurrency(stats.monthlyRevenue)}</p>
          <p className="text-xs text-amber-700">месечно</p>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-5 h-5" />
          <input
            type="text"
            placeholder="Търси група, предмет или учител..."
            className="w-full bg-white border border-cream-400 rounded-xl pl-10 pr-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-amber-400 transition"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-900"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Groups Grid - Card Based */}
      {filteredGroups.length === 0 ? (
        <div className="bg-white border border-cream-400 rounded-2xl p-12 text-center">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени групи</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm ? 'Опитайте с друг критерий' : 'Създайте първата си група'}
          </p>
          {!searchTerm && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-gradient-to-r from-amber-400 to-orange-500 text-gray-900 px-6 py-3 rounded-xl font-semibold hover:shadow-lg hover:shadow-amber-500/25 transition inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Създай група
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map((group, index) => (
            <div
              key={group.id}
              className="bg-white border border-cream-400 rounded-2xl hover:border-cream-400 transition-all group"
            >
              {/* Card Header */}
              <div className={`bg-gradient-to-r ${getGroupColor(index)} p-4`}>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 truncate">{group.name}</h3>
                    {group.subject && (
                      <p className="text-gray-900/80 text-sm truncate">{group.subject}</p>
                    )}
                  </div>
                  {/* Dropdown Menu */}
                  <div className="relative">
                    <button
                      onClick={() => setOpenDropdown(openDropdown === group.id ? null : group.id)}
                      className="p-1.5 hover:bg-white/20 rounded-lg transition"
                    >
                      <MoreVertical className="w-5 h-5 text-gray-900" />
                    </button>
                    {openDropdown === group.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setOpenDropdown(null)} />
                        <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-cream-400 rounded-xl shadow-xl z-20 py-1">
                          <button
                            onClick={() => handleViewStudents(group.name)}
                            className="w-full px-4 py-2.5 text-left text-gray-900 hover:bg-cream-100 flex items-center gap-3 transition"
                          >
                            <Users className="w-4 h-4 text-blue-400" />
                            Виж ученици
                          </button>
                          <button
                            onClick={() => handleEdit(group)}
                            className="w-full px-4 py-2.5 text-left text-gray-900 hover:bg-cream-100 flex items-center gap-3 transition"
                          >
                            <Edit className="w-4 h-4 text-gray-500" />
                            Редактирай
                          </button>
                          <button
                            onClick={() => handleAttendance(group.id)}
                            className="w-full px-4 py-2.5 text-left text-gray-900 hover:bg-cream-100 flex items-center gap-3 transition"
                          >
                            <ClipboardList className="w-4 h-4 text-emerald-400" />
                            Присъствие
                          </button>
                          <button
                            disabled
                            className="w-full px-4 py-2.5 text-left text-gray-400 cursor-not-allowed flex items-center gap-3 transition"
                            title="Скоро"
                          >
                            <FileText className="w-4 h-4 text-gray-300" />
                            Отчет (скоро)
                          </button>
                          {isAdmin && (
                            <>
                              <div className="border-t border-cream-400 my-1" />
                              <button
                                onClick={() => handleDelete(group.id, group.name)}
                                className="w-full px-4 py-2.5 text-left text-red-400 hover:bg-red-500/10 flex items-center gap-3 transition"
                              >
                                <Trash2 className="w-4 h-4" />
                                Изтрий
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                {/* Status Badge */}
                {group.status !== 'active' && (
                  <span className="inline-block mt-2 px-2 py-0.5 bg-white/20 rounded text-xs text-gray-900">
                    {GROUP_STATUS_LABELS[group.status]}
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="p-4 space-y-3">
                {/* Stats Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-gray-500" />
                    <span className="text-gray-900 font-medium">{group.currentStudents}</span>
                    {group.capacity && <span className="text-gray-400">/ {group.capacity}</span>}
                    <span className="text-gray-400 text-sm">ученика</span>
                  </div>
                  <div className="text-right">
                    <span className="text-amber-400 font-semibold">
                      {formatCurrency(group.price ?? 0)}
                    </span>
                    <span className="text-gray-400 text-sm">/мес</span>
                  </div>
                </div>

                {/* Capacity Bar */}
                {group.capacity && (
                  <div className="w-full bg-cream-100 rounded-full h-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-all ${getCapacityColor(group.currentStudents, group.capacity)}`}
                      style={{
                        width: `${Math.min((group.currentStudents / group.capacity) * 100, 100)}%`,
                      }}
                    />
                  </div>
                )}

                {/* Schedule & Location */}
                <div className="space-y-2 text-sm">
                  {formatSchedule(group.schedule) && (
                    <div className="flex items-center gap-2 text-gray-500">
                      <Clock className="w-4 h-4" />
                      <span>{formatSchedule(group.schedule)}</span>
                    </div>
                  )}
                  {group.teacherName && (
                    <div className="flex items-center gap-2 text-gray-500">
                      <Users className="w-4 h-4" />
                      <span>{group.teacherName}</span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  {/* Add Student Dropdown */}
                  <div className="relative flex-1">
                    <button
                      onClick={() => {
                        setOpenAddStudentDropdown(
                          openAddStudentDropdown === group.id ? null : group.id
                        )
                        setAddStudentSearchTerm('')
                      }}
                      className="w-full bg-cream-100 hover:bg-cream-200 text-gray-900 py-2.5 rounded-xl text-sm font-medium transition flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      Добави ученик
                    </button>
                    {openAddStudentDropdown === group.id && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => {
                            setOpenAddStudentDropdown(null)
                            setAddStudentSearchTerm('')
                          }}
                        />
                        <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-gray-200 rounded-xl shadow-xl z-20 overflow-hidden">
                          {/* Search Input */}
                          <div className="p-2 border-b border-gray-100">
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                              <input
                                type="text"
                                placeholder="Търси ученик..."
                                className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-400"
                                value={addStudentSearchTerm}
                                onChange={(e) => setAddStudentSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                autoFocus
                              />
                            </div>
                          </div>
                          {/* Students List */}
                          <div className="max-h-48 overflow-y-auto">
                            {getAvailableStudentsForGroup(group.name).length === 0 ? (
                              <div className="p-4 text-center text-gray-500 text-sm">
                                {addStudentSearchTerm
                                  ? 'Няма намерени ученици'
                                  : 'Няма налични ученици'}
                              </div>
                            ) : (
                              getAvailableStudentsForGroup(group.name).map((student) => (
                                <button
                                  key={student.id}
                                  onClick={() => handleAddStudentToGroup(student, group.name)}
                                  className="w-full px-3 py-2.5 text-left hover:bg-blue-50 flex items-center gap-3 transition border-b border-gray-50 last:border-0"
                                >
                                  <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-cyan-500 rounded-lg flex items-center justify-center text-white font-medium text-sm">
                                    {student.name.charAt(0)}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 text-sm truncate">
                                      {student.name}
                                    </p>
                                    {student.group && (
                                      <p className="text-xs text-gray-500 truncate">
                                        Сега в: {student.group}
                                      </p>
                                    )}
                                  </div>
                                  <Plus className="w-4 h-4 text-blue-500" />
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    onClick={() => handleAttendance(group.id)}
                    className="flex-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 py-2.5 rounded-xl text-sm font-medium transition flex items-center justify-center gap-2 border border-emerald-500/30"
                  >
                    <ClipboardList className="w-4 h-4" />
                    Присъствие
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Results count */}
      {filteredGroups.length > 0 && (
        <p className="text-center text-gray-400 text-sm mt-6">
          Показани {filteredGroups.length} от {groups?.length} групи
        </p>
      )}

      {/* Group Modal */}
      {isModalOpen && <GroupModal group={editingGroup} onClose={handleCloseModal} />}

      {/* Student Profile Modal */}
      {isStudentProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseStudentProfileModal}
          onPay={handleAddPaymentFromProfile}
        />
      )}

      {/* Payment Modal */}
      {isPaymentModalOpen && studentIdForPayment && (
        <PaymentModal
          onClose={handleClosePaymentModal}
          preselectedStudentId={studentIdForPayment}
        />
      )}
    </div>
  )
}
