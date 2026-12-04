/**
 * PendingVerifications Component
 *
 * Displays students who have marked homework rows that need teacher verification.
 * Shows markedRows/totalRows progress and allows opening VerificationModal.
 * Now with daily entries breakdown (Днес +10 | Вчера +5)
 */

import { useState, useMemo, useEffect, useRef } from 'react'
import {
  CheckCircle2,
  RefreshCw,
  Clock,
  Search,
  Filter,
  Flame,
  ChevronRight,
  Calendar,
  X,
} from 'lucide-react'
import { useStudents } from '@/hooks/useStudents'
import { getStudentGroups } from '@/hooks/studentHelpers'
import { useStudentGameProfile } from '@/hooks/useStudentGameProfile'
import { formatDate } from '@/utils/formatters'
import type { Student, StudentGameProfile, HomeworkDailyEntry, ActiveHomework } from '@/types'

// Helper: Get day label (Днес, Вчера, or date)
function getDayLabel(dateStr: string): string {
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]

  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayStr = yesterday.toISOString().split('T')[0]

  if (dateStr === todayStr) {
    return 'Днес'
  }
  if (dateStr === yesterdayStr) {
    return 'Вчера'
  }

  // Format as "21 дек"
  const date = new Date(dateStr)
  const day = date.getDate()
  const months = [
    'яну',
    'фев',
    'мар',
    'апр',
    'май',
    'юни',
    'юли',
    'авг',
    'сеп',
    'окт',
    'ное',
    'дек',
  ]
  return `${day} ${months[date.getMonth()]}`
}

// Helper: Group and summarize daily entries
function summarizeDailyEntries(
  entries: HomeworkDailyEntry[] | undefined
): { date: string; rows: number; label: string }[] {
  if (!entries || entries.length === 0) {
    return []
  }

  // Group by date and sum rows
  const grouped = entries.reduce(
    (acc, entry) => {
      const existing = acc.find((e) => e.date === entry.date)
      if (existing) {
        existing.rows += entry.rows
      } else {
        acc.push({ date: entry.date, rows: entry.rows })
      }
      return acc
    },
    [] as { date: string; rows: number }[]
  )

  // Sort by date descending (newest first) and add labels
  return grouped
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => ({ ...e, label: getDayLabel(e.date) }))
}

// Compact badge showing recent entries (Днес +10 | Вчера +5)
function DailyEntriesBadges({ entries }: { entries: HomeworkDailyEntry[] | undefined }) {
  const summary = summarizeDailyEntries(entries)
  if (summary.length === 0) {
    return null
  }

  // Show max 2 recent entries as badges
  const recent = summary.slice(0, 2)

  return (
    <div className="flex items-center gap-1 flex-wrap mt-1">
      {recent.map((entry, idx) => (
        <span
          key={entry.date}
          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
            idx === 0 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {entry.label} +{entry.rows}
        </span>
      ))}
      {summary.length > 2 && (
        <span className="text-[10px] text-gray-400">+{summary.length - 2} още</span>
      )}
    </div>
  )
}

// Popup showing detailed daily breakdown
function DailyEntriesPopup({
  student,
  homework,
  onClose,
}: {
  student: Student
  homework: ActiveHomework
  onClose: () => void
}) {
  const summary = summarizeDailyEntries(homework.dailyEntries)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-amber-500 to-orange-500 text-white">
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5" />
            <div>
              <h3 className="font-semibold">{student.name}</h3>
              <p className="text-sm text-white/80">История по дни</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-lg transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 max-h-80 overflow-y-auto">
          {summary.length === 0 ? (
            <p className="text-center text-gray-500 py-4">Няма записи</p>
          ) : (
            <div className="space-y-2">
              {summary.map((entry) => (
                <div
                  key={entry.date}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                        entry.label === 'Днес'
                          ? 'bg-green-100 text-green-700'
                          : entry.label === 'Вчера'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      +{entry.rows}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{entry.label}</p>
                      <p className="text-xs text-gray-500">{entry.date}</p>
                    </div>
                  </div>
                  <span className="text-sm text-gray-600">{entry.rows} реда</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer with totals */}
        <div className="p-4 border-t bg-gray-50">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Общо маркирани:</span>
            <span className="font-bold text-lg text-amber-600">
              {homework.markedRows}/{homework.totalRows} реда
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// Data structure for pending verification
export interface PendingStudentVerification {
  student: Student
  gameProfile: StudentGameProfile | null
  activeHomework: NonNullable<Student['activeHomework']>
}

interface PendingVerificationsProps {
  onOpenVerificationModal?: (item: PendingStudentVerification) => void
}

// Sub-component to fetch and display student's game profile data
function StudentGameData({
  studentId,
  onProfileLoad,
}: {
  studentId: string
  onProfileLoad?: (profile: StudentGameProfile | null) => void
}) {
  const { profile } = useStudentGameProfile(studentId)
  const lastProfileRef = useRef<StudentGameProfile | null>(null)

  // Notify parent of profile data (only when profile changes)
  useEffect(() => {
    if (onProfileLoad && profile && profile !== lastProfileRef.current) {
      lastProfileRef.current = profile
      onProfileLoad(profile)
    }
  }, [profile, onProfileLoad])

  // Check if lastHomeworkDate is today
  const isLoggedToday = (() => {
    if (!profile?.lastHomeworkDate) {
      return false
    }
    const lastDate =
      'toDate' in profile.lastHomeworkDate
        ? profile.lastHomeworkDate.toDate()
        : profile.lastHomeworkDate instanceof Date
          ? profile.lastHomeworkDate
          : null
    if (!lastDate) {
      return false
    }
    const today = new Date()
    return (
      lastDate.getDate() === today.getDate() &&
      lastDate.getMonth() === today.getMonth() &&
      lastDate.getFullYear() === today.getFullYear()
    )
  })()

  return (
    <div className="flex items-center gap-2">
      {profile && profile.currentStreak > 0 && (
        <div className="flex items-center gap-1 text-orange-500">
          <Flame className="w-4 h-4 fill-orange-500" />
          <span className="text-sm font-medium">{profile.currentStreak} дни</span>
        </div>
      )}
      {isLoggedToday && (
        <span className="px-1.5 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold rounded uppercase">
          Днес
        </span>
      )}
    </div>
  )
}

export default function PendingVerifications({
  onOpenVerificationModal,
}: PendingVerificationsProps) {
  const { students, loading } = useStudents()
  const [searchTerm, setSearchTerm] = useState('')
  const [groupFilter, setGroupFilter] = useState<string>('')
  const [gameProfiles, setGameProfiles] = useState<Map<string, StudentGameProfile | null>>(
    new Map()
  )
  const [detailPopupStudent, setDetailPopupStudent] = useState<Student | null>(null)

  // Filter to students with activeHomework and markedRows > 0
  const pendingStudents = useMemo(() => {
    return students.filter((student) => {
      const hw = student.activeHomework
      return hw && hw.markedRows > 0
    })
  }, [students])

  // Get unique groups for filter
  const uniqueGroups = useMemo(() => {
    return Array.from(new Set(pendingStudents.flatMap((s) => getStudentGroups(s)).filter(Boolean)))
  }, [pendingStudents])

  // Filter pending items
  const filteredPending = useMemo(() => {
    return pendingStudents.filter((student) => {
      const matchesSearch =
        searchTerm === '' || student.name.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesGroup = groupFilter === '' || getStudentGroups(student).includes(groupFilter)

      return matchesSearch && matchesGroup
    })
  }, [pendingStudents, searchTerm, groupFilter])

  // Handle opening verification modal
  const handleOpenModal = (student: Student) => {
    if (!student.activeHomework) {
      return
    }

    const gameProfile = gameProfiles.get(student.id) || null

    onOpenVerificationModal?.({
      student,
      gameProfile,
      activeHomework: student.activeHomework,
    })
  }

  // Store game profile when loaded
  const handleProfileLoad = (studentId: string, profile: StudentGameProfile | null) => {
    setGameProfiles((prev) => {
      const newMap = new Map(prev)
      newMap.set(studentId, profile)
      return newMap
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-amber-500 animate-spin" />
      </div>
    )
  }

  if (pendingStudents.length === 0) {
    return (
      <div className="bg-white rounded-xl p-12 text-center">
        <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900">Няма чакащи верификации</h3>
        <p className="text-gray-500 mt-2">Всички домашни са проверени. Браво!</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search and Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Търси по име..."
            className="w-full pl-10 pr-4 py-2.5 bg-white rounded-xl border border-gray-200 focus:ring-2 focus:ring-amber-500 focus:border-transparent"
          />
        </div>
        {uniqueGroups.length > 1 && (
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="pl-10 pr-8 py-2.5 bg-white rounded-xl border border-gray-200 focus:ring-2 focus:ring-amber-500 focus:border-transparent appearance-none cursor-pointer"
            >
              <option value="">Всички групи</option>
              {uniqueGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
        <p className="text-amber-800 font-medium">
          {filteredPending.length} {filteredPending.length === 1 ? 'ученик чака' : 'ученика чакат'}{' '}
          проверка
        </p>
      </div>

      {/* Pending List */}
      <div className="grid gap-3">
        {filteredPending.map((student) => {
          const hw = student.activeHomework!
          const progressPercent = Math.round((hw.markedRows / hw.totalRows) * 100)
          const isComplete = hw.markedRows >= hw.totalRows

          return (
            <button
              key={student.id}
              onClick={() => handleOpenModal(student)}
              className="w-full bg-white rounded-xl p-4 shadow-sm border-2 border-transparent hover:border-amber-400 transition-all text-left"
            >
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                  {student.name.charAt(0)}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">{student.name}</span>
                    {student.group && (
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                        {student.group}
                      </span>
                    )}
                    <StudentGameData
                      studentId={student.id}
                      onProfileLoad={(profile) => handleProfileLoad(student.id, profile)}
                    />
                  </div>

                  {/* Homework info */}
                  <p className="text-sm text-gray-500 mt-0.5 truncate">{hw.title}</p>

                  {/* Daily entries badges - clickable for details */}
                  {hw.dailyEntries && hw.dailyEntries.length > 0 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setDetailPopupStudent(student)
                      }}
                      className="hover:opacity-80 transition"
                    >
                      <DailyEntriesBadges entries={hw.dailyEntries} />
                    </button>
                  )}

                  {/* Progress bar */}
                  <div className="mt-2">
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>
                        Маркирани: {hw.markedRows}/{hw.totalRows}
                        {hw.bonusRows && hw.bonusRows > 0 && (
                          <span className="text-purple-600 font-medium">
                            {' '}
                            +{hw.bonusRows} бонус
                          </span>
                        )}
                      </span>
                      <span>{progressPercent}%</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          isComplete
                            ? 'bg-green-500'
                            : 'bg-gradient-to-r from-amber-400 to-orange-500'
                        }`}
                        style={{ width: `${Math.min(progressPercent, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Due date */}
                  {hw.dueDate && (
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Срок: {formatDate(hw.dueDate)}
                    </p>
                  )}
                </div>

                {/* Action indicator */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="flex flex-col items-end gap-1">
                    <div
                      className={`px-3 py-1.5 rounded-lg font-bold text-sm ${
                        isComplete ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {hw.markedRows}/{hw.totalRows}
                    </div>
                    {hw.bonusRows && hw.bonusRows > 0 && (
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">
                        +{hw.bonusRows} бонус
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {filteredPending.length === 0 && pendingStudents.length > 0 && (
        <div className="bg-white rounded-xl p-8 text-center">
          <Search className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Няма резултати за търсенето</p>
        </div>
      )}

      {/* Daily entries detail popup */}
      {detailPopupStudent && detailPopupStudent.activeHomework && (
        <DailyEntriesPopup
          student={detailPopupStudent}
          homework={detailPopupStudent.activeHomework}
          onClose={() => setDetailPopupStudent(null)}
        />
      )}
    </div>
  )
}
