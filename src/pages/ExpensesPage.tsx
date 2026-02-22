import { useState, useCallback } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Plus,
  Search,
  Edit,
  Trash2,
  TrendingDown,
  DollarSign,
  Calendar,
  FileText,
  FileDown,
  X,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Filter,
  Receipt,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useExpenses, useDeleteExpense, useTotalExpenses } from '@/hooks/useExpenses'
import { formatDate } from '@/utils/formatters'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import { exportExpensesToExcel } from '@/utils/excelExport'
import { usePagination } from '@/hooks/usePagination'
import { Expense } from '@/types'
import ExpenseModal from '@/components/ExpenseModal'
import Pagination from '@/components/Pagination'
import DateRangePicker from '@/components/DateRangePicker'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'

export default function ExpensesPage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData, loading: authLoading, isAdmin } = useAuth()
  const { expenses, loading } = useExpenses()
  const deleteExpense = useDeleteExpense()
  const totalExpenses = useTotalExpenses()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [startDate, setStartDate] = useState<Date | null>(null)
  const [endDate, setEndDate] = useState<Date | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set())
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)

  // Pull-to-refresh for mobile
  const handleRefresh = useCallback(async () => {
    // Firestore uses real-time subscriptions - refresh provides visual feedback
    await new Promise((resolve) => setTimeout(resolve, 800))
  }, [])

  const { containerRef, pullProgress, isRefreshing, pullDistance } = usePullToRefresh({
    onRefresh: handleRefresh,
  })

  // Get unique categories from expenses
  const categories = Array.from(new Set(expenses?.map((exp) => exp?.category)))

  // Filter expenses
  const filteredExpenses = expenses?.filter((expense) => {
    const matchesSearch =
      expense?.description.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      expense?.receiptNumber?.toLowerCase().includes(searchTerm?.toLowerCase())
    const matchesCategory = categoryFilter === 'all' || expense.category === categoryFilter

    // Date range filter
    let matchesDateRange = true
    if (startDate || endDate) {
      const expenseDate = expense?.date instanceof Date ? expense?.date : expense?.date.toDate()
      if (startDate && expenseDate < startDate) {
        matchesDateRange = false
      }
      if (endDate) {
        const endOfDay = new Date(endDate)
        endOfDay?.setHours(23, 59, 59, 999)
        if (expenseDate > endOfDay) {
          matchesDateRange = false
        }
      }
    }

    return matchesSearch && matchesCategory && matchesDateRange
  })

  // Pagination
  const {
    paginatedItems: paginatedExpenses,
    currentPage,
    totalPages,
    goToPage,
    itemsPerPage,
    totalItems,
  } = usePagination(filteredExpenses, 20)

  // Calculate stats - Use BGN amounts (amount field stores BGN values)
  const expensesByCategory = expenses?.reduce(
    (acc, exp) => {
      acc[exp?.category] = (acc[exp?.category] || 0) + (exp?.amount ?? 0)
      return acc
    },
    {} as Record<string, number>
  )

  const largestExpense =
    expenses?.length > 0 ? Math?.max(...expenses?.map((e) => e?.amount ?? 0)) : 0
  const topCategory = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1])[0]

  // This month expenses
  const thisMonthExpenses = expenses?.filter((exp) => {
    const expenseDate = exp?.date instanceof Date ? exp?.date : exp?.date.toDate()
    const now = new Date()
    return (
      expenseDate?.getMonth() === now?.getMonth() &&
      expenseDate?.getFullYear() === now?.getFullYear()
    )
  })
  const monthTotal = thisMonthExpenses?.reduce((sum, exp) => sum + (exp?.amount ?? 0), 0) || 0

  const handleEdit = (expense: Expense) => {
    setEditingExpense(expense)
    setIsModalOpen(true)
    setOpenDropdown(null)
  }

  const handleDelete = async (expenseId: string, description: string) => {
    if (window.confirm(`Сигурни ли сте, че искате да изтриете "${description}"?`)) {
      await deleteExpense?.mutateAsync(expenseId)
    }
    setOpenDropdown(null)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingExpense(null)
  }

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setCategoryFilter('all')
    setStartDate(null)
    setEndDate(null)
  }

  const toggleCardExpand = (expenseId: string) => {
    const newExpanded = new Set(expandedCards)
    if (newExpanded.has(expenseId)) {
      newExpanded.delete(expenseId)
    } else {
      newExpanded.add(expenseId)
    }
    setExpandedCards(newExpanded)
  }

  // Category color mapping (semantic - each category has specific meaning)
  const getCategoryColorClass = (category: string) => {
    const colors: Record<string, string> = {
      Наем: 'bg-purple-100 text-purple-800 border-purple-200',
      Ток: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      Вода: 'bg-blue-100 text-blue-800 border-blue-200',
      Интернет: 'bg-cyan-100 text-cyan-800 border-cyan-200',
      Заплати: 'bg-green-100 text-green-800 border-green-200',
      Материали: 'bg-orange-100 text-orange-800 border-orange-200',
      Реклама: 'bg-pink-100 text-pink-800 border-pink-200',
      Други: 'bg-gray-100 text-gray-800 border-gray-200',
    }
    return colors[category] || 'bg-gray-100 text-gray-800 border-gray-200'
  }

  const hasActiveFilters = searchTerm || categoryFilter !== 'all' || startDate || endDate

  // 🔒 All conditional returns MUST be after all hooks and functions
  if (authLoading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-red-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане...</p>
        </div>
      </div>
    )
  }

  // 🔒 SECURITY: Only admins can view business expenses
  // Uses isAdmin which respects "View As" mode
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  if (loading) {
    return (
      <div className="min-h-screen p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-red-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Зареждане на разходи...</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="min-h-screen p-4 md:p-6 space-y-6 relative">
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Разходи</h1>
          <p className="text-gray-500 mt-1">Управление на бизнес разходи</p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportExpensesToExcel(filteredExpenses)}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-3 py-2.5 rounded-xl font-medium transition flex items-center gap-2"
            disabled={filteredExpenses.length === 0}
          >
            <FileDown className="w-5 h-5" />
            <span className="hidden lg:inline">Експорт</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-gradient-to-r from-red-500 to-rose-600 text-white px-4 py-2.5 rounded-xl font-semibold shadow-lg shadow-red-500/25 transition flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>Добави разход</span>
          </button>
        </div>
      </div>

      {/* Stats Grid - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Expenses - Red gradient */}
        <div className="relative overflow-hidden bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl p-5 shadow-lg shadow-red-500/20 text-white">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <TrendingDown className="w-16 h-16" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-red-100 font-medium">Общо разходи</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <TrendingDown className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold">{formatCurrency(totalExpenses)}</p>
          </div>
        </div>

        {/* This Month - Orange gradient */}
        <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-5 shadow-lg shadow-orange-500/20 text-white">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-orange-100 font-medium">Този месец</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Calendar className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold">{formatCurrency(monthTotal)}</p>
            <p className="text-orange-200 text-sm mt-1">{thisMonthExpenses?.length} разхода</p>
          </div>
        </div>

        {/* Largest Expense - Purple gradient */}
        <div className="relative overflow-hidden bg-gradient-to-br from-purple-500 to-violet-600 rounded-2xl p-5 shadow-lg shadow-purple-500/20 text-white">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="text-purple-100 font-medium">Най-голям</span>
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <DollarSign className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold">{formatCurrency(largestExpense)}</p>
          </div>
        </div>

        {/* Top Category - White card */}
        <div className="relative overflow-hidden bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-gray-500 font-medium">Топ категория</span>
            <div className="p-2 bg-gray-100 rounded-lg">
              <FileText className="w-5 h-5 text-gray-600" />
            </div>
          </div>
          <p className="text-xl font-bold text-gray-900">{topCategory ? topCategory[0] : 'N/A'}</p>
          <p className="text-gray-500 text-sm mt-1">
            {topCategory ? formatCurrency(topCategory[1]) : ''}
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4 justify-between">
          {/* Search */}
          <div className="flex-1 relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Търси по описание или документ..."
              className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-400/50 focus:border-red-400 transition"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Quick Actions & Toggles */}
          <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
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
          <div className="mt-4 pt-4 border-t border-gray-100 space-y-4 animate-slide-down">
            {/* Category buttons */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setCategoryFilter('all')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                  categoryFilter === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Всички ({expenses?.length})
              </button>
              {categories?.map((category) => (
                <button
                  key={category}
                  onClick={() => setCategoryFilter(category)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                    categoryFilter === category
                      ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                      : 'bg-red-50 text-red-600 hover:bg-red-100'
                  }`}
                >
                  {category} ({expenses?.filter((e) => e.category === category).length})
                </button>
              ))}
            </div>

            {/* Date Range */}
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
        )}
      </div>

      {/* Expense Cards Grid */}
      {paginatedExpenses.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
          <TrendingDown className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени разходи</h3>
          <p className="text-gray-500 mb-6">
            {hasActiveFilters
              ? 'Опитайте да промените критериите за търсене'
              : 'Започнете като добавите първия разход'}
          </p>
          {!hasActiveFilters && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-red-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-red-600 transition inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Добави първи разход
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedExpenses.map((expense) => {
              const isExpanded = expandedCards.has(expense.id)
              const isDropdownOpen = openDropdown === expense.id
              const expenseDate =
                expense?.date instanceof Date ? expense?.date : expense?.date.toDate()

              return (
                <div
                  key={expense.id}
                  className="bg-white border border-gray-200 rounded-2xl hover:shadow-md transition-all shadow-sm"
                >
                  {/* Card Header */}
                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      {/* Category Icon */}
                      <div className="w-12 h-12 bg-gradient-to-br from-red-100 to-rose-200 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                        <Receipt className="w-6 h-6 text-red-600" />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold text-gray-900 truncate">
                              {expense.description}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border ${getCategoryColorClass(expense.category)}`}
                              >
                                {expense.category}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-bold text-red-600">
                              {formatCurrency(expense.amount)}
                            </div>
                            <div className="text-xs text-gray-400 flex items-center gap-1 justify-end">
                              <Calendar className="w-3 h-3" />
                              {formatDate(expenseDate)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Dropdown Menu Button */}
                      <div className="relative ml-1">
                        <button
                          onClick={() => setOpenDropdown(isDropdownOpen ? null : expense.id)}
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
                              <button
                                onClick={() => handleEdit(expense)}
                                className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <Edit className="w-4 h-4 text-blue-600" />
                                Редактирай
                              </button>
                              <div className="border-t border-gray-100 my-1" />
                              <button
                                onClick={() => handleDelete(expense.id, expense.description)}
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
                  </div>

                  {/* Details Toggle */}
                  {expense.receiptNumber && (
                    <button
                      onClick={() => toggleCardExpand(expense.id)}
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
                            Покажи детайли
                          </span>
                        </>
                      )}
                    </button>
                  )}

                  {/* Expanded Details */}
                  {isExpanded && expense.receiptNumber && (
                    <div className="bg-gray-50 border-t border-gray-200 p-4">
                      <div className="flex items-center gap-2 text-sm">
                        <FileText className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-500">Документ:</span>
                        <span className="font-medium text-gray-900">{expense.receiptNumber}</span>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={goToPage}
            itemsPerPage={itemsPerPage}
            totalItems={totalItems}
          />

          {/* Results Count */}
          <p className="text-center text-gray-400 text-sm">
            Показани {paginatedExpenses.length} от {totalItems} разхода
          </p>
        </>
      )}

      {/* Expense Modal */}
      {isModalOpen && <ExpenseModal expense={editingExpense} onClose={handleCloseModal} />}
    </div>
  )
}
