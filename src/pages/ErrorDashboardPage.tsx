import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import {
  AlertTriangle,
  AlertCircle,
  Info,
  RefreshCw,
  CheckCircle,
  FileText,
  Search,
  ChevronDown,
  X,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { usePayments } from '@/hooks/usePayments'
import { useExpenses } from '@/hooks/useExpenses'
import { checkDataConsistency, DataIssue } from '@/utils/errorMessages'

export default function ErrorDashboardPage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData } = useAuth()
  const { students, loading: studentsLoading } = useStudents()
  const { payments, loading: paymentsLoading } = usePayments()
  const { expenses, loading: expensesLoading } = useExpenses()

  const [issues, setIssues] = useState<DataIssue[]>([])
  const [filter, setFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all')
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    if (!studentsLoading && !paymentsLoading && !expensesLoading) {
      setLoading(true)
      const foundIssues = checkDataConsistency(students, payments, expenses)
      setIssues(foundIssues)
      setLoading(false)
    }
  }, [students, payments, expenses, studentsLoading, paymentsLoading, expensesLoading])

  const handleRefresh = () => {
    setLoading(true)
    setTimeout(() => {
      const foundIssues = checkDataConsistency(students, payments, expenses)
      setIssues(foundIssues)
      setLoading(false)
    }, 500)
  }

  const filteredIssues =
    filter === 'all' ? issues : issues?.filter((issue) => issue.type === filter)

  const errorCount = issues?.filter((i) => i.type === 'error').length
  const warningCount = issues?.filter((i) => i.type === 'warning').length
  const infoCount = issues?.filter((i) => i.type === 'info').length

  const getIcon = (type: 'error' | 'warning' | 'info') => {
    switch (type) {
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-red-600" />
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-amber-600" />
      case 'info':
        return <Info className="w-5 h-5 text-blue-600" />
    }
  }

  const getColorClasses = (type: 'error' | 'warning' | 'info') => {
    switch (type) {
      case 'error':
        return {
          bg: 'bg-red-50',
          border: 'border-red-200',
          text: 'text-red-700',
          title: 'text-red-900',
        }
      case 'warning':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          text: 'text-amber-700',
          title: 'text-amber-900',
        }
      case 'info':
        return {
          bg: 'bg-blue-50',
          border: 'border-blue-200',
          text: 'text-blue-700',
          title: 'text-blue-900',
        }
    }
  }

  const hasActiveFilters = filter !== 'all'

  // 🔒 All conditional returns MUST be after all hooks
  // 🔒 SECURITY: Only teachers and admins can view error dashboard
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  if (loading || studentsLoading || paymentsLoading || expensesLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Проверка за грешки и несъответствия...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Грешки и предупреждения</h1>
          <p className="text-gray-600 mt-1">Проверка за несъответствия и проблеми в данните</p>
        </div>
        <button onClick={handleRefresh} className="btn btn-primary" disabled={loading}>
          <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          Опресни
        </button>
      </div>

      {/* Stats - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Total Issues */}
        <div
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-600 to-gray-700 p-6 text-white shadow-lg shadow-gray-500/20 cursor-pointer hover:shadow-xl transition-all"
          onClick={() => setFilter('all')}
        >
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <FileText className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-gray-200">Общо проблеми</p>
            <p className="mt-2 text-3xl font-bold">{issues?.length}</p>
            <p className="mt-1 text-sm text-gray-200">открити</p>
          </div>
        </div>

        {/* Errors */}
        <div
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-6 text-white shadow-lg shadow-red-500/20 cursor-pointer hover:shadow-xl transition-all"
          onClick={() => setFilter('error')}
        >
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <AlertTriangle className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-red-100">Грешки</p>
            <p className="mt-2 text-3xl font-bold">{errorCount}</p>
            <p className="mt-1 text-sm text-red-100">критични</p>
          </div>
        </div>

        {/* Warnings */}
        <div
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-lg shadow-amber-500/20 cursor-pointer hover:shadow-xl transition-all"
          onClick={() => setFilter('warning')}
        >
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <AlertCircle className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-amber-100">Предупреждения</p>
            <p className="mt-2 text-3xl font-bold">{warningCount}</p>
            <p className="mt-1 text-sm text-amber-100">за внимание</p>
          </div>
        </div>

        {/* Info */}
        <div
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-6 text-white shadow-lg shadow-blue-500/20 cursor-pointer hover:shadow-xl transition-all"
          onClick={() => setFilter('info')}
        >
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Info className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-blue-100">Информация</p>
            <p className="mt-2 text-3xl font-bold">{infoCount}</p>
            <p className="mt-1 text-sm text-blue-100">съобщения</p>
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
            <span className="font-medium text-gray-900">Филтри</span>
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
            {/* Filter buttons */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setFilter('all')}
                className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              >
                Всички ({issues?.length})
              </button>
              <button
                onClick={() => setFilter('error')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  filter === 'error'
                    ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                    : 'bg-red-50 text-red-600 hover:bg-red-100'
                }`}
              >
                Грешки ({errorCount})
              </button>
              <button
                onClick={() => setFilter('warning')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  filter === 'warning'
                    ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20'
                    : 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                }`}
              >
                Предупреждения ({warningCount})
              </button>
              <button
                onClick={() => setFilter('info')}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  filter === 'info'
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20'
                    : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                }`}
              >
                Информация ({infoCount})
              </button>
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button onClick={() => setFilter('all')} className="btn btn-ghost text-gray-600">
                <X className="w-4 h-4" />
                Изчисти филтри
              </button>
            )}
          </div>
        )}
      </div>

      {/* Issues List */}
      {filteredIssues.length === 0 ? (
        <div className="card rounded-2xl text-center py-12">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {filter === 'all'
              ? 'Няма открити проблеми!'
              : `Няма ${filter === 'error' ? 'грешки' : filter === 'warning' ? 'предупреждения' : 'информационни съобщения'}`}
          </h3>
          <p className="text-gray-600">
            {filter === 'all'
              ? 'Всички данни са коректни и няма несъответствия.'
              : 'Пробвайте друг филтър за да видите други проблеми.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredIssues?.map((issue) => {
            const colors = getColorClasses(issue?.type)
            return (
              <div
                key={issue?.id}
                className={`card rounded-2xl ${colors?.bg} border ${colors?.border} hover:shadow-lg transition-all duration-200`}
              >
                <div className="flex gap-3">
                  {/* Icon */}
                  <div className="flex-shrink-0 pt-0.5">{getIcon(issue?.type)}</div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Title */}
                    <h3 className={`font-semibold ${colors?.title} mb-1`}>{issue?.title}</h3>

                    {/* Description */}
                    <p className={`text-sm ${colors?.text} mb-3`}>{issue?.description}</p>

                    {/* Solution */}
                    <div className="flex items-start gap-2 p-3 bg-white/70 rounded-xl border border-white/50">
                      <CheckCircle
                        className={`w-4 h-4 flex-shrink-0 mt-0.5 ${issue.type === 'error' ? 'text-red-600' : issue.type === 'warning' ? 'text-amber-600' : 'text-blue-600'}`}
                      />
                      <div>
                        <p className={`text-sm font-semibold ${colors?.text} mb-1`}>Решение:</p>
                        <p className={`text-sm ${colors?.text}`}>{issue?.solution}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Info Box - Bento Style */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 p-6">
        <div className="flex gap-4">
          <div className="p-2 bg-blue-100 rounded-xl h-fit">
            <Info className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-blue-900 mb-2">Как работи проверката?</h3>
            <p className="text-sm text-blue-700 mb-3">
              Системата автоматично проверява данните за:
            </p>
            <ul className="text-sm text-blue-700 space-y-1.5">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Просрочени плащания на активни ученици
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Плащания без номер на документ (ПОС, банков път, фактура)
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Разходи без фискален документ
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Необичайно големи суми (възможни грешки)
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Несъответствия между BGN и EUR
              </li>
            </ul>
            <p className="text-sm text-blue-700 mt-3">
              Кликнете "Опресни" за да стартирате нова проверка след промени в данните.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
