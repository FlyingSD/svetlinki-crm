import { useState, useEffect, useMemo, memo, useRef } from 'react'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  CreditCard,
  TrendingUp,
  Calendar,
  FileDown,
  Users,
  X,
  ChevronDown,
  ChevronUp,
  Package,
  MoreVertical,
  Banknote,
  Wallet,
  Receipt,
  Clock,
  Filter,
} from 'lucide-react'
import { usePayments, useDeletePayment } from '@/hooks/usePayments'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { usePagination } from '@/hooks/usePagination'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import { useAuth } from '@/hooks/useAuth'
import { useStudentsByParent, useStudents } from '@/hooks/useStudents'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { exportPaymentsToExcel } from '@/utils/excelExport'
import PaymentModal from '@/components/PaymentModal'
import BulkPaymentModal from '@/components/BulkPaymentModal'
import StudentModal from '@/components/StudentModal'
import StudentProfileModal from '@/components/StudentProfileModal'
import DateRangePicker from '@/components/DateRangePicker'
import Pagination from '@/components/Pagination'
import { StudentPayment, Student } from '@/types'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

function PaymentsPage() {
  const { payments, loading } = usePayments()
  const deletePayment = useDeletePayment()
  const { user, isParent, isAdmin } = useAuth()
  const { students: myChildren } = useStudentsByParent(user?.uid || '')
  const { students: allStudents } = useStudents()
  const { config } = useSystemConfig()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const highlightProcessed = useRef(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState<StudentPayment | null>(null)
  const [filterMethod, setFilterMethod] = useState<string>('all')
  const [filterStudentId, setFilterStudentId] = useState<string>('all')
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [endDate, setEndDate] = useState<Date | null>(null)
  const [shouldOpenModal, setShouldOpenModal] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  // Student modals state for clickable names
  const [isStudentProfileModalOpen, setIsStudentProfileModalOpen] = useState(false)
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false)
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)

  // Card expansion state (for progressive disclosure)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set())

  // Dropdown menu state
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)

  // State for pre-selected student when opening modal from StudentProfileModal
  const [preselectedStudentId, setPreselectedStudentId] = useState<string | undefined>(undefined)

  // Pull-to-refresh (data is real-time via Firestore, this provides native-like feedback)
  const { isRefreshing, pullDistance, pullProgress, containerRef } = usePullToRefresh({
    onRefresh: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
    disabled: loading,
  })

  // Auto-open modal if navigated from Dashboard QuickActions
  useEffect(() => {
    const state = location.state as {
      openModal?: boolean
      filterStudentId?: string
      preselectedStudentId?: string
    } | null
    if (state?.openModal) {
      setShouldOpenModal(true)
      if (state?.preselectedStudentId) {
        setPreselectedStudentId(state.preselectedStudentId)
      }
      navigate('.', { replace: true, state: {} })
    }
    if (state?.filterStudentId) {
      setFilterStudentId(state.filterStudentId)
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
    if (highlightId && payments && payments.length > 0) {
      const paymentToHighlight = payments.find((p) => p.id === highlightId)
      if (paymentToHighlight) {
        // Open the payment edit modal
        setEditingPayment(paymentToHighlight)
        setIsModalOpen(true)
        highlightProcessed.current = true
        // Clear the highlight parameter from URL
        setSearchParams({}, { replace: true })
      }
    }
  }, [loading, payments, searchParams, setSearchParams])

  // For parents: get list of their children's IDs
  const myChildrenIds = isParent ? myChildren?.map((s) => s?.id) : []

  // Filter payments
  const filteredPayments = useMemo(() => {
    return (
      payments?.filter((payment) => {
        if (isParent && !myChildrenIds?.includes(payment?.studentId)) {
          return false
        }
        const matchesSearch = payment?.studentName.toLowerCase().includes(searchTerm?.toLowerCase())
        const matchesMethod = filterMethod === 'all' || payment.method === filterMethod
        const matchesStudent = filterStudentId === 'all' || payment.studentId === filterStudentId

        let matchesDateRange = true
        if (startDate || endDate) {
          const paymentDate = payment?.date instanceof Date ? payment?.date : payment?.date.toDate()

          // Normalize payment date to start of day for comparison
          const pDate = new Date(paymentDate)
          pDate.setHours(0, 0, 0, 0)

          if (startDate) {
            const sDate = new Date(startDate)
            sDate.setHours(0, 0, 0, 0)
            if (pDate < sDate) {
              matchesDateRange = false
            }
          }

          if (endDate) {
            const eDate = new Date(endDate)
            eDate.setHours(23, 59, 59, 999)
            const pDateEnd = new Date(paymentDate) // Use original time for end date check
            if (pDateEnd > eDate) {
              matchesDateRange = false
            }
          }
        }

        return matchesSearch && matchesMethod && matchesStudent && matchesDateRange
      }) || []
    )
  }, [
    payments,
    searchTerm,
    filterMethod,
    filterStudentId,
    startDate,
    endDate,
    isParent,
    myChildrenIds,
  ])

  // Group payments by studentId (merging dates)
  interface PaymentGroup {
    groupKey: string
    studentId: string
    studentName: string
    latestDate: Date
    payments: StudentPayment[]
    totalAmount: number
    totalAmountEUR: number
    method: string // Method of the LATEST payment
  }

  const groupedPayments = useMemo(() => {
    const groups: Record<string, PaymentGroup> = {}

    filteredPayments?.forEach((payment) => {
      const studentId = payment.studentId
      const paymentDate = payment?.date instanceof Date ? payment?.date : payment?.date.toDate()

      if (!groups[studentId]) {
        groups[studentId] = {
          groupKey: studentId,
          studentId: studentId,
          studentName: payment.studentName,
          latestDate: paymentDate,
          payments: [],
          totalAmount: 0,
          totalAmountEUR: 0,
          method: payment.method, // Initialize with first encountered (will be updated if we find newer)
        }
      }

      const group = groups[studentId]
      group.payments.push(payment)
      // Use BGN amounts directly (amount field stores BGN values)
      group.totalAmountEUR += payment.amount ?? 0 // Note: field name kept for compatibility but stores BGN
      group.totalAmount += payment.amount

      // Keep track of the latest date and method
      if (paymentDate > group.latestDate) {
        group.latestDate = paymentDate
        group.method = payment.method
      }
    })

    // Convert to array and sort by latest date descending
    return Object.values(groups).sort((a, b) => b.latestDate.getTime() - a.latestDate.getTime())
  }, [filteredPayments])

  // Pagination for grouped payments (20 cards per page)
  const {
    currentPage,
    totalPages,
    paginatedItems: paginatedGroups,
    goToPage,
    itemsPerPage,
    totalItems,
  } = usePagination(groupedPayments, 20)

  // Stats - Use BGN amounts directly (amount field stores BGN values)
  const totalRevenue = isAdmin ? payments?.reduce((sum, p) => sum + (p?.amount ?? 0), 0) : 0

  const thisMonth = isAdmin
    ? payments?.filter((p) => {
        const paymentDate = p?.date instanceof Date ? p?.date : p?.date.toDate()
        const now = new Date()
        return (
          paymentDate?.getMonth() === now?.getMonth() &&
          paymentDate?.getFullYear() === now?.getFullYear()
        )
      })
    : []
  const monthRevenue = isAdmin ? thisMonth?.reduce((sum, p) => sum + (p?.amount ?? 0), 0) : 0

  // 🆕 Day Revenue Calculation for "Daily Recon"
  const todayPayments = isAdmin
    ? payments?.filter((p) => {
        const paymentDate = p?.date instanceof Date ? p?.date : p?.date.toDate()
        const now = new Date()
        return (
          paymentDate?.getDate() === now.getDate() &&
          paymentDate?.getMonth() === now.getMonth() &&
          paymentDate?.getFullYear() === now.getFullYear()
        )
      })
    : []
  const todayRevenue = isAdmin ? todayPayments?.reduce((sum, p) => sum + (p?.amount ?? 0), 0) : 0

  const handleEdit = (payment: StudentPayment) => {
    setEditingPayment(payment)
    setIsModalOpen(true)
    setOpenDropdown(null)
  }

  const handleDelete = async (paymentId: string, studentName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете плащането на ${studentName}?`)) {
      await deletePayment?.mutateAsync(paymentId)
    }
    setOpenDropdown(null)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingPayment(null)
    setPreselectedStudentId(undefined)
  }

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setFilterMethod('all')
    setFilterStudentId('all')
    setStartDate(null)
    setEndDate(null)
  }

  // 🆕 Quick Filter: Today
  const handleFilterToday = () => {
    setStartDate(new Date())
    setEndDate(new Date())
  }

  const handleStudentClick = (studentId: string) => {
    const student = allStudents?.find((s) => s.id === studentId)
    if (student) {
      setViewingStudent(student)
      setIsStudentProfileModalOpen(true)
    }
  }

  const handleCloseProfileModal = () => {
    setIsStudentProfileModalOpen(false)
    setViewingStudent(null)
  }

  // Handle payment from profile modal
  const handleAddPaymentFromProfile = () => {
    if (viewingStudent) {
      setPreselectedStudentId(viewingStudent.id)
      setIsStudentProfileModalOpen(false)
      setIsModalOpen(true)
    }
  }

  const handleCloseStudentModal = () => {
    setIsStudentModalOpen(false)
    setViewingStudent(null)
  }

  const toggleCardExpand = (groupKey: string) => {
    const newExpanded = new Set(expandedCards)
    if (newExpanded.has(groupKey)) {
      newExpanded.delete(groupKey)
    } else {
      newExpanded.add(groupKey)
    }
    setExpandedCards(newExpanded)
  }

  const getMethodIcon = (method: string) => {
    const iconMap: Record<string, JSX.Element> = {
      Кеш: <Banknote className="w-4 h-4" />,
      ПОС: <CreditCard className="w-4 h-4" />,
      'Банков път': <Wallet className="w-4 h-4" />,
      Фактура: <Receipt className="w-4 h-4" />,
    }
    return iconMap[method] || <CreditCard className="w-4 h-4" />
  }

  // 🆕 Dynamic Color Coding for Payment Methods (Hash-based)
  // This ensures that even if new methods are added to SystemConfig, they get a consistent color
  const getMethodColorClass = (method: string) => {
    const themes = [
      'bg-emerald-100 text-emerald-800 border-emerald-200', // Theme 0: Green (Cash-like)
      'bg-blue-100 text-blue-800 border-blue-200', // Theme 1: Blue (Bank-like)
      'bg-purple-100 text-purple-800 border-purple-200', // Theme 2: Purple (POS-like)
      'bg-amber-100 text-amber-800 border-amber-200', // Theme 3: Amber (Warning/Invoice)
      'bg-rose-100 text-rose-800 border-rose-200', // Theme 4: Rose
      'bg-cyan-100 text-cyan-800 border-cyan-200', // Theme 5: Cyan
      'bg-indigo-100 text-indigo-800 border-indigo-200', // Theme 6: Indigo
    ]

    // Simple hash function to map string -> index 0..6
    let hash = 0
    for (let i = 0; i < method.length; i++) {
      hash = method.charCodeAt(i) + ((hash << 5) - hash)
    }

    // Ensure positive index
    const index = Math.abs(hash) % themes.length
    return themes[index]
  }

  const hasActiveFilters =
    searchTerm || filterMethod !== 'all' || filterStudentId !== 'all' || startDate || endDate

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане на плащания...</p>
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Плащания и Контрол</h1>
          <p className="text-gray-500 mt-1">Финансов анализ и засичане на каса</p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          {!isParent && (
            <button
              onClick={() => setIsBulkModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-semibold shadow-md shadow-indigo-500/20 transition flex items-center gap-2"
            >
              <Users className="w-5 h-5" />
              <span className="hidden sm:inline">Групово плащане</span>
            </button>
          )}
          <button
            onClick={() => exportPaymentsToExcel(filteredPayments)}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 py-2.5 rounded-xl font-medium transition flex items-center gap-2"
            disabled={filteredPayments.length === 0}
          >
            <FileDown className="w-5 h-5" />
            <span className="hidden lg:inline">Експорт</span>
          </button>
          {!isParent && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-gradient-to-r from-amber-400 to-orange-500 text-white px-4 py-2.5 rounded-xl font-semibold shadow-lg shadow-amber-500/25 transition flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>Добави</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Grid - Bento Style (Admin only) */}
      {isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 🆕 Today Revenue - Most Important for Daily Recon */}
          <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-5 shadow-lg shadow-indigo-500/20 text-white relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <Clock className="w-16 h-16" />
            </div>
            <div className="flex items-center justify-between mb-3 relative z-10">
              <span className="text-indigo-100 font-medium">Оборот Днес</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Clock className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold relative z-10">{formatCurrency(todayRevenue)}</p>
            <p className="text-indigo-200 text-sm mt-1 relative z-10">
              {todayPayments?.length} транзакции днес
            </p>
          </div>

          {/* This Month - Blue */}
          <div className="bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl p-5 shadow-lg shadow-blue-500/20 text-white relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-blue-100 font-medium">Приходи Месец</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Calendar className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold">{formatCurrency(monthRevenue)}</p>
          </div>

          {/* Total Revenue - Emerald */}
          <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-5 shadow-lg shadow-emerald-500/20 text-white relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-emerald-100 font-medium">Общо Приходи</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold">{formatCurrency(totalRevenue)}</p>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4 justify-between">
          {/* Search */}
          <div className="flex-1 relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Търси по име на ученик..."
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400 transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Quick Actions & Toggles */}
          <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
            {/* 🆕 Today Filter Button */}
            <button
              onClick={handleFilterToday}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                startDate?.toDateString() === new Date().toDateString() &&
                endDate?.toDateString() === new Date().toDateString()
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <Clock className="w-4 h-4" />
              Днес
            </button>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap border ${
                showFilters
                  ? 'bg-gray-800 text-white border-gray-800'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Filter className="w-4 h-4" />
              Филтри
            </button>

            {hasActiveFilters && (
              <button
                onClick={handleClearAllFilters}
                className="flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                Изчисти
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Extended Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 animate-slide-down">
            <select
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-gray-900 text-sm focus:outline-none focus:border-amber-400"
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
            >
              <option value="all">Всички ученици</option>
              {allStudents?.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name}
                </option>
              ))}
            </select>

            <select
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-gray-900 text-sm focus:outline-none focus:border-amber-400"
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
            >
              <option value="all">Всички методи на плащане</option>
              {config.paymentMethods.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>

            <div className="md:col-span-3">
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onStartDateChange={setStartDate}
                onEndDateChange={setEndDate}
                onClear={() => {
                  setStartDate(null)
                  setEndDate(null)
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Payment Cards Grid */}
      {groupedPayments.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
          <CreditCard className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени плащания</h3>
          <p className="text-gray-500 mb-6">
            {hasActiveFilters
              ? 'Опитайте да промените критериите за търсене'
              : 'В момента няма записани плащания'}
          </p>
          {!hasActiveFilters && !isParent && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-amber-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-amber-600 transition inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Добави първо плащане
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedGroups.map((group) => {
              const isExpanded = expandedCards.has(group.groupKey)
              const student = allStudents?.find((s) => s.id === group.studentId)
              const hasDiscount = student?.baseFee && student.baseFee > student.fee
              const isDropdownOpen = openDropdown === group.groupKey

              return (
                <div
                  key={group.groupKey}
                  className="bg-white border border-gray-200 rounded-2xl hover:shadow-md transition-all shadow-sm"
                >
                  {/* Card Header */}
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div className="w-12 h-12 bg-gradient-to-br from-gray-700 to-gray-900 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-sm">
                        {group.studentName?.charAt(0) || '?'}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <div>
                            {student ? (
                              <button
                                onClick={() => handleStudentClick(group.studentId)}
                                className="font-bold text-gray-900 hover:text-indigo-600 transition truncate text-lg"
                              >
                                {group.studentName}
                              </button>
                            ) : (
                              <span className="font-bold text-gray-900 truncate text-lg">
                                {group.studentName || 'Неизвестен'}
                              </span>
                            )}
                            {student && (
                              <p className="text-sm text-gray-500 truncate">{student.group}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-bold text-emerald-600">
                              {formatCurrency(group.totalAmountEUR)}
                            </div>
                            <div className="text-xs text-gray-400">
                              {formatDate(group.latestDate)}
                            </div>
                          </div>
                        </div>

                        {/* Tags Row */}
                        <div className="flex items-center gap-2 flex-wrap mt-2">
                          {/* 🆕 Color Coded Method Tag */}
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${getMethodColorClass(group.method)}`}
                          >
                            {getMethodIcon(group.method)}
                            {group.method}
                          </span>

                          {group.payments.length > 1 && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-medium border border-blue-100">
                              <Package className="w-3 h-3" />
                              {group.payments.length} транзакции
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Dropdown Menu Button */}
                      {!isParent && (
                        <div className="relative ml-1">
                          <button
                            onClick={() => setOpenDropdown(isDropdownOpen ? null : group.groupKey)}
                            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                          >
                            <MoreVertical className="w-5 h-5 text-gray-400" />
                          </button>

                          {isDropdownOpen && (
                            <>
                              <div
                                className="fixed inset-0 z-10"
                                onClick={() => setOpenDropdown(null)}
                              />
                              <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-20 py-1">
                                {group.payments.length === 1 && (
                                  <button
                                    onClick={() => handleEdit(group.payments[0])}
                                    className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                  >
                                    <Edit className="w-4 h-4 text-blue-600" />
                                    Редактирай
                                  </button>
                                )}
                                {student && (
                                  <button
                                    onClick={() => {
                                      handleStudentClick(group.studentId)
                                      setOpenDropdown(null)
                                    }}
                                    className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                  >
                                    <Users className="w-4 h-4 text-indigo-600" />
                                    Профил на ученик
                                  </button>
                                )}
                                <div className="border-t border-gray-100 my-1" />
                                {group.payments.length === 1 && (
                                  <button
                                    onClick={() =>
                                      handleDelete(group.payments[0].id, group.studentName)
                                    }
                                    className="w-full px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    Изтрий
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Details Toggle */}
                  <button
                    onClick={() => toggleCardExpand(group.groupKey)}
                    className="w-full px-4 py-2 bg-gray-50 border-t border-gray-100 flex items-center justify-center gap-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span className="text-xs font-medium uppercase tracking-wider">
                          Скрий детайли
                        </span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        <span className="text-xs font-medium uppercase tracking-wider">
                          {group.payments.length > 1
                            ? `Покажи история (${group.payments.length})`
                            : 'Покажи детайли'}
                        </span>
                      </>
                    )}
                  </button>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="bg-gray-50 border-t border-gray-200 p-3 space-y-2">
                      {group.payments.map((payment, index) => (
                        <div
                          key={payment.id}
                          className="flex items-center justify-between py-2 px-3 bg-white rounded-lg border border-gray-200 shadow-sm"
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono text-gray-400">#{index + 1}</span>
                              <span className="text-xs text-gray-500">
                                {formatDate(payment.date)}
                              </span>
                            </div>
                            <span className="text-sm font-medium text-gray-900">
                              {payment.article || 'Такса обучение'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-gray-900">
                              {formatCurrency(payment.amount)}
                            </span>
                            {!isParent && (
                              <div className="flex gap-1">
                                <button
                                  onClick={() => handleEdit(payment)}
                                  className="p-1.5 hover:bg-gray-100 rounded text-gray-400 hover:text-blue-600 transition"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(payment.id, group.studentName)}
                                  className="p-1.5 hover:bg-red-50 rounded text-gray-400 hover:text-red-600 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={goToPage}
                itemsPerPage={itemsPerPage}
                totalItems={totalItems}
              />
            </div>
          )}

          {/* Results Count */}
          <p className="text-center text-gray-400 text-sm mt-4">
            {totalPages > 1
              ? `Страница ${currentPage} от ${totalPages} (${groupedPayments.length} ученици общо)`
              : `Показани ${groupedPayments.length} резултата`}
          </p>
        </>
      )}

      {/* Payment Modal */}
      {isModalOpen && (
        <PaymentModal
          payment={editingPayment}
          onClose={handleCloseModal}
          preselectedStudentId={preselectedStudentId}
        />
      )}

      {/* Bulk Payment Modal */}
      {isBulkModalOpen && <BulkPaymentModal onClose={() => setIsBulkModalOpen(false)} />}

      {/* Student Profile Modal */}
      {isStudentProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseProfileModal}
          onPay={handleAddPaymentFromProfile}
        />
      )}

      {/* Student Edit Modal */}
      {isStudentModalOpen && viewingStudent && (
        <StudentModal student={viewingStudent} onClose={handleCloseStudentModal} />
      )}
    </div>
  )
}

// export default memo(PaymentsPage) replaced by simple export default to avoid HMR issues during fast iterating
export default PaymentsPage
