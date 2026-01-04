import { useState, useCallback } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Percent,
  Tag,
  ChevronDown,
  MoreVertical,
  Calendar,
  X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useDiscounts, useDeleteDiscount } from '@/hooks/useDiscounts'
import { useStudents } from '@/hooks/useStudents'
import { formatDate, bgnToEur } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import DiscountModal from '@/components/DiscountModal'
import StudentProfileModal from '@/components/StudentProfileModal'
import PaymentModal from '@/components/PaymentModal'
import { Discount, Student } from '@/types'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'

export default function DiscountsPage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData } = useAuth()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { discounts, loading } = useDiscounts({ limit: 50 })
  const { students } = useStudents()
  const deleteDiscount = useDeleteDiscount()

  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingDiscount, setEditingDiscount] = useState<Discount | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('all')

  // Student Profile Modal state
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isStudentProfileModalOpen, setIsStudentProfileModalOpen] = useState(false)

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null)

  // Pull-to-refresh for mobile
  const handleRefresh = useCallback(async () => {
    // Firestore uses real-time subscriptions - refresh provides visual feedback
    await new Promise((resolve) => setTimeout(resolve, 800))
  }, [])

  const {
    containerRef,
    pullProgress,
    isRefreshing,
    pullDistance,
  } = usePullToRefresh({ onRefresh: handleRefresh })

  // Handle click on student name to open student profile
  const handleStudentClick = (studentId: string) => {
    const student = students?.find((s) => s.id === studentId)
    if (student) {
      setViewingStudent(student)
      setIsStudentProfileModalOpen(true)
    }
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

  // Check if discount is active
  const isDiscountActive = (discount: Discount) => {
    const now = new Date()
    const endDate = discount?.endDate instanceof Date ? discount?.endDate : discount?.endDate.toDate()
    return discount?.isActive && endDate >= now
  }

  // Filter discounts
  const filteredDiscounts = discounts?.filter((discount) => {
    const matchesSearch = discount?.studentName.toLowerCase().includes(searchTerm?.toLowerCase())
    const isActive = isDiscountActive(discount)
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && isActive) ||
      (statusFilter === 'expired' && !isActive)

    return matchesSearch && matchesStatus
  })

  // Active discounts count
  const activeDiscountsCount = discounts?.filter(isDiscountActive).length
  const expiredDiscountsCount = discounts?.length - activeDiscountsCount

  // Calculate total savings
  const totalSavings = discounts?.reduce((sum, d) => {
    if (isDiscountActive(d)) {
      return sum + (d.type === 'Фиксирана сума' ? d.value : 0)
    }
    return sum
  }, 0)

  const handleEdit = (discount: Discount) => {
    setEditingDiscount(discount)
    setIsModalOpen(true)
    setOpenDropdownId(null)
  }

  const handleDelete = async (discountId: string, studentName: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете отстъпката за ${studentName}?`)) {
      await deleteDiscount?.mutateAsync(discountId)
    }
    setOpenDropdownId(null)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingDiscount(null)
  }

  const handleClearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
  }

  const hasActiveFilters = searchTerm || statusFilter !== 'all'

  // 🔒 All conditional returns MUST be after all hooks
  // 🔒 SECURITY: Only teachers and admins can manage discounts
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на отстъпки...</p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="p-6 space-y-6 animate-fade-in relative"
    >
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Отстъпки</h1>
          <p className="text-gray-600 mt-1">Управление на отстъпки за ученици</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
          <Plus className="w-5 h-5" />
          Добави отстъпка
        </button>
      </div>

      {/* Stats - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Discounts */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-6 text-white shadow-lg shadow-orange-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Percent className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-orange-100">Общо отстъпки</p>
            <p className="mt-2 text-3xl font-bold">{discounts?.length}</p>
            <p className="mt-1 text-sm text-orange-100">регистрирани</p>
          </div>
        </div>

        {/* Active Discounts */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white shadow-lg shadow-green-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Tag className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-green-100">Активни отстъпки</p>
            <p className="mt-2 text-3xl font-bold">{activeDiscountsCount}</p>
            <p className="mt-1 text-sm text-green-100">в момента</p>
          </div>
        </div>

        {/* Total Savings */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-50 rounded-xl">
              <Percent className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Изтекли отстъпки</p>
              <p className="text-2xl font-bold text-gray-900">{expiredDiscountsCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Filters */}
      <div className="card rounded-2xl">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-gray-400" />
            <span className="font-medium text-gray-900">Филтри и търсене</span>
            {hasActiveFilters && (
              <span className="px-2 py-0.5 text-xs font-medium bg-primary text-white rounded-full">
                Активни
              </span>
            )}
          </div>
          <ChevronDown
            className={`w-5 h-5 text-gray-400 transition-transform ${showFilters ? 'rotate-180' : ''}`}
          />
        </button>

        {showFilters && (
          <div className="px-4 pb-4 border-t border-gray-100 pt-4 space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Търсене по име на ученик..."
                className="input pl-10 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e?.target.value)}
              />
            </div>

            {/* Status filter */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setStatusFilter('all')}
                className={`btn ${statusFilter === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              >
                Всички ({discounts?.length})
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  statusFilter === 'active'
                    ? 'bg-green-500 text-white shadow-lg shadow-green-500/20'
                    : 'bg-green-50 text-green-600 hover:bg-green-100'
                }`}
              >
                Активни ({activeDiscountsCount})
              </button>
              <button
                onClick={() => setStatusFilter('expired')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  statusFilter === 'expired'
                    ? 'bg-gray-500 text-white shadow-lg shadow-gray-500/20'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Изтекли ({expiredDiscountsCount})
              </button>
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button onClick={handleClearFilters} className="btn btn-ghost text-gray-600">
                <X className="w-4 h-4" />
                Изчисти филтри
              </button>
            )}
          </div>
        )}
      </div>

      {/* Discounts Cards Grid */}
      {filteredDiscounts.length === 0 ? (
        <div className="card rounded-2xl text-center py-12">
          <Percent className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени отстъпки</h3>
          <p className="text-gray-600 mb-4">
            {searchTerm
              ? 'Опитайте с друг критерий за търсене'
              : 'Започнете като добавите първата си отстъпка'}
          </p>
          {!searchTerm && (
            <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
              <Plus className="w-5 h-5" />
              Добави първа отстъпка
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDiscounts?.map((discount) => {
            const isActive = isDiscountActive(discount)
            const startDate =
              discount?.startDate instanceof Date
                ? discount?.startDate
                : discount?.startDate.toDate()
            const endDate =
              discount?.endDate instanceof Date ? discount?.endDate : discount?.endDate.toDate()

            return (
              <div
                key={discount?.id}
                className={`card rounded-2xl hover:shadow-lg transition-all duration-200 border ${
                  isActive ? 'border-green-200 bg-white' : 'border-gray-200 bg-gray-50 opacity-75'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <button
                      className="font-semibold text-gray-900 hover:text-primary transition-colors text-left"
                      onClick={() => handleStudentClick(discount?.studentId)}
                    >
                      {discount?.studentName}
                    </button>
                    <div className="flex items-center gap-2 mt-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          isActive
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {isActive ? 'Активна' : 'Изтекла'}
                      </span>
                    </div>
                  </div>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setOpenDropdownId(openDropdownId === discount?.id ? null : discount?.id)
                      }
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <MoreVertical className="w-5 h-5 text-gray-400" />
                    </button>

                    {/* Dropdown Menu */}
                    {openDropdownId === discount?.id && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setOpenDropdownId(null)}
                        />
                        <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-20">
                          <button
                            onClick={() => handleEdit(discount)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit className="w-4 h-4" />
                            Редактиране
                          </button>
                          <button
                            onClick={() => handleDelete(discount?.id, discount?.studentName)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 flex items-center gap-2 text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                            Изтриване
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Discount Value */}
                <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-4 mb-4">
                  <p className="text-sm text-orange-600 mb-1">Отстъпка</p>
                  <p className="text-2xl font-bold text-orange-700">
                    {discount.type === 'Процент' ? (
                      <>{discount?.value}%</>
                    ) : (
                      <>{formatCurrency(discount?.value)}</>
                    )}
                  </p>
                  <span className="inline-flex items-center px-2 py-0.5 mt-2 rounded-md text-xs font-medium bg-white text-orange-600">
                    {discount?.type}
                  </span>
                </div>

                {/* Period */}
                <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>
                    {formatDate(startDate)} - {formatDate(endDate)}
                  </span>
                </div>

                {/* Reason */}
                {discount?.reason && (
                  <div className="pt-3 border-t border-gray-100">
                    <p className="text-sm text-gray-500 line-clamp-2">{discount?.reason}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Discount Modal */}
      {isModalOpen && <DiscountModal discount={editingDiscount} onClose={handleCloseModal} />}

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
