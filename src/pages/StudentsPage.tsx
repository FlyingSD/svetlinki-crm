import { useState, useEffect, useRef, useMemo } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  Users as UsersIcon,
  FileDown,
  Upload,
  BookOpen,
  QrCode,
  Download,
  X,
  CreditCard,
  MoreVertical,
  Calendar,
  Wallet,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents, useDeleteStudent } from '@/hooks/useStudents'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import { useParents } from '@/hooks/useParents'
import { useDiscounts } from '@/hooks/useDiscounts'
import { formatDate, formatCurrency, getStatusText, isOverdue } from '@/utils/formatters'
import { exportStudentsToExcel } from '@/utils/excelExport'
import { usePagination } from '@/hooks/usePagination'
import StudentModal from '@/components/StudentModal'
import StudentProfileModal from '@/components/StudentProfileModal'
import CSVImportModal from '@/components/CSVImportModal'
import HomeworkModal from '@/components/HomeworkModal'
import PaymentModal from '@/components/PaymentModal'
import Pagination from '@/components/Pagination'
import { Student } from '@/types'
import { generateQRCodeDataUrl, downloadQRCode } from '@/utils/qrCode'

export default function StudentsPage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData } = useAuth()
  const { students, loading } = useStudents({ limit: 50 })
  const { parents, loading: loadingParents } = useParents()
  const { discounts, loading: loadingDiscounts } = useDiscounts()
  const deleteStudent = useDeleteStudent()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const highlightProcessed = useRef(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false) // 🆕 Profile modal (read-only view)
  const [isCSVModalOpen, setIsCSVModalOpen] = useState(false)
  const [isHomeworkModalOpen, setIsHomeworkModalOpen] = useState(false)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false) // 🆕 Direct payment modal
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null) // 🆕 Student for direct payment
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null) // 🆕 For action dropdown
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [selectedStudentForHomework, setSelectedStudentForHomework] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [filterGroup, setFilterGroup] = useState<string>('all')
  const [shouldOpenModal, setShouldOpenModal] = useState(false)

  // QR Code modal state
  const [qrModalStudent, setQrModalStudent] = useState<Student | null>(null)
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('')

  // Pull-to-refresh (data is real-time via Firestore, this provides native-like feedback)
  const { isRefreshing, pullDistance, pullProgress, containerRef } = usePullToRefresh({
    onRefresh: async () => {
      // Data is real-time, just simulate refresh delay for UX feedback
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
    disabled: loading,
  })

  // Auto-open modal if navigated from Dashboard QuickActions or handle group filter from GroupsPage
  useEffect(() => {
    const state = location.state as { openModal?: boolean; filterGroup?: string } | null
    if (state?.openModal) {
      setShouldOpenModal(true)
      // Clear state from history to prevent reopening on back navigation
      navigate('.', { replace: true, state: {} })
    }
    if (state?.filterGroup) {
      setFilterGroup(state.filterGroup)
      // Clear state from history
      navigate('.', { replace: true, state: {} })
    }
  }, [location.state, navigate])

  // Open modal after data is loaded
  useEffect(() => {
    if (shouldOpenModal && !loading) {
      setIsModalOpen(true)
      setShouldOpenModal(false)
    }
  }, [shouldOpenModal, loading])

  // Handle highlight parameter from notification navigation
  useEffect(() => {
    if (loading || highlightProcessed.current) {
      return
    }

    const highlightId = searchParams.get('highlight')
    if (highlightId && students.length > 0) {
      const studentToHighlight = students.find((s) => s.id === highlightId)
      if (studentToHighlight) {
        // Open the student profile modal
        setViewingStudent(studentToHighlight)
        setIsProfileModalOpen(true)
        highlightProcessed.current = true
        // Clear the highlight parameter from URL
        setSearchParams({}, { replace: true })
      }
    }
  }, [loading, students, searchParams, setSearchParams])

  // 🚀 PERF: Memoize unique groups to prevent recalculation on every render
  const uniqueGroups = useMemo(
    () => Array.from(new Set(students?.map((s) => s.group).filter(Boolean))),
    [students]
  )

  // 🚀 PERF: Memoize filtered students to prevent recalculation on every render
  const filteredStudents = useMemo(() => {
    return students?.filter((student) => {
      const matchesSearch = student?.name.toLowerCase().includes(searchTerm?.toLowerCase())
      const matchesStatus = filterStatus === 'all' || student.status === filterStatus
      const matchesGroup = filterGroup === 'all' || student.group === filterGroup

      return matchesSearch && matchesStatus && matchesGroup
    })
  }, [students, searchTerm, filterStatus, filterGroup])

  // Pagination
  const {
    paginatedItems: paginatedStudents,
    currentPage,
    totalPages,
    goToPage,
    itemsPerPage,
    totalItems,
  } = usePagination(filteredStudents, 20)

  // 🚀 PERF: Memoize stats to prevent recalculation on every render
  const { activeCount, totalRevenue } = useMemo(() => {
    const active = students?.filter((s) => s.status === 'active')
    return {
      activeCount: active?.length || 0,
      totalRevenue: active?.reduce((sum, s) => sum + (s?.fee || 0), 0) || 0,
    }
  }, [students])

  const handleEdit = (student: Student) => {
    setEditingStudent(student)
    setIsModalOpen(true)
  }

  // 🆕 Handle view student profile (read-only mode with payment history)
  const handleView = (student: Student) => {
    setViewingStudent(student)
    setIsProfileModalOpen(true)
  }

  // Handle edit button from StudentProfileModal
  const handleOpenEditFromProfile = () => {
    setIsProfileModalOpen(false)
    setIsModalOpen(true)
    // viewingStudent remains set, so it will open in edit mode
    setEditingStudent(viewingStudent)
  }

  const handleDelete = async (studentId: string, studentName: string) => {
    if (
      window.confirm(
        `Сигурни ли сте, че искате да изтриете ${studentName}?\n\nУченикът ще бъде маркиран като изтрит, но данните ще се запазят в архива.`
      )
    ) {
      await deleteStudent?.mutateAsync(studentId)
    }
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingStudent(null)
  }

  // Handle successful student creation - reopen modal to show QR code
  const handleStudentCreated = (student: Student) => {
    setEditingStudent(student) // This will cause modal to reopen with the new student data (including QR code)
  }

  // Close profile modal
  const handleCloseProfileModal = () => {
    setIsProfileModalOpen(false)
    setViewingStudent(null)
  }

  const handleViewHomework = (studentId: string) => {
    setSelectedStudentForHomework(studentId)
    setIsHomeworkModalOpen(true)
  }

  const handleCloseHomeworkModal = () => {
    setIsHomeworkModalOpen(false)
    setSelectedStudentForHomework(null)
  }

  // QR Code handlers
  const handleShowQR = async (student: Student) => {
    if (!student.studentCode) {
      console.error('Student has no studentCode')
      return
    }

    try {
      const qrUrl = await generateQRCodeDataUrl(student.studentCode)
      setQrCodeUrl(qrUrl)
      setQrModalStudent(student)
    } catch (error) {
      console.error('Error generating QR code:', error)
    }
  }

  const handleCloseQRModal = () => {
    setQrModalStudent(null)
    setQrCodeUrl('')
  }

  const handleDownloadQR = async () => {
    if (!qrModalStudent?.studentCode) {
      return
    }

    try {
      await downloadQRCode(qrModalStudent.studentCode, qrModalStudent.name)
    } catch (error) {
      console.error('Error downloading QR code:', error)
    }
  }

  // Handle view payments - navigate to PaymentsPage with student filter
  const handleViewPayments = (studentId: string) => {
    navigate('/payments', { state: { filterStudentId: studentId } })
  }

  // Handle add payment from profile modal - navigate to PaymentsPage with openModal and student pre-selected
  const handleAddPaymentFromProfile = () => {
    if (viewingStudent) {
      setIsProfileModalOpen(false)
      navigate('/payments', { state: { openModal: true, preselectedStudentId: viewingStudent.id } })
    }
  }

  // 🆕 Handle direct payment from student card - opens PaymentModal without navigation
  const handleDirectPayment = (studentId: string) => {
    setStudentIdForPayment(studentId)
    setIsPaymentModalOpen(true)
    setOpenDropdownId(null)
  }

  // 🆕 Close payment modal
  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false)
    setStudentIdForPayment(null)
  }

  // 🆕 Get payment status for a student (for color coding)
  const getPaymentStatus = (student: Student): 'paid' | 'upcoming' | 'overdue' => {
    const dueDate =
      student?.dueDate instanceof Date ? student?.dueDate : student?.dueDate?.toDate?.()
    if (!dueDate) {
      return 'paid'
    } // No due date = assume paid

    const now = new Date()
    const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    if (isOverdue(dueDate)) {
      return 'overdue'
    }
    if (dueDate <= weekLater) {
      return 'upcoming'
    }
    return 'paid'
  }

  // 🆕 Get status color classes for card
  const getPaymentStatusColor = (status: 'paid' | 'upcoming' | 'overdue') => {
    switch (status) {
      case 'overdue':
        return 'border-l-4 border-l-red-500'
      case 'upcoming':
        return 'border-l-4 border-l-amber-400'
      case 'paid':
        return 'border-l-4 border-l-emerald-500'
    }
  }

  // 🆕 Dynamic Color Coding for Groups (Hash-based)
  const getGroupColorClass = (group: string) => {
    if (!group) {
      return 'bg-gray-100 text-gray-800 border-gray-200'
    }

    const themes = [
      'bg-indigo-100 text-indigo-800 border-indigo-200',
      'bg-violet-100 text-violet-800 border-violet-200',
      'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
      'bg-pink-100 text-pink-800 border-pink-200',
      'bg-orange-100 text-orange-800 border-orange-200',
      'bg-teal-100 text-teal-800 border-teal-200',
      'bg-cyan-100 text-cyan-800 border-cyan-200',
    ]

    let hash = 0
    for (let i = 0; i < group.length; i++) {
      hash = group.charCodeAt(i) + ((hash << 5) - hash)
    }

    const index = Math.abs(hash) % themes.length
    return themes[index]
  }

  // 🆕 Toggle dropdown menu
  const toggleDropdown = (studentId: string) => {
    setOpenDropdownId(openDropdownId === studentId ? null : studentId)
  }

  // 🔒 All conditional returns MUST be after all hooks and functions
  // 🔒 SECURITY: Only teachers and admins can view all students
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане на ученици...</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-screen p-4 md:p-6 space-y-6 relative">
      {/* Pull-to-refresh indicator */}
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Ученици</h1>
          <p className="text-gray-500 mt-1">Управление на ученици и техните профили</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => exportStudentsToExcel(filteredStudents)}
            className="bg-white hover:bg-cream-100 text-gray-700 border border-cream-400 px-4 py-2 rounded-xl flex items-center gap-2 transition shadow-sm"
            disabled={filteredStudents.length === 0}
          >
            <FileDown className="w-5 h-5" />
            <span className="hidden md:inline">Експорт Excel</span>
          </button>
          <button
            onClick={() => setIsCSVModalOpen(true)}
            className="bg-white hover:bg-cream-100 text-gray-700 border border-cream-400 px-4 py-2 rounded-xl flex items-center gap-2 transition shadow-sm"
          >
            <Upload className="w-5 h-5" />
            <span className="hidden md:inline">CSV Import</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-500 hover:to-yellow-600 text-amber-900 font-semibold px-4 py-2 rounded-xl flex items-center gap-2 transition shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-5 h-5" />
            Добави ученик
          </button>
        </div>
      </div>

      {/* Stats - BENTO GRID STYLE */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Active Students Card */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl p-6 shadow-lg shadow-indigo-500/20 text-white">
          <div className="relative z-10 flex justify-between items-start">
            <div>
              <p className="text-indigo-100 text-sm font-medium mb-1">Активни ученици</p>
              <h3 className="text-3xl font-bold">{activeCount}</h3>
            </div>
            <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
              <UsersIcon className="w-6 h-6 text-white" />
            </div>
          </div>
          {/* Decorative Circle */}
          <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-xl" />
        </div>

        {/* Total revenue Card */}
        <div className="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-6 shadow-lg shadow-emerald-500/20 text-white">
          <div className="relative z-10 flex justify-between items-start">
            <div>
              <p className="text-emerald-100 text-sm font-medium mb-1">Месечни приходи</p>
              <h3 className="text-3xl font-bold">{formatCurrency(totalRevenue)}</h3>
            </div>
            <div className="p-2 bg-white/20 backdrop-blur-sm rounded-lg">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
          {/* Decorative Circle */}
          <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full blur-xl" />
        </div>

        {/* Total Students Card */}
        <div className="relative overflow-hidden bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-500 text-sm font-medium mb-1">Общо ученици</p>
              <h3 className="text-3xl font-bold text-gray-900">{students?.length}</h3>
            </div>
            <div className="p-2 bg-gray-100 rounded-lg">
              <BookOpen className="w-6 h-6 text-gray-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters - REFRESHED UI */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Търсене по име..."
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400 transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Group filter */}
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
              <UsersIcon className="w-4 h-4" />
            </div>
            <select
              className="w-full md:w-48 bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-8 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400 transition"
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
            >
              <option value="all">Всички групи</option>
              {uniqueGroups?.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>

          {/* Status filter */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setFilterStatus('all')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                filterStatus === 'all'
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Всички
            </button>
            <button
              onClick={() => setFilterStatus('active')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                filterStatus === 'active'
                  ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                  : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
              }`}
            >
              Активни
            </button>
            <button
              onClick={() => setFilterStatus('inactive')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                filterStatus === 'inactive'
                  ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                  : 'bg-red-50 text-red-600 hover:bg-red-100'
              }`}
            >
              Неактивни
            </button>
          </div>

          {/* Clear All Filters Button */}
          {(searchTerm || filterStatus !== 'all' || filterGroup !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('')
                setFilterStatus('all')
                setFilterGroup('all')
              }}
              className="px-4 py-2 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition flex items-center gap-2 text-sm font-medium ml-auto md:ml-0"
              title="Изчисти всички филтри"
            >
              <X className="w-4 h-4" />
              <span className="hidden md:inline">Изчисти</span>
            </button>
          )}
        </div>
      </div>

      {/* Students Card Grid - Don't Make Me Think: Visual, scannable cards */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-cream-400 rounded-2xl p-12 text-center shadow-sm">
          <UsersIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени ученици</h3>
          <p className="text-gray-500 mb-4">
            {searchTerm
              ? 'Опитайте с друг критерий за търсене'
              : 'Започнете като добавите първия си ученик'}
          </p>
          {!searchTerm && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-900 font-semibold px-6 py-2 rounded-xl flex items-center gap-2 mx-auto"
            >
              <Plus className="w-5 h-5" />
              Добави първи ученик
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Responsive Grid: 1 col mobile, 2 col tablet, 3 col desktop, 4 col wide */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedStudents?.map((student) => {
              const paymentStatus = getPaymentStatus(student)
              const statusColorClass = getPaymentStatusColor(paymentStatus)
              const hasDiscount = student.baseFee && student.baseFee > student.fee
              const isDropdownOpen = openDropdownId === student.id

              return (
                <div
                  key={student?.id}
                  className={`bg-white border border-cream-400 rounded-2xl transition-all hover:shadow-lg shadow-sm ${statusColorClass}`}
                >
                  {/* Card Header - Clickable for profile */}
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      {/* Avatar & Basic Info */}
                      <div
                        className="flex items-center gap-3 cursor-pointer group"
                        onClick={() => handleView(student)}
                      >
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-gray-600 font-bold text-xl shadow-inner group-hover:scale-105 transition-transform duration-300">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900 group-hover:text-amber-600 transition-colors">
                            {student.name}
                          </h3>
                          {student.group && (
                            <span
                              className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${getGroupColorClass(student.group)}`}
                            >
                              {student.group}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Dropdown Menu Button */}
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleDropdown(student.id)
                          }}
                          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                        >
                          <MoreVertical className="w-5 h-5 text-gray-400" />
                        </button>

                        {/* Dropdown Menu */}
                        {isDropdownOpen && (
                          <>
                            {/* Backdrop to close dropdown */}
                            <div
                              className="fixed inset-0 z-10"
                              onClick={(e) => {
                                e.stopPropagation()
                                setOpenDropdownId(null)
                              }}
                            />
                            <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-20 py-1 ring-1 ring-black/5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleViewPayments(student.id)
                                  setOpenDropdownId(null)
                                }}
                                className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <CreditCard className="w-4 h-4 text-emerald-600" />
                                Виж плащания
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleViewHomework(student.id)
                                  setOpenDropdownId(null)
                                }}
                                className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <BookOpen className="w-4 h-4 text-blue-600" />
                                Домашни
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void handleShowQR(student)
                                  setOpenDropdownId(null)
                                }}
                                className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <QrCode className="w-4 h-4 text-purple-600" />
                                QR Код
                              </button>
                              <div className="border-t border-gray-100 my-1" />
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleEdit(student)
                                  setOpenDropdownId(null)
                                }}
                                className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <Edit className="w-4 h-4 text-gray-500" />
                                Редактирай
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void handleDelete(student.id, student.name)
                                  setOpenDropdownId(null)
                                }}
                                className="w-full px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                              >
                                <Trash2 className="w-4 h-4" />
                                Изтрий
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Stats Grid inside Card */}
                    <div className="grid grid-cols-2 gap-3 mt-4">
                      <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                        <span className="text-xs text-gray-500 block mb-0.5">Такса</span>
                        <div className="flex items-center gap-1.5">
                          {hasDiscount ? (
                            <>
                              <span className="text-xs text-gray-400 line-through decoration-red-400">
                                {Number(student.baseFee).toFixed(0)}
                              </span>
                              <span className="font-bold text-gray-900">
                                {Number(student.fee).toFixed(0)} лв
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-gray-900">
                              {Number(student.fee).toFixed(0)} лв
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className={`rounded-xl p-2.5 border ${
                          paymentStatus === 'overdue'
                            ? 'bg-red-50 border-red-100'
                            : paymentStatus === 'upcoming'
                              ? 'bg-amber-50 border-amber-100'
                              : 'bg-emerald-50 border-emerald-100'
                        }`}
                      >
                        <span
                          className={`text-xs block mb-0.5 ${
                            paymentStatus === 'overdue'
                              ? 'text-red-600'
                              : paymentStatus === 'upcoming'
                                ? 'text-amber-600'
                                : 'text-emerald-600'
                          }`}
                        >
                          Падеж
                        </span>
                        <div
                          className={`font-bold flex items-center gap-1 ${
                            paymentStatus === 'overdue'
                              ? 'text-red-700'
                              : paymentStatus === 'upcoming'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(student?.dueDate)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Filter Tags / Status Badges row */}
                  <div className="px-5 pb-3 flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        student?.status === 'active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {getStatusText(student?.status)}
                    </span>
                    {hasDiscount && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-700 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                        Промо
                      </span>
                    )}
                  </div>

                  {/* Actions Footer */}
                  <div className="p-3 border-t border-gray-100 bg-gray-50/50 flex gap-2">
                    <button
                      onClick={() => handleView(student)}
                      className="flex-1 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 py-2.5 px-3 rounded-xl text-sm font-semibold shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      Профил
                    </button>
                    <button
                      onClick={() => handleDirectPayment(student.id)}
                      className={`flex-1 py-2.5 px-3 rounded-xl text-sm font-semibold shadow-sm transition-all flex items-center justify-center gap-2 text-white ${
                        paymentStatus === 'overdue'
                          ? 'bg-gradient-to-r from-red-500 to-rose-600 shadow-red-500/20'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/20'
                      }`}
                    >
                      <Wallet className="w-4 h-4" />
                      Плати
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          <div className="mt-6">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={goToPage}
              itemsPerPage={itemsPerPage}
              totalItems={totalItems}
            />
          </div>
        </>
      )}

      {/* Student Modal */}
      {isModalOpen && (
        <StudentModal
          student={editingStudent}
          onClose={handleCloseModal}
          onSuccess={handleStudentCreated}
        />
      )}

      {/* CSV Import Modal */}
      {isCSVModalOpen && <CSVImportModal onClose={() => setIsCSVModalOpen(false)} />}

      {/* Homework Modal */}
      {isHomeworkModalOpen && selectedStudentForHomework && (
        <HomeworkModal studentId={selectedStudentForHomework} onClose={handleCloseHomeworkModal} />
      )}

      {/* QR Code Modal */}
      {qrModalStudent && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          role="presentation"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
            {/* Header */}
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">QR Код за свързване</h2>
                  <p className="text-green-100 text-sm mt-1">{qrModalStudent.name}</p>
                </div>
                <button
                  onClick={handleCloseQRModal}
                  className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                  title="Затвори"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Student Code */}
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-2">Код на ученика</p>
                <p className="text-2xl font-mono font-bold text-primary">
                  {qrModalStudent.studentCode}
                </p>
              </div>

              {/* QR Code */}
              {qrCodeUrl && (
                <div className="flex flex-col items-center gap-4">
                  <div className="border-4 border-green-100 rounded-xl p-4 bg-white">
                    <img src={qrCodeUrl} alt="QR Code" className="w-64 h-64" />
                  </div>

                  <p className="text-sm text-gray-600 text-center max-w-xs">
                    Родителите могат да сканират този QR код, за да свържат детето си с акаунта си
                  </p>

                  <button onClick={handleDownloadQR} className="btn btn-primary w-full">
                    <Download className="w-4 h-4" />
                    Изтегли QR код
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Student Profile Modal - read-only view with payment history */}
      {isProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseProfileModal}
          onEdit={handleOpenEditFromProfile}
          onPay={handleAddPaymentFromProfile}
        />
      )}

      {/* Direct Payment Modal - allows paying without navigation */}
      {isPaymentModalOpen && studentIdForPayment && (
        <PaymentModal
          onClose={handleClosePaymentModal}
          preselectedStudentId={studentIdForPayment}
        />
      )}
    </div>
  )
}
