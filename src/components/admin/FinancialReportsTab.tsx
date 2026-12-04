import { useState, useMemo, useCallback } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  Download,
  FileText,
  BarChart3,
  RefreshCw,
  List,
  Eye,
  FileSpreadsheet,
  File,
} from 'lucide-react'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { useStockTransactions } from '@/hooks/useInventory'
import { useDiscounts } from '@/hooks/useDiscounts'
import { useClickOutsideOrEscape } from '@/hooks/useClickOutside'
import { useCurrencyFormatter } from '@/hooks/useCurrencyFormatter'
import RevenueExpensesChart from '@/components/RevenueExpensesChart'
import ExpensesByCategoryChart from '@/components/ExpensesByCategoryChart'
// ExcelJS is lazy loaded in exportData function (replaced xlsx for security)
import toast from 'react-hot-toast'
import {
  format,
  subDays,
  subMonths,
  subYears,
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  startOfYear,
  startOfQuarter,
  endOfQuarter,
} from 'date-fns'
import { bg } from 'date-fns/locale'

type PeriodPreset = 'today' | '7days' | 'month' | 'quarter' | 'year' | 'all' | 'custom'
type Currency = 'BGN' | 'EUR'
type ViewMode = 'summary' | 'transactions'
type TransactionType = 'all' | 'payments' | 'expenses' | 'inventory'
type ExportFormat = 'excel' | 'csv' | 'pdf'

// Exchange rate (fixed for Bulgaria)
const BGN_TO_EUR = 1.95583

// Unified transaction interface for display
interface UnifiedTransaction {
  id: string
  date: Date
  type: 'payment' | 'expense' | 'stock_in' | 'stock_out'
  typeLabel: string
  description: string
  studentName?: string
  category?: string
  amount: number
  method?: string
  article?: string
  discountApplied?: string
  discountAmount?: number
  createdBy: string
  notes?: string
}

export default function FinancialReportsTab() {
  const { formatWithConfig: formatCurrency } = useCurrencyFormatter()
  const { payments } = usePayments()
  const { expenses } = useExpenses()
  const { transactions: stockTransactions } = useStockTransactions()
  const { discounts } = useDiscounts()

  // State for filters
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('month')
  const [startDate, setStartDate] = useState<string>(format(startOfMonth(new Date()), 'yyyy-MM-dd'))
  const [endDate, setEndDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'))
  const [currency, setCurrency] = useState<Currency>('BGN')
  const [viewMode, setViewMode] = useState<ViewMode>('summary')
  const [transactionType, setTransactionType] = useState<TransactionType>('all')
  const [exportFormat, setExportFormat] = useState<ExportFormat>('excel')
  const [showExportMenu, setShowExportMenu] = useState(false)

  // Close export menu on click outside or Escape
  const closeExportMenu = useCallback(() => setShowExportMenu(false), [])
  const exportMenuRef = useClickOutsideOrEscape<HTMLDivElement>(closeExportMenu, showExportMenu)

  // Period presets
  const periodPresets = [
    { id: 'today' as const, label: 'Днес' },
    { id: '7days' as const, label: '7 дни' },
    { id: 'month' as const, label: 'Този месец' },
    { id: 'quarter' as const, label: 'Тримесечие' },
    { id: 'year' as const, label: 'Тази година' },
    { id: 'all' as const, label: 'От началото' },
    { id: 'custom' as const, label: 'Персонализиран' },
  ]

  // Transaction type filters
  const transactionTypes = [
    { id: 'all' as const, label: 'Всички' },
    { id: 'payments' as const, label: 'Плащания' },
    { id: 'expenses' as const, label: 'Разходи' },
    { id: 'inventory' as const, label: 'Склад' },
  ]

  // Apply preset dates
  const applyPreset = (preset: PeriodPreset) => {
    setPeriodPreset(preset)
    const now = new Date()

    switch (preset) {
      case 'today':
        setStartDate(format(startOfDay(now), 'yyyy-MM-dd'))
        setEndDate(format(endOfDay(now), 'yyyy-MM-dd'))
        break
      case '7days':
        setStartDate(format(subDays(now, 7), 'yyyy-MM-dd'))
        setEndDate(format(now, 'yyyy-MM-dd'))
        break
      case 'month':
        setStartDate(format(startOfMonth(now), 'yyyy-MM-dd'))
        setEndDate(format(now, 'yyyy-MM-dd'))
        break
      case 'quarter':
        setStartDate(format(startOfQuarter(now), 'yyyy-MM-dd'))
        setEndDate(format(endOfQuarter(now), 'yyyy-MM-dd'))
        break
      case 'year':
        setStartDate(format(startOfYear(now), 'yyyy-MM-dd'))
        setEndDate(format(now, 'yyyy-MM-dd'))
        break
      case 'all':
        setStartDate('2020-01-01') // Or your business start date
        setEndDate(format(now, 'yyyy-MM-dd'))
        break
      case 'custom':
        // Keep current dates
        break
    }
  }

  // Convert amount based on currency
  const convertAmount = (amount: number): number => {
    if (currency === 'EUR') {
      return amount / BGN_TO_EUR
    }
    return amount
  }

  // Format with selected currency
  const formatWithCurrency = (amount: number): string => {
    return formatCurrency(convertAmount(amount), currency)
  }

  // Helper to convert Firestore timestamp to Date
  const toDate = (dateField: any): Date => {
    if (dateField instanceof Date) {
      return dateField
    }
    if (dateField?.toDate) {
      return dateField.toDate()
    }
    return new Date(dateField)
  }

  // Filter data by date range
  const filteredPayments = useMemo(() => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    end.setHours(23, 59, 59, 999)

    return (
      payments?.filter((p) => {
        const date = toDate(p?.date)
        return date >= start && date <= end
      }) || []
    )
  }, [payments, startDate, endDate])

  const filteredExpenses = useMemo(() => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    end.setHours(23, 59, 59, 999)

    return (
      expenses?.filter((e) => {
        const date = toDate(e?.date)
        return date >= start && date <= end
      }) || []
    )
  }, [expenses, startDate, endDate])

  const filteredStockTransactions = useMemo(() => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    end.setHours(23, 59, 59, 999)

    return (
      stockTransactions?.filter((t) => {
        const date = toDate(t?.createdAt)
        return date >= start && date <= end
      }) || []
    )
  }, [stockTransactions, startDate, endDate])

  // Create unified transactions list
  const unifiedTransactions = useMemo(() => {
    const transactions: UnifiedTransaction[] = []

    // Add payments
    if (transactionType === 'all' || transactionType === 'payments') {
      filteredPayments.forEach((p) => {
        // Find discount if applied
        const discount = p.discountId ? discounts?.find((d) => d.id === p.discountId) : null

        transactions.push({
          id: p.id,
          date: toDate(p.date),
          type: 'payment',
          typeLabel: 'Плащане',
          description: p.notes || 'Месечна такса',
          studentName: p.studentName,
          amount: p.amount,
          method: p.method,
          article: p.article || '-',
          discountApplied: discount
            ? `${discount.type === 'Процент' ? discount.value + '%' : discount.value + ' лв'} - ${discount.reason}`
            : undefined,
          discountAmount: p.discountAmount,
          createdBy: p.createdBy,
          notes: p.notes,
        })
      })
    }

    // Add expenses
    if (transactionType === 'all' || transactionType === 'expenses') {
      filteredExpenses.forEach((e) => {
        transactions.push({
          id: e.id,
          date: toDate(e.date),
          type: 'expense',
          typeLabel: 'Разход',
          description: e.description,
          category: e.category,
          amount: -e.amount, // Negative for expenses
          createdBy: e.createdBy,
          notes: e.receiptNumber ? `Документ: ${e.receiptNumber}` : undefined,
        })
      })
    }

    // Add stock transactions
    if (transactionType === 'all' || transactionType === 'inventory') {
      filteredStockTransactions.forEach((t) => {
        transactions.push({
          id: t.id,
          date: toDate(t.createdAt),
          type: t.type === 'IN' ? 'stock_in' : 'stock_out',
          typeLabel: t.type === 'IN' ? 'Склад (вход)' : 'Склад (изход)',
          description: `${t.inventoryItemName} x${t.quantity}`,
          category: t.reason,
          amount: t.type === 'OUT' ? t.totalPrice : -t.totalPrice, // OUT is revenue, IN is expense
          createdBy: t.createdBy,
          notes: t.notes,
        })
      })
    }

    // Sort by date descending
    return transactions.sort((a, b) => b.date.getTime() - a.date.getTime())
  }, [filteredPayments, filteredExpenses, filteredStockTransactions, discounts, transactionType])

  // Calculate totals
  const totalRevenue = filteredPayments.reduce((sum, p) => sum + (p?.amount || 0), 0)
  const totalExpense = filteredExpenses.reduce((sum, e) => sum + (e?.amount || 0), 0)
  const stockRevenue = filteredStockTransactions
    .filter((t) => t.type === 'OUT' && t.reason === 'Продажба на ученик')
    .reduce((sum, t) => sum + (t?.totalPrice || 0), 0)
  const stockExpense = filteredStockTransactions
    .filter((t) => t.type === 'IN')
    .reduce((sum, t) => sum + (t?.totalPrice || 0), 0)

  const grandTotalRevenue = totalRevenue + stockRevenue
  const grandTotalExpense = totalExpense + stockExpense
  const totalProfit = grandTotalRevenue - grandTotalExpense
  const profitMargin =
    grandTotalRevenue > 0 ? ((totalProfit / grandTotalRevenue) * 100).toFixed(1) : '0'

  // Total discounts applied
  const totalDiscounts = filteredPayments.reduce((sum, p) => sum + (p?.discountAmount || 0), 0)

  // Group by day/month for table
  const groupedData = useMemo(() => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

    // If more than 60 days, group by month; otherwise by day
    const groupByMonth = daysDiff > 60

    const groups: Record<
      string,
      {
        revenue: number
        expense: number
        paymentsCount: number
        expensesCount: number
        stockCount: number
      }
    > = {}

    filteredPayments.forEach((p) => {
      const date = toDate(p?.date)
      const key = groupByMonth ? format(date, 'yyyy-MM') : format(date, 'yyyy-MM-dd')

      if (!groups[key]) {
        groups[key] = { revenue: 0, expense: 0, paymentsCount: 0, expensesCount: 0, stockCount: 0 }
      }
      groups[key].revenue += p?.amount || 0
      groups[key].paymentsCount++
    })

    filteredExpenses.forEach((e) => {
      const date = toDate(e?.date)
      const key = groupByMonth ? format(date, 'yyyy-MM') : format(date, 'yyyy-MM-dd')

      if (!groups[key]) {
        groups[key] = { revenue: 0, expense: 0, paymentsCount: 0, expensesCount: 0, stockCount: 0 }
      }
      groups[key].expense += e?.amount || 0
      groups[key].expensesCount++
    })

    filteredStockTransactions.forEach((t) => {
      const date = toDate(t?.createdAt)
      const key = groupByMonth ? format(date, 'yyyy-MM') : format(date, 'yyyy-MM-dd')

      if (!groups[key]) {
        groups[key] = { revenue: 0, expense: 0, paymentsCount: 0, expensesCount: 0, stockCount: 0 }
      }
      if (t.type === 'OUT' && t.reason === 'Продажба на ученик') {
        groups[key].revenue += t?.totalPrice || 0
      } else if (t.type === 'IN') {
        groups[key].expense += t?.totalPrice || 0
      }
      groups[key].stockCount++
    })

    return Object.entries(groups)
      .map(([key, data]) => ({
        date: key,
        label: groupByMonth
          ? format(new Date(key + '-01'), 'MMMM yyyy', { locale: bg })
          : format(new Date(key), 'dd MMM yyyy', { locale: bg }),
        ...data,
        profit: data.revenue - data.expense,
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [filteredPayments, filteredExpenses, filteredStockTransactions, startDate, endDate])

  // Export functions
  const handleExport = async (exportType: ExportFormat) => {
    setShowExportMenu(false)

    try {
      const currencyLabel = currency === 'EUR' ? 'EUR' : 'BGN'
      const dateRange = `${format(new Date(startDate), 'dd.MM.yyyy')}-${format(new Date(endDate), 'dd.MM.yyyy')}`

      if (viewMode === 'summary') {
        // Export summary data
        const data = groupedData.map((row) => ({
          Период: row.label,
          [`Приходи (${currencyLabel})`]: convertAmount(row.revenue).toFixed(2),
          Плащания: row.paymentsCount,
          [`Разходи (${currencyLabel})`]: convertAmount(row.expense).toFixed(2),
          'Разходи бр.': row.expensesCount,
          'Склад бр.': row.stockCount,
          [`Печалба (${currencyLabel})`]: convertAmount(row.profit).toFixed(2),
        }))

        // Add totals row
        data.push({
          Период: 'ОБЩО',
          [`Приходи (${currencyLabel})`]: convertAmount(grandTotalRevenue).toFixed(2),
          Плащания: filteredPayments.length,
          [`Разходи (${currencyLabel})`]: convertAmount(grandTotalExpense).toFixed(2),
          'Разходи бр.': filteredExpenses.length,
          'Склад бр.': filteredStockTransactions.length,
          [`Печалба (${currencyLabel})`]: convertAmount(totalProfit).toFixed(2),
        })

        await exportData(data, `Финансов_отчет_${dateRange}_${currencyLabel}`, exportType)
      } else {
        // Export transactions data
        const data = unifiedTransactions.map((tx) => ({
          Дата: format(tx.date, 'dd.MM.yyyy HH:mm'),
          Тип: tx.typeLabel,
          Ученик: tx.studentName || '-',
          Описание: tx.description,
          Категория: tx.category || '-',
          Артикул: tx.article || '-',
          [`Сума (${currencyLabel})`]: convertAmount(tx.amount).toFixed(2),
          Метод: tx.method || '-',
          Отстъпка: tx.discountApplied || '-',
          [`Отстъпка сума (${currencyLabel})`]: tx.discountAmount
            ? convertAmount(tx.discountAmount).toFixed(2)
            : '-',
          Бележки: tx.notes || '-',
        }))

        await exportData(data, `Транзакции_${dateRange}_${currencyLabel}`, exportType)
      }

      toast.success(`Експортирано като ${exportType.toUpperCase()}!`)
    } catch (error) {
      console.error('Export error:', error)
      toast.error('Грешка при експортиране')
    }
  }

  const exportData = async (data: any[], fileName: string, exportType: ExportFormat) => {
    if (exportType === 'excel') {
      const ExcelJS = await import('exceljs')
      const workbook = new ExcelJS.Workbook()
      workbook.creator = 'Светлинки CRM'
      workbook.created = new Date()
      const worksheet = workbook.addWorksheet('Отчет')

      // Add headers and data
      if (data.length > 0) {
        const headers = Object.keys(data[0])
        worksheet.columns = headers.map((h) => ({ header: h, key: h, width: 15 }))
        data.forEach((row) => worksheet.addRow(row))

        // Style header row
        worksheet.getRow(1).font = { bold: true }
        worksheet.getRow(1).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE0E0E0' },
        }
      }

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${fileName}.xlsx`
      link.click()
      URL.revokeObjectURL(url)
    } else if (exportType === 'csv') {
      // Generate CSV manually (no xlsx dependency needed)
      if (data.length === 0) {
        return
      }
      const headers = Object.keys(data[0])
      const csvRows = [
        headers.join(','),
        ...data.map((row) =>
          headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
        ),
      ]
      const csv = csvRows.join('\n')
      const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.href = url
      link.download = `${fileName}.csv`
      link.click()
      URL.revokeObjectURL(url)
    } else if (exportType === 'pdf') {
      // For PDF, we'll create a simple print-friendly view
      const printWindow = window.open('', '_blank')
      if (printWindow) {
        const formattedStartDate = format(new Date(startDate), 'dd.MM.yyyy')
        const formattedEndDate = format(new Date(endDate), 'dd.MM.yyyy')
        const html = `
          <!DOCTYPE html>
          <html>
          <head>
            <title>${fileName}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              table { border-collapse: collapse; width: 100%; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
              th { background-color: #4f46e5; color: white; }
              tr:nth-child(even) { background-color: #f9f9f9; }
              h1 { color: #333; font-size: 18px; }
              .summary { margin: 10px 0; padding: 10px; background: #f0f0f0; border-radius: 5px; }
              @media print { body { padding: 0; } }
            </style>
          </head>
          <body>
            <h1>Финансов отчет</h1>
            <div class="summary">
              <strong>Период:</strong> ${formattedStartDate} - ${formattedEndDate} |
              <strong>Валута:</strong> ${currency}
            </div>
            <table>
              <thead>
                <tr>${Object.keys(data[0] || {})
                  .map((k) => `<th>${k}</th>`)
                  .join('')}</tr>
              </thead>
              <tbody>
                ${data
                  .map(
                    (row) =>
                      `<tr>${Object.values(row)
                        .map((v) => `<td>${v}</td>`)
                        .join('')}</tr>`
                  )
                  .join('')}
              </tbody>
            </table>
            <script>window.print(); window.close();</script>
          </body>
          </html>
        `
        printWindow.document.write(html)
        printWindow.document.close()
      }
    }
  }

  // Get type badge color
  const getTypeBadgeColor = (type: UnifiedTransaction['type']) => {
    switch (type) {
      case 'payment':
        return 'bg-green-100 text-green-800'
      case 'expense':
        return 'bg-red-100 text-red-800'
      case 'stock_in':
        return 'bg-orange-100 text-orange-800'
      case 'stock_out':
        return 'bg-blue-100 text-blue-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Filters Section */}
      <div className="card p-3 sm:p-6">
        <div className="flex flex-col gap-3 sm:gap-4">
          {/* Row 1: Period Presets + View Mode */}
          <div className="flex flex-col lg:flex-row lg:items-end gap-3 sm:gap-4">
            {/* Period Presets */}
            <div className="flex-1">
              <label className="label text-xs sm:text-sm">Период</label>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {periodPresets.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                      periodPreset === preset.id
                        ? 'bg-primary text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* View Mode Toggle */}
            <div>
              <label className="label text-xs sm:text-sm">Изглед</label>
              <div className="flex rounded-lg overflow-hidden border border-gray-300">
                <button
                  onClick={() => setViewMode('summary')}
                  className={`px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors flex items-center gap-1 sm:gap-2 ${
                    viewMode === 'summary'
                      ? 'bg-primary text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span className="hidden sm:inline">Обобщение</span>
                </button>
                <button
                  onClick={() => setViewMode('transactions')}
                  className={`px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors flex items-center gap-1 sm:gap-2 ${
                    viewMode === 'transactions'
                      ? 'bg-primary text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <List className="w-4 h-4" />
                  <span className="hidden sm:inline">Транзакции</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Date Range + Currency + Transaction Type + Export */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap lg:items-end gap-3 sm:gap-4">
            {/* Custom Date Range */}
            <div className="flex gap-2 sm:gap-3">
              <div className="flex-1 sm:flex-none">
                <label className="label text-xs sm:text-sm">От</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setPeriodPreset('custom')
                  }}
                  className="input text-sm"
                />
              </div>
              <div className="flex-1 sm:flex-none">
                <label className="label text-xs sm:text-sm">До</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value)
                    setPeriodPreset('custom')
                  }}
                  className="input text-sm"
                />
              </div>
            </div>

            {/* Currency Selector */}
            <div>
              <label className="label text-xs sm:text-sm">Валута</label>
              <div className="flex rounded-lg overflow-hidden border border-gray-300">
                <button
                  onClick={() => setCurrency('BGN')}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors ${
                    currency === 'BGN'
                      ? 'bg-primary text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  лв
                </button>
                <button
                  onClick={() => setCurrency('EUR')}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors ${
                    currency === 'EUR'
                      ? 'bg-primary text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  €
                </button>
              </div>
            </div>

            {/* Transaction Type Filter (only in transactions view) */}
            {viewMode === 'transactions' && (
              <div className="flex-1 sm:flex-none">
                <label className="label text-xs sm:text-sm">Тип</label>
                <select
                  value={transactionType}
                  onChange={(e) => setTransactionType(e.target.value as TransactionType)}
                  className="input text-sm"
                >
                  {transactionTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Export Dropdown */}
            <div className="relative sm:ml-auto" ref={exportMenuRef}>
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="btn btn-primary h-[38px] sm:h-[42px] flex items-center gap-2 text-sm"
              >
                <Download className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="hidden sm:inline">Експорт</span>
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg shadow-lg bg-white border border-gray-200 z-10">
                  <button
                    onClick={() => handleExport('excel')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-left hover:bg-gray-50 rounded-t-lg"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-green-600" />
                    Excel (.xlsx)
                  </button>
                  <button
                    onClick={() => handleExport('csv')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-left hover:bg-gray-50"
                  >
                    <FileText className="w-4 h-4 text-blue-600" />
                    CSV (.csv)
                  </button>
                  <button
                    onClick={() => handleExport('pdf')}
                    className="flex items-center gap-2 w-full px-4 py-2 text-left hover:bg-gray-50 rounded-b-lg"
                  >
                    <File className="w-4 h-4 text-red-600" />
                    PDF (Print)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Period Summary */}
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-200">
          <div className="flex flex-wrap items-center gap-1 text-xs sm:text-sm text-gray-600">
            <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
            <span>
              {format(new Date(startDate), 'dd.MM.yyyy')} -{' '}
              {format(new Date(endDate), 'dd.MM.yyyy')}
            </span>
            <span className="mx-1">•</span>
            <span className="text-green-600">{filteredPayments.length} пл.</span>
            <span className="mx-1">•</span>
            <span className="text-red-600">{filteredExpenses.length} разх.</span>
            <span className="mx-1">•</span>
            <span className="text-blue-600">{filteredStockTransactions.length} скл.</span>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4">
        <div className="card p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-green-50 rounded-lg sm:rounded-xl flex-shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-6 sm:h-6 text-green-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600">Приходи</p>
              <p className="text-lg sm:text-2xl font-bold text-green-600 truncate">
                {formatWithCurrency(grandTotalRevenue)}
              </p>
              <p className="text-[10px] sm:text-xs text-gray-500 hidden sm:block">
                Такси: {formatWithCurrency(totalRevenue)}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-red-50 rounded-lg sm:rounded-xl flex-shrink-0">
              <TrendingDown className="w-4 h-4 sm:w-6 sm:h-6 text-red-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600">Разходи</p>
              <p className="text-lg sm:text-2xl font-bold text-red-600 truncate">
                {formatWithCurrency(grandTotalExpense)}
              </p>
              <p className="text-[10px] sm:text-xs text-gray-500 hidden sm:block">
                Оперативни: {formatWithCurrency(totalExpense)}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <div
              className={`p-2 sm:p-3 rounded-lg sm:rounded-xl flex-shrink-0 ${totalProfit >= 0 ? 'bg-primary-light' : 'bg-red-50'}`}
            >
              <TrendingUp
                className={`w-4 h-4 sm:w-6 sm:h-6 ${totalProfit >= 0 ? 'text-primary' : 'text-red-600'}`}
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600">Печалба</p>
              <p
                className={`text-lg sm:text-2xl font-bold truncate ${totalProfit >= 0 ? 'text-primary' : 'text-red-600'}`}
              >
                {formatWithCurrency(totalProfit)}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-blue-50 rounded-lg sm:rounded-xl flex-shrink-0">
              <BarChart3 className="w-4 h-4 sm:w-6 sm:h-6 text-blue-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600">Марж</p>
              <p className="text-lg sm:text-2xl font-bold text-blue-600">{profitMargin}%</p>
            </div>
          </div>
        </div>

        <div className="card p-3 sm:p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="p-2 sm:p-3 bg-yellow-50 rounded-lg sm:rounded-xl flex-shrink-0">
              <RefreshCw className="w-4 h-4 sm:w-6 sm:h-6 text-yellow-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm text-gray-600">Отстъпки</p>
              <p className="text-lg sm:text-2xl font-bold text-yellow-600 truncate">
                {formatWithCurrency(totalDiscounts)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content based on view mode */}
      {viewMode === 'summary' ? (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RevenueExpensesChart />
            <ExpensesByCategoryChart />
          </div>

          {/* Summary Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary-light rounded-lg">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Обобщен отчет</h3>
              </div>
              <span className="text-sm text-gray-500">
                {groupedData.length} {groupedData.length > 60 ? 'месеца' : 'периода'} с данни
              </span>
            </div>

            <div className="overflow-x-auto max-h-[500px]">
              <table className="table">
                <thead className="sticky top-0 bg-white">
                  <tr>
                    <th>Период</th>
                    <th className="text-right">Приходи</th>
                    <th className="text-center">Бр.</th>
                    <th className="text-right">Разходи</th>
                    <th className="text-center">Бр.</th>
                    <th className="text-right">Печалба</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedData.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-gray-500">
                        Няма данни за избрания период
                      </td>
                    </tr>
                  ) : (
                    groupedData.map((row) => (
                      <tr key={row.date} className="hover:bg-gray-50">
                        <td>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            <span className="font-medium">{row.label}</span>
                          </div>
                        </td>
                        <td className="text-right">
                          <span className="font-medium text-green-600">
                            {formatWithCurrency(row.revenue)}
                          </span>
                        </td>
                        <td className="text-center text-gray-600">
                          {row.paymentsCount + row.stockCount}
                        </td>
                        <td className="text-right">
                          <span className="font-medium text-red-600">
                            {formatWithCurrency(row.expense)}
                          </span>
                        </td>
                        <td className="text-center text-gray-600">{row.expensesCount}</td>
                        <td className="text-right">
                          <span
                            className={`font-bold ${row.profit >= 0 ? 'text-primary' : 'text-red-600'}`}
                          >
                            {formatWithCurrency(row.profit)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {groupedData.length > 0 && (
                  <tfoot className="sticky bottom-0 bg-gray-50">
                    <tr className="font-bold">
                      <td>ОБЩО</td>
                      <td className="text-right text-green-600">
                        {formatWithCurrency(grandTotalRevenue)}
                      </td>
                      <td className="text-center">
                        {filteredPayments.length +
                          filteredStockTransactions.filter((t) => t.type === 'OUT').length}
                      </td>
                      <td className="text-right text-red-600">
                        {formatWithCurrency(grandTotalExpense)}
                      </td>
                      <td className="text-center">{filteredExpenses.length}</td>
                      <td
                        className={`text-right ${totalProfit >= 0 ? 'text-primary' : 'text-red-600'}`}
                      >
                        {formatWithCurrency(totalProfit)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Transactions View */
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-light rounded-lg">
                <List className="w-5 h-5 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Детайлни транзакции</h3>
            </div>
            <span className="text-sm text-gray-500">{unifiedTransactions.length} транзакции</span>
          </div>

          <div className="overflow-x-auto max-h-[600px]">
            <table className="table text-sm">
              <thead className="sticky top-0 bg-white">
                <tr>
                  <th>Дата</th>
                  <th>Тип</th>
                  <th>Ученик / Описание</th>
                  <th>Категория / Артикул</th>
                  <th className="text-right">Сума</th>
                  <th>Метод</th>
                  <th>Отстъпка</th>
                  <th>Бележки</th>
                </tr>
              </thead>
              <tbody>
                {unifiedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-gray-500">
                      Няма транзакции за избрания период и тип
                    </td>
                  </tr>
                ) : (
                  unifiedTransactions.map((tx) => (
                    <tr key={`${tx.type}-${tx.id}`} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap">{format(tx.date, 'dd.MM.yy HH:mm')}</td>
                      <td>
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeBadgeColor(tx.type)}`}
                        >
                          {tx.typeLabel}
                        </span>
                      </td>
                      <td>
                        {tx.studentName && (
                          <div className="font-medium text-gray-900">{tx.studentName}</div>
                        )}
                        <div
                          className="text-gray-600 truncate max-w-[200px]"
                          title={tx.description}
                        >
                          {tx.description}
                        </div>
                      </td>
                      <td>
                        {tx.category && <span className="text-gray-600">{tx.category}</span>}
                        {tx.article && tx.article !== '-' && (
                          <span className="text-xs bg-gray-100 px-2 py-1 rounded ml-1">
                            {tx.article}
                          </span>
                        )}
                      </td>
                      <td className="text-right">
                        <span
                          className={`font-bold ${tx.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {tx.amount >= 0 ? '+' : ''}
                          {formatWithCurrency(tx.amount)}
                        </span>
                      </td>
                      <td>
                        {tx.method && (
                          <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded">
                            {tx.method}
                          </span>
                        )}
                      </td>
                      <td>
                        {tx.discountApplied ? (
                          <div>
                            <span className="text-xs bg-yellow-50 text-yellow-700 px-2 py-1 rounded">
                              {tx.discountApplied}
                            </span>
                            {tx.discountAmount && (
                              <div className="text-xs text-yellow-600 mt-1">
                                -{formatWithCurrency(tx.discountAmount)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td>
                        {tx.notes ? (
                          <span
                            className="text-gray-600 truncate max-w-[150px] block"
                            title={tx.notes}
                          >
                            {tx.notes}
                          </span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Transactions Summary Footer */}
          {unifiedTransactions.length > 0 && (
            <div className="p-4 bg-gray-50 border-t border-gray-200">
              <div className="flex flex-wrap gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Приходи: </span>
                  <span className="font-bold text-green-600">
                    {formatWithCurrency(
                      unifiedTransactions
                        .filter((t) => t.amount > 0)
                        .reduce((sum, t) => sum + t.amount, 0)
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-gray-600">Разходи: </span>
                  <span className="font-bold text-red-600">
                    {formatWithCurrency(
                      Math.abs(
                        unifiedTransactions
                          .filter((t) => t.amount < 0)
                          .reduce((sum, t) => sum + t.amount, 0)
                      )
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-gray-600">Баланс: </span>
                  <span
                    className={`font-bold ${unifiedTransactions.reduce((sum, t) => sum + t.amount, 0) >= 0 ? 'text-primary' : 'text-red-600'}`}
                  >
                    {formatWithCurrency(unifiedTransactions.reduce((sum, t) => sum + t.amount, 0))}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
        <div className="card p-3 sm:p-4">
          <p className="text-xs sm:text-sm text-gray-600 mb-1">Ср. дневен приход</p>
          <p className="text-base sm:text-xl font-bold text-gray-900 truncate">
            {formatWithCurrency(grandTotalRevenue / Math.max(groupedData.length, 1))}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="text-xs sm:text-sm text-gray-600 mb-1">Ср. дневен разход</p>
          <p className="text-base sm:text-xl font-bold text-gray-900 truncate">
            {formatWithCurrency(grandTotalExpense / Math.max(groupedData.length, 1))}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="text-xs sm:text-sm text-gray-600 mb-1">Ср. плащане</p>
          <p className="text-base sm:text-xl font-bold text-gray-900 truncate">
            {formatWithCurrency(totalRevenue / Math.max(filteredPayments.length, 1))}
          </p>
        </div>
        <div className="card p-3 sm:p-4">
          <p className="text-xs sm:text-sm text-gray-600 mb-1">Транзакции</p>
          <p className="text-base sm:text-xl font-bold text-gray-900">
            {filteredPayments.length + filteredExpenses.length + filteredStockTransactions.length}
          </p>
        </div>
      </div>
    </div>
  )
}
