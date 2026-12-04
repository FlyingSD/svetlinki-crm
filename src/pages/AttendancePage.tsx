/**
 * Attendance Archive Page - Read-Only View
 *
 * This page displays attendance records created by GameCenter.
 * It is a READ-ONLY archive - all attendance recording happens in GameCenter.
 *
 * Features:
 * - Filter by date range, group, student name
 * - Statistics overview
 * - Excel export
 * - Click on student to view profile
 */

import { useState, useMemo, useCallback } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Calendar,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  FileDown,
  Search,
  Filter,
  ChevronDown,
  Info,
  Gamepad2,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import { useAttendance } from '@/hooks/useAttendance'
import { exportAttendanceToExcel } from '@/utils/excelExport'
import StudentModal from '@/components/StudentModal'
import { Student, Attendance } from '@/types'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import { Link } from 'react-router-dom'

type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

const PAGE_SIZE = 10 // Records per page - keep small for quick initial load

export default function AttendancePage() {
  const { userData } = useAuth()
  const { students } = useStudents()

  // Lazy loading state
  const [limit, setLimit] = useState(PAGE_SIZE)
  const { attendance: allAttendance, loading } = useAttendance({ limit })

  // Check if there might be more records
  const hasMore = allAttendance?.length === limit
  const loadMore = () => setLimit((prev) => prev + PAGE_SIZE)

  // Filters
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30) // Last 30 days by default
    return d.toISOString().split('T')[0]
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0])
  const [selectedGroup, setSelectedGroup] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showFilters, setShowFilters] = useState(true)

  // Student modal state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false)
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)

  // Pull-to-refresh — reset pagination to force fresh data load
  const handleRefresh = useCallback(async () => {
    setLimit(PAGE_SIZE)
    await new Promise((resolve) => setTimeout(resolve, 500))
  }, [])

  const { containerRef, pullProgress, isRefreshing, pullDistance } = usePullToRefresh({
    onRefresh: handleRefresh,
  })

  // Get unique groups from students
  const groups = useMemo(() => {
    return Array.from(new Set(students?.map((s) => s?.group).filter(Boolean))).sort()
  }, [students])

  // Filter attendance records
  const filteredAttendance = useMemo(() => {
    if (!allAttendance) {
      return []
    }

    return allAttendance.filter((record) => {
      // Date filter
      const recordDate =
        record.date instanceof Date
          ? record.date
          : record.date?.toDate?.() || new Date(record.date as any)
      const recordDateStr = recordDate.toISOString().split('T')[0]

      if (dateFrom && recordDateStr < dateFrom) {
        return false
      }
      if (dateTo && recordDateStr > dateTo) {
        return false
      }

      // Group filter
      if (selectedGroup !== 'all') {
        const student = students?.find((s) => s.id === record.studentId)
        if (!student) {
          return false
        }

        const studentGroups = getStudentGroups(student)
        if (!studentGroups.includes(selectedGroup)) {
          return false
        }
      }

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        if (!record.studentName?.toLowerCase().includes(query)) {
          return false
        }
      }

      return true
    })
  }, [allAttendance, dateFrom, dateTo, selectedGroup, searchQuery, students])

  // Group by date for display
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, Attendance[]>()

    filteredAttendance.forEach((record) => {
      const recordDate =
        record.date instanceof Date
          ? record.date
          : record.date?.toDate?.() || new Date(record.date as any)
      const dateKey = recordDate.toISOString().split('T')[0]

      if (!groups.has(dateKey)) {
        groups.set(dateKey, [])
      }
      groups.get(dateKey)!.push(record)
    })

    // Sort by date descending
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [filteredAttendance])

  // Stats
  const stats = useMemo(
    () => ({
      total: filteredAttendance.length,
      present: filteredAttendance.filter((r) => r.status === 'present').length,
      absent: filteredAttendance.filter((r) => r.status === 'absent').length,
      late: filteredAttendance.filter((r) => r.status === 'late').length,
      excused: filteredAttendance.filter((r) => r.status === 'excused').length,
    }),
    [filteredAttendance]
  )

  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'present':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-green-100 text-green-700">
            <CheckCircle className="w-3 h-3" />
            Присъства
          </span>
        )
      case 'absent':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-red-100 text-red-700">
            <XCircle className="w-3 h-3" />
            Отсъства
          </span>
        )
      case 'late':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-orange-100 text-orange-700">
            <Clock className="w-3 h-3" />
            Закъснял
          </span>
        )
      case 'excused':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-blue-100 text-blue-700">
            <AlertCircle className="w-3 h-3" />
            Оправдан
          </span>
        )
      default:
        return null
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }
    return date.toLocaleDateString('bg-BG', options)
  }

  const handleStudentClick = (studentId: string) => {
    const student = students?.find((s) => s.id === studentId)
    if (student) {
      setViewingStudent(student)
      setIsStudentModalOpen(true)
    }
  }

  const handleCloseStudentModal = () => {
    setIsStudentModalOpen(false)
    setViewingStudent(null)
  }

  // Redirect parents
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
  }

  return (
    <div ref={containerRef} className="p-6 space-y-6 animate-fade-in relative">
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Архив Присъствия</h1>
          <p className="text-gray-600 mt-1">История на присъствията от GameCenter</p>
        </div>
        <div className="flex gap-3">
          <Link to="/gamecenter" className="btn btn-primary">
            <Gamepad2 className="w-5 h-5" />
            Отиди в GameCenter
          </Link>
          <button
            onClick={() => exportAttendanceToExcel(filteredAttendance)}
            className="btn btn-ghost"
            disabled={filteredAttendance.length === 0}
          >
            <FileDown className="w-5 h-5" />
            Експорт Excel
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm text-blue-800">
            <strong>Тази страница е само за преглед.</strong> Присъствията се записват автоматично
            от GameCenter при завършване на урок.
          </p>
          <Link
            to="/gamecenter"
            className="text-sm text-blue-600 hover:text-blue-800 font-medium mt-1 inline-block"
          >
            → Отвори GameCenter за ново присъствие
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-600 to-gray-700 p-4 text-white shadow-lg">
          <Users className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-gray-200">Общо записи</p>
          <p className="mt-1 text-2xl font-bold">{stats.total}</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-4 text-white shadow-lg">
          <CheckCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-green-100">Присъстват</p>
          <p className="mt-1 text-2xl font-bold">{stats.present}</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-4 text-white shadow-lg">
          <XCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-red-100">Отсъстват</p>
          <p className="mt-1 text-2xl font-bold">{stats.absent}</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-4 text-white shadow-lg">
          <Clock className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-orange-100">Закъснели</p>
          <p className="mt-1 text-2xl font-bold">{stats.late}</p>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-4 text-white shadow-lg">
          <AlertCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-blue-100">Оправдани</p>
          <p className="mt-1 text-2xl font-bold">{stats.excused}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card rounded-2xl">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Filter className="w-5 h-5 text-gray-400" />
            <span className="font-medium text-gray-900">Филтри</span>
            {(selectedGroup !== 'all' || searchQuery) && (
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
          <div className="px-4 pb-4 border-t border-gray-100 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Date From */}
              <div>
                <label className="label">От дата</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="date"
                    className="input pl-10"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
              </div>

              {/* Date To */}
              <div>
                <label className="label">До дата</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="date"
                    className="input pl-10"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
              </div>

              {/* Group */}
              <div>
                <label className="label">Група</label>
                <select
                  className="input"
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                >
                  <option value="all">Всички групи</option>
                  {groups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search */}
              <div>
                <label className="label">Търсене по име</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    className="input pl-10"
                    placeholder="Име на ученик..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Records List */}
      <div className="space-y-6">
        {loading ? (
          <div className="card rounded-2xl p-12 text-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Зареждане...</p>
          </div>
        ) : groupedByDate.length === 0 ? (
          <div className="card rounded-2xl text-center py-12">
            <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма записи</h3>
            <p className="text-gray-600 mb-4">
              {allAttendance?.length === 0
                ? 'Все още няма записани присъствия. Използвайте GameCenter за записване.'
                : 'Няма записи за избраните филтри.'}
            </p>
            <Link to="/gamecenter" className="btn btn-primary inline-flex">
              <Gamepad2 className="w-5 h-5" />
              Отвори GameCenter
            </Link>
          </div>
        ) : (
          <>
            {groupedByDate.map(([dateKey, records]) => (
              <div key={dateKey} className="card rounded-2xl overflow-hidden">
                {/* Date Header */}
                <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-4 py-3 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900 capitalize">
                      {formatDate(dateKey)}
                    </h3>
                    <span className="text-sm text-gray-500">
                      {records.length} {records.length === 1 ? 'запис' : 'записа'}
                    </span>
                  </div>
                </div>

                {/* Records */}
                <div className="divide-y divide-gray-100">
                  {records.map((record) => (
                    <div
                      key={record.id}
                      className="flex flex-col md:flex-row md:items-center gap-3 p-4 hover:bg-gray-50 transition-colors"
                    >
                      {/* Student */}
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-dark flex items-center justify-center text-white font-bold flex-shrink-0">
                          {record.studentName?.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <button
                            onClick={() => handleStudentClick(record.studentId)}
                            className="font-medium text-gray-900 hover:text-primary truncate block text-left transition-colors"
                          >
                            {record.studentName}
                          </button>
                          {record.notes && (
                            <p className="text-xs text-gray-500 truncate">{record.notes}</p>
                          )}
                        </div>
                      </div>

                      {/* Status */}
                      <div className="flex items-center gap-3">
                        {getStatusBadge(record.status as AttendanceStatus)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {/* Load More Button */}
            {hasMore && (
              <div className="text-center py-4">
                <button
                  onClick={loadMore}
                  disabled={loading}
                  className="btn btn-ghost inline-flex items-center gap-2"
                >
                  {loading ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-5 h-5" />
                  )}
                  Зареди още ({limit} заредени)
                </button>
              </div>
            )}

            {/* End of list indicator */}
            {!hasMore && filteredAttendance.length > 0 && (
              <div className="text-center py-4 text-gray-500 text-sm">
                Показани всички {filteredAttendance.length} записа
              </div>
            )}
          </>
        )}
      </div>

      {/* Student Modal */}
      {isStudentModalOpen && viewingStudent && (
        <StudentModal student={viewingStudent} onClose={handleCloseStudentModal} />
      )}
    </div>
  )
}
