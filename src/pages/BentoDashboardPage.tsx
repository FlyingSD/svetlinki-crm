import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  Calendar,
  AlertCircle,
  CreditCard,
  UserPlus,
  BookOpen,
  CheckCircle,
  Clock,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { useTodayEvents } from '@/hooks/useEvents'
import { formatDate, isOverdue } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { Link, useNavigate } from 'react-router-dom'
import StudentProfileModal from '@/components/StudentProfileModal'
import PaymentModal from '@/components/PaymentModal'
import { Student } from '@/types'
import { useMemo, useState } from 'react'
import RevenueExpensesChart from '@/components/RevenueExpensesChart'
import ExpensesByCategoryChart from '@/components/ExpensesByCategoryChart'

export default function BentoDashboardPage() {
  const navigate = useNavigate()
  const { isAdmin, isTeacher, userData } = useAuth()
  const { students } = useStudents()
  const { payments } = usePayments()
  const { expenses } = useExpenses()
  const { events: todayEvents } = useTodayEvents()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [studentIdForPayment, setStudentIdForPayment] = useState<string | null>(null)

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
  }

  // Calculate stats - Use BGN amounts directly (amount field stores BGN values)
  const activeStudents = students?.filter((s) => s.status === 'active')
  const totalRevenue = isAdmin ? payments?.reduce((sum, p) => sum + (p?.amount ?? 0), 0) : 0
  const totalExpenses = isAdmin ? expenses?.reduce((sum, e) => sum + (e?.amount ?? 0), 0) : 0
  const profit = totalRevenue - totalExpenses

  // Overdue payments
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

  return (
    <div className="min-h-screen p-4 md:p-6 animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-md shadow-amber-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Здравей, {userData?.name?.split(' ')[0] || 'Потребител'}!
            </h1>
            <p className="text-gray-500 text-sm">
              {new Date().toLocaleDateString('bg-BG', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
          </div>
        </div>
      </div>

      {/* Alert Banner */}
      {overduePayments?.length > 0 && (
        <div className="mb-6 bg-gradient-to-r from-red-500 to-orange-500 rounded-2xl p-4 shadow-lg shadow-red-500/20 animate-slide-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <AlertCircle className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-lg">
                  {overduePayments.length} просрочени плащания
                </p>
                <p className="text-white/80 text-sm">Изискват незабавно внимание</p>
              </div>
            </div>
            <Link
              to="/students"
              className="bg-white text-red-500 px-4 py-2 rounded-xl font-semibold hover:bg-white/90 transition flex items-center gap-1 shadow-sm"
            >
              Виж <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Stats Grid - Bento Style */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 mb-8 overflow-hidden">
        {/* Revenue - Blue */}
        {isAdmin && (
          <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-5 shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30 transition-shadow duration-300">
            <div className="flex items-center justify-between mb-3">
              <span className="text-blue-100 text-sm font-medium uppercase tracking-wider">
                Приходи
              </span>
              <TrendingUp className="w-5 h-5 text-blue-200" />
            </div>
            <p className="text-white text-2xl md:text-3xl font-bold">
              {formatCurrency(totalRevenue)}
            </p>
          </div>
        )}

        {/* Expenses - Orange */}
        {isAdmin && (
          <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-5 shadow-lg shadow-orange-500/20 hover:shadow-orange-500/30 transition-shadow duration-300">
            <div className="flex items-center justify-between mb-3">
              <span className="text-orange-100 text-sm font-medium uppercase tracking-wider">
                Разходи
              </span>
              <TrendingDown className="w-5 h-5 text-orange-200" />
            </div>
            <p className="text-white text-2xl md:text-3xl font-bold">
              {formatCurrency(totalExpenses)}
            </p>
          </div>
        )}

        {/* Profit - Green or Red */}
        {isAdmin && (
          <div
            className={`rounded-2xl p-5 shadow-lg transition-shadow duration-300 ${
              profit >= 0
                ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-emerald-500/20 hover:shadow-emerald-500/30'
                : 'bg-gradient-to-br from-red-500 to-red-600 shadow-red-500/20 hover:shadow-red-500/30'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-white/80 text-sm font-medium uppercase tracking-wider">
                Печалба
              </span>
              <Wallet className="w-5 h-5 text-white/60" />
            </div>
            <p className="text-white text-2xl md:text-3xl font-bold">{formatCurrency(profit)}</p>
          </div>
        )}

        {/* Students - Yellow */}
        <div
          className="bg-gradient-to-br from-amber-400 to-amber-500 rounded-2xl p-5 shadow-lg shadow-amber-500/20 cursor-pointer hover:scale-[1.02] transition-transform duration-300"
          onClick={() => navigate('/students')}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-amber-900/80 text-sm font-medium uppercase tracking-wider">
              Ученици
            </span>
            <Users className="w-5 h-5 text-amber-800" />
          </div>
          <p className="text-amber-900 text-2xl md:text-3xl font-bold">
            {activeStudents?.length || 0}
          </p>
          <p className="text-amber-800 text-xs mt-1 font-medium">активни за месеца</p>
        </div>
      </div>

      {/* Charts - Only admins see financial charts */}
      {isAdmin && (payments?.length > 0 || expenses?.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <RevenueExpensesChart />
          <ExpensesByCategoryChart />
        </div>
      )}

      {/* Quick Actions */}
      {(isAdmin || isTeacher) && (
        <div className="mb-8">
          <h2 className="text-gray-900 font-bold mb-4 flex items-center gap-2 text-lg">
            <span className="w-1.5 h-6 bg-amber-400 rounded-full"></span>
            Бързи действия
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4 overflow-hidden">
            <button
              onClick={() => navigate('/students', { state: { openModal: true } })}
              className="bg-white hover:bg-blue-50 border border-blue-100/50 hover:border-blue-200 rounded-2xl p-4 transition-all duration-300 group shadow-sm hover:shadow-md text-left"
            >
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <UserPlus className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-gray-900 font-bold text-sm">Нов ученик</p>
              <p className="text-gray-400 text-xs mt-0.5">Регистрация</p>
            </button>
            <button
              onClick={() => navigate('/payments', { state: { openModal: true } })}
              className="bg-white hover:bg-emerald-50 border border-emerald-100/50 hover:border-emerald-200 rounded-2xl p-4 transition-all duration-300 group shadow-sm hover:shadow-md text-left"
            >
              <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <CreditCard className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-gray-900 font-bold text-sm">Плащане</p>
              <p className="text-gray-400 text-xs mt-0.5">Вноска/Такса</p>
            </button>
            <button
              onClick={() => navigate('/homework', { state: { openModal: true } })}
              className="bg-white hover:bg-purple-50 border border-purple-100/50 hover:border-purple-200 rounded-2xl p-4 transition-all duration-300 group shadow-sm hover:shadow-md text-left"
            >
              <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <BookOpen className="w-5 h-5 text-purple-600" />
              </div>
              <p className="text-gray-900 font-bold text-sm">Домашно</p>
              <p className="text-gray-400 text-xs mt-0.5">Нова задача</p>
            </button>
            <button
              onClick={() => navigate('/events', { state: { openModal: true } })}
              className="bg-white hover:bg-orange-50 border border-orange-100/50 hover:border-orange-200 rounded-2xl p-4 transition-all duration-300 group shadow-sm hover:shadow-md text-left"
            >
              <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                <Calendar className="w-5 h-5 text-orange-600" />
              </div>
              <p className="text-gray-900 font-bold text-sm">Събитие</p>
              <p className="text-gray-400 text-xs mt-0.5">Урок/Среща</p>
            </button>
          </div>
        </div>
      )}

      {/* Three Column Cards - Smoothed Design */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Today's Events */}
        <div className="bg-white border border-gray-100 rounded-2xl p-0 shadow-sm overflow-hidden flex flex-col h-full">
          <div className="p-5 border-b border-gray-50 flex items-center justify-between bg-gradient-to-r from-blue-50/50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-gray-900 font-bold">Днешни уроци</h3>
            </div>
            <span className="text-xs font-bold bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
              {todayEvents?.length}
            </span>
          </div>

          <div className="p-4 flex-1">
            {todayEvents.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Calendar className="w-6 h-6 text-gray-300" />
                </div>
                <p className="text-gray-500 font-medium">Няма уроци днес</p>
                <p className="text-gray-400 text-xs mt-1">Време за почивка или подготовка!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayEvents?.slice(0, 4).map((event) => {
                  const startTime =
                    event?.startTime instanceof Date
                      ? event?.startTime
                      : event?.startTime?.toDate?.()
                  return (
                    <div
                      key={event?.id}
                      className="group relative bg-gray-50 hover:bg-blue-50/50 rounded-xl p-3 border border-transparent hover:border-blue-100 transition-all duration-200"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-gray-900 font-bold text-sm truncate">{event?.title}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="bg-white text-gray-500 text-xs px-1.5 py-0.5 rounded border border-gray-100">
                              {startTime?.toLocaleTimeString('bg-BG', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {event?.group && (
                              <span className="text-xs text-gray-400">• {event?.group}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Payments */}
        <div className="bg-white border border-gray-100 rounded-2xl p-0 shadow-sm overflow-hidden flex flex-col h-full">
          <div className="p-5 border-b border-gray-50 flex items-center justify-between bg-gradient-to-r from-amber-50/50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-gray-900 font-bold">Предстоящи</h3>
            </div>
            <span className="text-xs font-bold bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
              {upcomingPayments?.length}
            </span>
          </div>

          <div className="p-4 flex-1">
            {upcomingPayments?.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                </div>
                <p className="text-gray-500 font-medium">Всичко е наред!</p>
                <p className="text-gray-400 text-xs mt-1">Няма предстоящи плащания за седмицата.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingPayments?.slice(0, 4).map((student) => (
                  <div
                    key={student?.id}
                    className="bg-amber-50/50 border border-amber-100/50 rounded-xl p-3 cursor-pointer hover:bg-amber-50 hover:border-amber-200 transition-all"
                    onClick={() => handleStudentClick(student)}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-gray-900 font-bold text-sm truncate">{student?.name}</p>
                      <p className="text-amber-600 font-bold text-sm">
                        {formatCurrency(student?.fee ?? 0)}
                      </p>
                    </div>
                    <p className="text-amber-600/80 text-xs flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Падеж: {formatDate(student?.dueDate)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Overdue */}
        <div className="bg-white border border-gray-100 rounded-2xl p-0 shadow-sm overflow-hidden flex flex-col h-full">
          <div className="p-5 border-b border-gray-50 flex items-center justify-between bg-gradient-to-r from-red-50/50 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                <AlertCircle className="w-4 h-4 text-red-600" />
              </div>
              <h3 className="text-gray-900 font-bold">Просрочени</h3>
            </div>
            {overduePayments?.length > 0 && (
              <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-1 rounded-full">
                {overduePayments.length}
              </span>
            )}
          </div>

          <div className="p-4 flex-1">
            {overduePayments?.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="w-8 h-8 text-emerald-400" />
                </div>
                <p className="text-gray-500 font-medium">Няма просрочени!</p>
                <p className="text-gray-400 text-xs mt-1">Финансите са под контрол.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {overduePayments?.slice(0, 4).map((student) => (
                  <div
                    key={student?.id}
                    className="bg-red-50/50 border border-red-100/50 rounded-xl p-3 cursor-pointer hover:bg-red-50 hover:border-red-200 transition-all"
                    onClick={() => handleStudentClick(student)}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <p className="text-gray-900 font-bold text-sm truncate">{student?.name}</p>
                      <p className="text-red-600 font-bold text-sm">
                        {formatCurrency(student?.fee ?? 0)}
                      </p>
                    </div>
                    <p className="text-red-500/80 text-xs flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Падеж: {formatDate(student?.dueDate)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Student Profile Modal */}
      {isProfileModalOpen && viewingStudent && (
        <StudentProfileModal
          student={viewingStudent}
          onClose={handleCloseProfileModal}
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
