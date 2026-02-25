/**
 * AuditLogTab Component - Advanced Audit Log with Filtering
 *
 * @description Comprehensive audit log viewer with advanced filtering, search,
 * pagination, and export capabilities. Shows all system activities with real-time updates.
 *
 * @features
 * - Advanced filters (date range, user, action, entity, severity, search)
 * - Real-time updates with animation
 * - Expandable rows for detailed JSON metadata
 * - Color coding by action type
 * - Export filtered results to Excel
 * - Auto-refresh toggle
 * - Pagination with configurable page size
 */

import { useState, useMemo, useEffect } from 'react'
import {
  Calendar,
  User,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
  AlertCircle,
} from 'lucide-react'
import { useActivityLogs, useActivityLogUsers } from '@/hooks/useActivityLogs'
import { useAuth } from '@/hooks/useAuth'
import type { AuditLogFilters, ActivityLog } from '@/types'
import { formatDate } from '@/utils/formatters'
import { createWorkbook, downloadWorkbook, styleHeaderRow } from '@/utils/excelExport'
import toast from 'react-hot-toast'

export default function AuditLogTab() {
  const { userData } = useAuth()
  const [filters, setFilters] = useState<AuditLogFilters>({})
  const [showFilters, setShowFilters] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [pageSize, setPageSize] = useState(50)

  // Fetch data
  const { logs, loading, error, totalCount, refresh } = useActivityLogs(filters, pageSize)
  const { users: availableUsers, loading: usersLoading } = useActivityLogUsers()

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) {
      return
    }

    const interval = setInterval(() => {
      refresh()
    }, 30000)

    return () => clearInterval(interval)
  }, [autoRefresh, refresh])

  // Toggle row expansion
  const toggleRow = (logId: string) => {
    setExpandedRows((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(logId)) {
        newSet.delete(logId)
      } else {
        newSet.add(logId)
      }
      return newSet
    })
  }

  // Clear all filters
  const clearFilters = () => {
    setFilters({})
    toast.success('Филтрите са изчистени')
  }

  // Export to Excel (uses lazy-loaded ExcelJS from shared utils)
  const exportToExcel = async () => {
    try {
      const workbook = await createWorkbook()
      const worksheet = workbook.addWorksheet('Audit Log')

      // Define columns
      worksheet.columns = [
        { header: 'Време', key: 'time', width: 20 },
        { header: 'Потребител', key: 'user', width: 20 },
        { header: 'Действие', key: 'action', width: 15 },
        { header: 'Обект', key: 'entity', width: 15 },
        { header: 'Описание', key: 'description', width: 50 },
        { header: 'Важност', key: 'severity', width: 12 },
      ]

      styleHeaderRow(worksheet)

      // Add data rows
      logs.forEach((log) => {
        worksheet.addRow({
          time: formatDate(log.timestamp),
          user: log.userName,
          action: log.action,
          entity: log.entity,
          description: log.description,
          severity: log.severity || 'info',
        })
      })

      await downloadWorkbook(workbook, `audit-log-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast.success('Audit log експортиран успешно')
    } catch (error) {
      console.error('Error exporting audit log:', error)
      toast.error('Грешка при експортиране')
    }
  }

  // Get action badge color
  const getActionColor = (action: string) => {
    switch (action) {
      case 'create':
        return 'bg-green-100 text-green-800'
      case 'update':
        return 'bg-blue-100 text-blue-800'
      case 'delete':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  // Get severity badge color
  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'error':
        return 'bg-red-100 text-red-800'
      case 'warning':
        return 'bg-yellow-100 text-yellow-800'
      case 'info':
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  // Get action text in Bulgarian
  const getActionText = (action: string) => {
    switch (action) {
      case 'create':
        return 'Създаване'
      case 'update':
        return 'Редакция'
      case 'delete':
        return 'Изтриване'
      default:
        return action
    }
  }

  // Get entity text in Bulgarian
  const getEntityText = (entity: string) => {
    const entities: Record<string, string> = {
      student: 'Ученик',
      payment: 'Плащане',
      expense: 'Разход',
      event: 'Събитие',
      discount: 'Отстъпка',
      parent: 'Родител',
      inventory: 'Инвентар',
      invoice: 'Фактура',
      group: 'Група',
      homework: 'Домашно',
      attendance: 'Присъствие',
    }
    return entities[entity] || entity
  }

  // Active filter count
  const activeFilterCount = useMemo(() => {
    return Object.values(filters).filter((v) => v !== undefined && v !== '').length
  }, [filters])

  if (error) {
    return (
      <div className="card p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <p className="text-red-600 font-medium">Грешка при зареждане на audit log</p>
        <p className="text-sm text-gray-600 mt-2">{error.message}</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg sm:text-xl font-bold">История на промените</h2>
          <span className="badge bg-gray-100 text-gray-800 text-xs">
            {totalCount} {totalCount === 1 ? 'запис' : 'записа'}
          </span>
          {activeFilterCount > 0 && (
            <span className="badge bg-primary-light text-primary text-xs">
              {activeFilterCount} {activeFilterCount === 1 ? 'филтър' : 'филтра'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Auto-refresh toggle - hidden on mobile */}
          <label className="hidden sm:flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded"
            />
            <span>Auto-refresh</span>
          </label>

          {/* Manual refresh */}
          <button onClick={refresh} className="btn btn-ghost p-2" disabled={loading} title="Обнови">
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* Export */}
          <button
            onClick={exportToExcel}
            className="btn btn-ghost p-2 sm:px-3"
            disabled={logs.length === 0}
            title="Експорт"
          >
            <Download className="w-5 h-5" />
            <span className="hidden sm:inline ml-1">Експорт</span>
          </button>

          {/* Toggle filters */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn p-2 sm:px-3 ${showFilters ? 'btn-primary' : 'btn-ghost'}`}
          >
            <Filter className="w-5 h-5" />
            <span className="hidden sm:inline ml-1">Филтри</span>
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="card p-3 sm:p-4 space-y-4 border-l-4 border-primary">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm sm:text-base">Филтри</h3>
            <button onClick={clearFilters} className="btn btn-ghost text-xs sm:text-sm p-1 sm:p-2">
              <X className="w-4 h-4" />
              <span className="hidden sm:inline ml-1">Изчисти всички</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Date From */}
            <div>
              <label className="block text-sm font-medium mb-1">От дата</label>
              <input
                type="date"
                value={
                  filters.dateFrom instanceof Date
                    ? filters.dateFrom.toISOString().split('T')[0]
                    : ''
                }
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    dateFrom: e.target.value ? new Date(e.target.value) : undefined,
                  })
                }
                className="input"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-sm font-medium mb-1">До дата</label>
              <input
                type="date"
                value={
                  filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : ''
                }
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    dateTo: e.target.value ? new Date(e.target.value) : undefined,
                  })
                }
                className="input"
              />
            </div>

            {/* User Filter */}
            <div>
              <label className="block text-sm font-medium mb-1">Потребител</label>
              <select
                value={filters.userId || ''}
                onChange={(e) => setFilters({ ...filters, userId: e.target.value || undefined })}
                className="input"
                disabled={usersLoading}
              >
                <option value="">Всички</option>
                {availableUsers.map((user) => (
                  <option key={user.userId} value={user.userId}>
                    {user.userName}
                  </option>
                ))}
              </select>
            </div>

            {/* Action Filter */}
            <div>
              <label className="block text-sm font-medium mb-1">Действие</label>
              <select
                value={filters.action || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    action: e.target.value ? (e.target.value as any) : undefined,
                  })
                }
                className="input"
              >
                <option value="">Всички</option>
                <option value="create">Създаване</option>
                <option value="update">Редакция</option>
                <option value="delete">Изтриване</option>
              </select>
            </div>

            {/* Entity Filter */}
            <div>
              <label className="block text-sm font-medium mb-1">Обект</label>
              <select
                value={filters.entity || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    entity: e.target.value ? (e.target.value as any) : undefined,
                  })
                }
                className="input"
              >
                <option value="">Всички</option>
                <option value="student">Ученик</option>
                <option value="payment">Плащане</option>
                <option value="expense">Разход</option>
                <option value="parent">Родител</option>
                <option value="event">Събитие</option>
                <option value="discount">Отстъпка</option>
                <option value="inventory">Инвентар</option>
                <option value="invoice">Фактура</option>
              </select>
            </div>

            {/* Severity Filter */}
            <div>
              <label className="block text-sm font-medium mb-1">Важност</label>
              <select
                value={filters.severity || ''}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    severity: e.target.value ? (e.target.value as any) : undefined,
                  })
                }
                className="input"
              >
                <option value="">Всички</option>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="error">Error</option>
              </select>
            </div>

            {/* Search Box */}
            <div className="col-span-2">
              <label className="block text-sm font-medium mb-1">Търсене в описанието</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Търси..."
                  value={filters.searchTerm || ''}
                  onChange={(e) =>
                    setFilters({ ...filters, searchTerm: e.target.value || undefined })
                  }
                  className="input pl-10"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Logs Table/Cards */}
      <div className="card p-0 overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-600">Зареждане на audit log...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center">
            <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">Няма намерени записи</p>
            <p className="text-sm text-gray-500 mt-1">
              {activeFilterCount > 0
                ? 'Опитайте с различни филтри'
                : 'Все още няма активност в системата'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-gray-100">
              {logs.map((log) => {
                const isExpanded = expandedRows.has(log.id)
                return (
                  <div
                    key={log.id}
                    className="p-3 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => toggleRow(log.id)}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`badge text-xs ${getActionColor(log.action)}`}>
                          {getActionText(log.action)}
                        </span>
                        <span className="badge bg-gray-100 text-gray-800 text-xs">
                          {getEntityText(log.entity)}
                        </span>
                        <span className={`badge text-xs ${getSeverityColor(log.severity)}`}>
                          {log.severity || 'info'}
                        </span>
                      </div>
                      {log.metadata &&
                        Object.keys(log.metadata).length > 0 &&
                        (isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
                        ))}
                    </div>
                    <p className="text-sm text-gray-900 line-clamp-2">{log.description}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                      <User className="w-3 h-3" />
                      <span>{log.userName}</span>
                      <span className="mx-1">•</span>
                      <Calendar className="w-3 h-3" />
                      <span>{formatDate(log.timestamp)}</span>
                    </div>

                    {/* Expanded metadata */}
                    {isExpanded && log.metadata && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <h4 className="font-semibold text-xs mb-2">Допълнителни детайли:</h4>
                        <pre className="bg-gray-100 p-2 rounded text-xs overflow-x-auto">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-8"></th>
                    <th>Време</th>
                    <th>Потребител</th>
                    <th>Действие</th>
                    <th>Обект</th>
                    <th className="hidden lg:table-cell">Описание</th>
                    <th>Важност</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => {
                    const isExpanded = expandedRows.has(log.id)
                    return (
                      <>
                        <tr
                          key={log.id}
                          className="hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => toggleRow(log.id)}
                        >
                          <td>
                            {log.metadata && Object.keys(log.metadata).length > 0 ? (
                              isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-gray-500" />
                              )
                            ) : null}
                          </td>
                          <td className="text-sm whitespace-nowrap">{formatDate(log.timestamp)}</td>
                          <td className="font-medium">{log.userName}</td>
                          <td>
                            <span className={`badge ${getActionColor(log.action)}`}>
                              {getActionText(log.action)}
                            </span>
                          </td>
                          <td>
                            <span className="badge bg-gray-100 text-gray-800">
                              {getEntityText(log.entity)}
                            </span>
                          </td>
                          <td className="hidden lg:table-cell max-w-md truncate">
                            {log.description}
                          </td>
                          <td>
                            <span className={`badge ${getSeverityColor(log.severity)}`}>
                              {log.severity || 'info'}
                            </span>
                          </td>
                        </tr>

                        {/* Expanded row with metadata */}
                        {isExpanded && log.metadata && (
                          <tr>
                            <td colSpan={7} className="bg-gray-50 p-4">
                              <div className="text-sm">
                                <p className="lg:hidden mb-2 text-gray-700">{log.description}</p>
                                <h4 className="font-semibold mb-2">Допълнителни детайли:</h4>
                                <pre className="bg-white p-3 rounded border overflow-x-auto text-xs">
                                  {JSON.stringify(log.metadata, null, 2)}
                                </pre>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Page Size Selector */}
      {logs.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-gray-600">
          <div>
            Показани <span className="font-semibold">{logs.length}</span> от{' '}
            <span className="font-semibold">{totalCount}</span> записа
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm">Записи:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="input py-1 px-2 text-sm"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
          </div>
        </div>
      )}
    </div>
  )
}
