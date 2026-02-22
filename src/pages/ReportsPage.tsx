import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  FileText,
  TrendingUp,
  TrendingDown,
  Calendar,
  BarChart3,
  PieChart,
  Target,
  Percent,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'

export default function ReportsPage() {
  const { userData, loading, isAdmin } = useAuth()
  const { payments } = usePayments()
  const { expenses } = useExpenses()
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()

  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState(currentYear)

  // Show loading screen while fetching user data
  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // 🔒 SECURITY: Only admins can view financial reports and statistics
  // Uses isAdmin which respects "View As" mode
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  // Calculate monthly data
  const monthlyData = []
  const monthNames = [
    'Януари',
    'Февруари',
    'Март',
    'Април',
    'Май',
    'Юни',
    'Юли',
    'Август',
    'Септември',
    'Октомври',
    'Ноември',
    'Декември',
  ]

  for (let month = 0; month < 12; month++) {
    const monthPayments = payments?.filter((p) => {
      const date = p?.date instanceof Date ? p?.date : p?.date.toDate()
      return date?.getFullYear() === selectedYear && date?.getMonth() === month
    })

    const monthExpenses = expenses?.filter((e) => {
      const date = e?.date instanceof Date ? e?.date : e?.date.toDate()
      return date?.getFullYear() === selectedYear && date?.getMonth() === month
    })

    // Use BGN amounts directly (amount field stores BGN values)
    const revenue = monthPayments?.reduce((sum, p) => sum + (p?.amount ?? 0), 0)
    const expense = monthExpenses?.reduce((sum, e) => sum + (e?.amount ?? 0), 0)
    const profit = revenue - expense

    monthlyData?.push({
      month: monthNames[month],
      monthIndex: month,
      revenue,
      expense,
      profit,
      paymentsCount: monthPayments?.length,
      expensesCount: monthExpenses?.length,
    })
  }

  // Calculate yearly totals
  const yearlyRevenue = monthlyData?.reduce((sum, m) => sum + m?.revenue, 0)
  const yearlyExpense = monthlyData?.reduce((sum, m) => sum + m?.expense, 0)
  const yearlyProfit = yearlyRevenue - yearlyExpense
  const profitMargin = yearlyRevenue > 0 ? ((yearlyProfit / yearlyRevenue) * 100).toFixed(1) : '0'

  // Find best month
  const bestMonth = monthlyData?.reduce(
    (max, m) => (m?.profit > max?.profit ? m : max),
    monthlyData[0]
  )

  // Available years
  const years = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1]

  // Current month for highlighting
  const currentMonth = new Date().getMonth()

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Репорти</h1>
          <p className="text-gray-600 mt-1">Финансови отчети и анализи</p>
        </div>
        <div className="flex gap-3">
          <select
            className="input rounded-xl"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e?.target.value))}
          >
            {years?.map((year) => (
              <option key={year} value={year}>
                {year} година
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Yearly Summary - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Revenue */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white shadow-lg shadow-green-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <TrendingUp className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-green-100">Годишни приходи</p>
            <p className="mt-2 text-3xl font-bold">{formatCurrency(yearlyRevenue)}</p>
            <p className="mt-1 text-sm text-green-100">
              от{' '}
              {
                payments?.filter((p) => {
                  const date = p?.date instanceof Date ? p?.date : p?.date.toDate()
                  return date?.getFullYear() === selectedYear
                }).length
              }{' '}
              плащания
            </p>
          </div>
        </div>

        {/* Expenses */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-6 text-white shadow-lg shadow-red-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <TrendingDown className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-red-100">Годишни разходи</p>
            <p className="mt-2 text-3xl font-bold">{formatCurrency(yearlyExpense)}</p>
            <p className="mt-1 text-sm text-red-100">
              от{' '}
              {
                expenses?.filter((e) => {
                  const date = e?.date instanceof Date ? e?.date : e?.date.toDate()
                  return date?.getFullYear() === selectedYear
                }).length
              }{' '}
              записа
            </p>
          </div>
        </div>

        {/* Profit */}
        <div
          className={`relative overflow-hidden rounded-2xl p-6 text-white shadow-lg ${
            yearlyProfit >= 0
              ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20'
              : 'bg-gradient-to-br from-orange-500 to-amber-600 shadow-orange-500/20'
          }`}
        >
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Target className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p
              className={`text-sm font-medium ${yearlyProfit >= 0 ? 'text-blue-100' : 'text-orange-100'}`}
            >
              Годишна печалба
            </p>
            <p className="mt-2 text-3xl font-bold">{formatCurrency(yearlyProfit)}</p>
            <p
              className={`mt-1 text-sm ${yearlyProfit >= 0 ? 'text-blue-100' : 'text-orange-100'}`}
            >
              {yearlyProfit >= 0 ? 'нетна печалба' : 'загуба'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Stats - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Monthly Revenue */}
        <div className="card rounded-2xl border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 rounded-xl">
              <BarChart3 className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Ср. месечен приход</p>
              <p className="text-lg font-bold text-gray-900">
                {formatCurrency(yearlyRevenue / 12)}
              </p>
            </div>
          </div>
        </div>

        {/* Average Monthly Expense */}
        <div className="card rounded-2xl border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-50 rounded-xl">
              <PieChart className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Ср. месечен разход</p>
              <p className="text-lg font-bold text-gray-900">
                {formatCurrency(yearlyExpense / 12)}
              </p>
            </div>
          </div>
        </div>

        {/* Best Month */}
        <div className="card rounded-2xl border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-50 rounded-xl">
              <Calendar className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Най-печеливш месец</p>
              <p className="text-lg font-bold text-purple-600">{bestMonth?.month}</p>
            </div>
          </div>
        </div>

        {/* Profit Margin */}
        <div className="card rounded-2xl border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-xl">
              <Percent className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Profit margin</p>
              <p
                className={`text-lg font-bold ${Number(profitMargin) >= 0 ? 'text-blue-600' : 'text-red-600'}`}
              >
                {profitMargin}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Breakdown Table */}
      <div className="card rounded-2xl overflow-hidden border border-gray-100">
        <div className="flex items-center gap-3 p-6 border-b border-gray-100 bg-gray-50/50">
          <div className="p-2 bg-primary/10 rounded-xl">
            <FileText className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900">
            Месечен отчет за {selectedYear} г.
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left p-4 font-semibold text-gray-600">Месец</th>
                <th className="text-left p-4 font-semibold text-gray-600">Приходи</th>
                <th className="text-left p-4 font-semibold text-gray-600">Бр. плащания</th>
                <th className="text-left p-4 font-semibold text-gray-600">Разходи</th>
                <th className="text-left p-4 font-semibold text-gray-600">Бр. разходи</th>
                <th className="text-left p-4 font-semibold text-gray-600">Печалба</th>
              </tr>
            </thead>
            <tbody>
              {monthlyData?.map((data) => {
                const isCurrentMonth =
                  data?.monthIndex === currentMonth && selectedYear === currentYear

                return (
                  <tr
                    key={data?.monthIndex}
                    className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                      isCurrentMonth ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        <span
                          className={`font-medium ${isCurrentMonth ? 'text-primary' : 'text-gray-900'}`}
                        >
                          {data?.month}
                        </span>
                        {isCurrentMonth && (
                          <span className="px-2 py-0.5 text-xs font-medium bg-primary text-white rounded-full">
                            Сега
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="font-medium text-green-600">
                        {formatCurrency(data?.revenue)}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-gray-600">{data?.paymentsCount}</span>
                    </td>
                    <td className="p-4">
                      <span className="font-medium text-red-600">
                        {formatCurrency(data?.expense)}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-gray-600">{data?.expensesCount}</span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`font-bold ${data?.profit >= 0 ? 'text-blue-600' : 'text-red-600'}`}
                      >
                        {formatCurrency(data?.profit)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-gray-100 font-bold">
                <td className="p-4 text-gray-900">ОБЩО</td>
                <td className="p-4 text-green-600">{formatCurrency(yearlyRevenue)}</td>
                <td className="p-4 text-gray-600">
                  {
                    payments?.filter((p) => {
                      const date = p?.date instanceof Date ? p?.date : p?.date.toDate()
                      return date?.getFullYear() === selectedYear
                    }).length
                  }
                </td>
                <td className="p-4 text-red-600">{formatCurrency(yearlyExpense)}</td>
                <td className="p-4 text-gray-600">
                  {
                    expenses?.filter((e) => {
                      const date = e?.date instanceof Date ? e?.date : e?.date.toDate()
                      return date?.getFullYear() === selectedYear
                    }).length
                  }
                </td>
                <td className={`p-4 ${yearlyProfit >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                  {formatCurrency(yearlyProfit)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Info Note */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 p-6">
        <div className="flex gap-4">
          <div className="p-2 bg-blue-100 rounded-xl h-fit">
            <FileText className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-blue-900 mb-2">Как да използваш репортите</h3>
            <ul className="text-sm text-blue-700 space-y-1.5">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Избери година от dropdown менюто
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Виж месечното разпределение на приходи и разходи
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Проследи тенденциите и планирай бюджета
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Текущият месец е маркиран за лесна ориентация
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
