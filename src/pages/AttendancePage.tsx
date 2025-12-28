import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Calendar,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Save,
  FileDown,
  X,
  ChevronDown,
} from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useStudents } from '@/hooks/useStudents'
import { useAttendanceByDate, useBulkAddAttendance } from '@/hooks/useAttendance'
import { exportAttendanceToExcel } from '@/utils/excelExport'
import StudentModal from '@/components/StudentModal'
import { Student } from '@/types'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'

type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

interface StudentAttendance {
  studentId: string
  studentName: string
  status: AttendanceStatus | null
  notes: string
}

export default function AttendancePage() {
  // 🔒 IMPORTANT: ALL hooks MUST be at the top, before any conditional returns
  const { userData } = useAuth()
  const { students } = useStudents()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [selectedGroup, setSelectedGroup] = useState<string>('all')
  const { attendance: existingAttendance } = useAttendanceByDate(selectedDate)
  const bulkAddAttendance = useBulkAddAttendance()

  // Student modal state for clickable names
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false)
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null)
  const [showFilters, setShowFilters] = useState(true)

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

  // Get unique groups
  const groups = Array.from(new Set(students?.map((s) => s?.group).filter(Boolean)))

  // Filter students by group and active status
  const filteredStudents = useMemo(() => {
    if (selectedGroup === 'all') {return []}

    return (
      students?.filter((student) => {
        if (student.status !== 'active') {return false}

        if (student.groups && Array.isArray(student.groups)) {
          return student.groups.includes(selectedGroup)
        }

        return student.group === selectedGroup
      }) || []
    )
  }, [students, selectedGroup])

  // Initialize attendance state
  const [attendanceRecords, setAttendanceRecords] = useState<StudentAttendance[]>([])

  // Track previous student IDs to detect actual changes
  const prevStudentIdsRef = useRef<string>('')
  const prevDateRef = useRef<string>('')

  useEffect(() => {
    const currentStudentIds = filteredStudents
      .map((s) => s.id)
      .sort()
      .join(',')
    const currentDate = selectedDate.toISOString().split('T')[0]

    if (currentStudentIds !== prevStudentIdsRef.current || currentDate !== prevDateRef.current) {
      prevStudentIdsRef.current = currentStudentIds
      prevDateRef.current = currentDate

      if (filteredStudents.length > 0) {
        setAttendanceRecords(
          filteredStudents.map((student) => {
            const existing = existingAttendance?.find((a) => a.studentId === student?.id)
            return {
              studentId: student?.id,
              studentName: student?.name,
              status: existing ? existing?.status : null,
              notes: existing ? existing?.notes || '' : '',
            }
          })
        )
      } else {
        setAttendanceRecords([])
      }
    }
  }, [filteredStudents, existingAttendance, selectedDate])

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceRecords((prev) =>
      prev?.map((record) => (record.studentId === studentId ? { ...record, status } : record))
    )
  }

  const handleNotesChange = (studentId: string, notes: string) => {
    setAttendanceRecords((prev) =>
      prev?.map((record) => (record.studentId === studentId ? { ...record, notes } : record))
    )
  }

  const handleMarkAll = (status: AttendanceStatus) => {
    setAttendanceRecords((prev) => prev?.map((record) => ({ ...record, status })))
  }

  const handleSave = async () => {
    const recordsToSave = attendanceRecords
      .filter((record) => record?.status !== null)
      .map((record) => {
        // Build object without undefined values (Firestore doesn't accept undefined)
        const data: {
          studentId: string
          studentName: string
          date: Date
          status: AttendanceStatus
          notes?: string
        } = {
          studentId: record?.studentId,
          studentName: record?.studentName,
          date: selectedDate,
          status: record?.status!,
        }
        // Only add notes if not empty
        if (record?.notes?.trim()) {
          data.notes = record.notes.trim()
        }
        return data
      })

    if (recordsToSave.length === 0) {
      alert('Моля отбележете поне един ученик')
      return
    }

    await bulkAddAttendance?.mutateAsync(recordsToSave)
  }

  const getStatusIcon = (status: AttendanceStatus | null) => {
    switch (status) {
      case 'present':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'absent':
        return <XCircle className="w-5 h-5 text-red-600" />
      case 'late':
        return <Clock className="w-5 h-5 text-orange-600" />
      case 'excused':
        return <AlertCircle className="w-5 h-5 text-blue-600" />
      default:
        return <div className="w-5 h-5 bg-gray-200 rounded-full" />
    }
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

  const handleClearAllFilters = () => {
    setSelectedDate(new Date())
    setSelectedGroup('all')
  }

  // Calculate stats
  const stats = {
    total: attendanceRecords?.length,
    present: attendanceRecords?.filter((r) => r.status === 'present').length,
    absent: attendanceRecords?.filter((r) => r.status === 'absent').length,
    late: attendanceRecords?.filter((r) => r.status === 'late').length,
    excused: attendanceRecords?.filter((r) => r.status === 'excused').length,
    unmarked: attendanceRecords?.filter((r) => r.status === null).length,
  }

  const hasActiveFilters =
    selectedDate.toDateString() !== new Date().toDateString() || selectedGroup !== 'all'

  // 🔒 All conditional returns MUST be after all hooks and functions
  if (userData?.role === 'parent') {
    return <Navigate to="/" replace />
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
          <h1 className="text-3xl font-bold text-gray-900">Присъствия</h1>
          <p className="text-gray-600 mt-1">Отбелязване на присъствия по групи</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => exportAttendanceToExcel(existingAttendance)}
            className="btn btn-ghost"
            disabled={existingAttendance.length === 0}
          >
            <FileDown className="w-5 h-5" />
            Експорт Excel
          </button>
          <button
            onClick={handleSave}
            disabled={bulkAddAttendance?.isPending || stats.unmarked === stats?.total}
            className="btn btn-primary"
          >
            {bulkAddAttendance?.isPending ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Запазване...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                Запази присъствия
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stats - Bento Style */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Total */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-600 to-gray-700 p-4 text-white shadow-lg shadow-gray-500/20">
          <Users className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-gray-200">Всички</p>
          <p className="mt-1 text-2xl font-bold">{stats?.total}</p>
        </div>

        {/* Present */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-4 text-white shadow-lg shadow-green-500/20">
          <CheckCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-green-100">Присъстват</p>
          <p className="mt-1 text-2xl font-bold">{stats?.present}</p>
        </div>

        {/* Absent */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-4 text-white shadow-lg shadow-red-500/20">
          <XCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-red-100">Отсъстват</p>
          <p className="mt-1 text-2xl font-bold">{stats?.absent}</p>
        </div>

        {/* Late */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-4 text-white shadow-lg shadow-orange-500/20">
          <Clock className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-orange-100">Закъснели</p>
          <p className="mt-1 text-2xl font-bold">{stats?.late}</p>
        </div>

        {/* Excused */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-4 text-white shadow-lg shadow-blue-500/20">
          <AlertCircle className="absolute right-2 top-2 h-8 w-8 text-white/20" />
          <p className="text-sm font-medium text-blue-100">Оправдани</p>
          <p className="mt-1 text-2xl font-bold">{stats?.excused}</p>
        </div>

        {/* Unmarked */}
        <div className="relative overflow-hidden rounded-2xl bg-white border border-gray-200 p-4 shadow-sm">
          <div className="absolute right-2 top-2 h-8 w-8 rounded-full bg-gray-100" />
          <p className="text-sm font-medium text-gray-500">Неотбелязани</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats?.unmarked}</p>
        </div>
      </div>

      {/* Collapsible Filters */}
      <div className="card rounded-2xl">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-gray-400" />
            <span className="font-medium text-gray-900">Филтри и настройки</span>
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
          <div className="px-4 pb-4 border-t border-gray-100 pt-4">
            <div className="flex flex-col md:flex-row gap-4">
              {/* Date picker */}
              <div>
                <label className="label">Дата</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="date"
                    className="input pl-10"
                    value={selectedDate?.toISOString().split('T')[0]}
                    onChange={(e) => setSelectedDate(new Date(e?.target.value))}
                  />
                </div>
              </div>

              {/* Group selector */}
              <div className="flex-1">
                <label className="label">Група</label>
                <select
                  className="input"
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e?.target.value)}
                >
                  <option value="all">Изберете група...</option>
                  {groups?.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Mark All buttons */}
              <div>
                <label className="label">Бързо отбелязване</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleMarkAll('present')}
                    className="btn bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg shadow-green-500/20"
                    title="Отбележи всички като присъстващи"
                    disabled={attendanceRecords.length === 0}
                  >
                    <CheckCircle className="w-4 h-4" />
                    Всички
                  </button>
                  <button
                    onClick={() => handleMarkAll('absent')}
                    className="btn bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white shadow-lg shadow-red-500/20"
                    title="Отбележи всички като отсъстващи"
                    disabled={attendanceRecords.length === 0}
                  >
                    <XCircle className="w-4 h-4" />
                    Никой
                  </button>
                </div>
              </div>

              {/* Clear All Filters Button */}
              {hasActiveFilters && (
                <div className="flex items-end">
                  <button
                    onClick={handleClearAllFilters}
                    className="btn btn-ghost text-gray-600"
                    title="Изчисти всички филтри"
                  >
                    <X className="w-4 h-4" />
                    Изчисти
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Attendance List */}
      <div className="card rounded-2xl">
        {filteredStudents.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {selectedGroup === 'all' ? 'Изберете група' : 'Няма ученици в тази група'}
            </h3>
            <p className="text-gray-600">
              {selectedGroup === 'all'
                ? 'За да отбележите присъствия, първо изберете група от филтрите'
                : 'Изберете друга група или добавете ученици'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {attendanceRecords?.map((record) => (
              <div
                key={record?.studentId}
                className={`flex flex-col md:flex-row md:items-center gap-4 p-4 rounded-xl border transition-all ${
                  record.status === 'present'
                    ? 'bg-green-50 border-green-200'
                    : record.status === 'absent'
                      ? 'bg-red-50 border-red-200'
                      : record.status === 'late'
                        ? 'bg-orange-50 border-orange-200'
                        : record.status === 'excused'
                          ? 'bg-blue-50 border-blue-200'
                          : 'bg-gray-50 border-gray-200 hover:border-primary'
                }`}
              >
                {/* Student Name */}
                <div className="flex items-center gap-3 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold ${
                      record.status === 'present'
                        ? 'bg-gradient-to-br from-green-500 to-emerald-600'
                        : record.status === 'absent'
                          ? 'bg-gradient-to-br from-red-500 to-rose-600'
                          : record.status === 'late'
                            ? 'bg-gradient-to-br from-orange-500 to-amber-600'
                            : record.status === 'excused'
                              ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
                              : 'bg-gradient-to-br from-gray-400 to-gray-500'
                    }`}
                  >
                    {record?.studentName.charAt(0)}
                  </div>
                  <div>
                    <button
                      onClick={() => handleStudentClick(record?.studentId)}
                      className="font-medium text-gray-900 hover:text-primary text-left transition-colors"
                      title="Виж ученик"
                    >
                      {record?.studentName}
                    </button>
                    <p className="text-sm text-gray-500">
                      {students?.find((s) => s.id === record?.studentId)?.group}
                    </p>
                  </div>
                  {getStatusIcon(record?.status)}
                </div>

                {/* Status Buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleStatusChange(record?.studentId, 'present')}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                      record.status === 'present'
                        ? 'bg-green-500 text-white shadow-lg shadow-green-500/20'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-600'
                    }`}
                    title="Присъства"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span className="hidden md:inline">Присъства</span>
                  </button>
                  <button
                    onClick={() => handleStatusChange(record?.studentId, 'absent')}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                      record.status === 'absent'
                        ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-red-300 hover:text-red-600'
                    }`}
                    title="Отсъства"
                  >
                    <XCircle className="w-4 h-4" />
                    <span className="hidden md:inline">Отсъства</span>
                  </button>
                  <button
                    onClick={() => handleStatusChange(record?.studentId, 'late')}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                      record.status === 'late'
                        ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-orange-300 hover:text-orange-600'
                    }`}
                    title="Закъснял"
                  >
                    <Clock className="w-4 h-4" />
                    <span className="hidden md:inline">Закъснял</span>
                  </button>
                  <button
                    onClick={() => handleStatusChange(record?.studentId, 'excused')}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
                      record.status === 'excused'
                        ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20'
                        : 'bg-white border border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600'
                    }`}
                    title="Оправдан"
                  >
                    <AlertCircle className="w-4 h-4" />
                    <span className="hidden md:inline">Оправдан</span>
                  </button>
                </div>

                {/* Notes */}
                <div className="flex-1 md:max-w-xs">
                  <input
                    type="text"
                    className="input text-sm rounded-xl"
                    placeholder="Бележки..."
                    value={record?.notes}
                    onChange={(e) => handleNotesChange(record?.studentId, e?.target.value)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Save Button (Mobile) */}
      <div className="block md:hidden">
        <button
          onClick={handleSave}
          disabled={bulkAddAttendance?.isPending || stats.unmarked === stats?.total}
          className="btn btn-primary w-full"
        >
          {bulkAddAttendance?.isPending ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Запазване...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Запази присъствия ({stats?.total - stats?.unmarked} от {stats?.total})
            </>
          )}
        </button>
      </div>

      {/* Student Modal */}
      {isStudentModalOpen && viewingStudent && (
        <StudentModal student={viewingStudent} onClose={handleCloseStudentModal} />
      )}
    </div>
  )
}
