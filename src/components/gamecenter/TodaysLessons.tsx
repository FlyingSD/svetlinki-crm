/**
 * TodaysLessons Component - Mobile-First Design
 *
 * Shows today's scheduled lessons (groups and individual students).
 * Optimized for mobile with vertical card layout.
 */

import { useMemo } from 'react'
import {
  Users,
  User,
  Clock,
  MapPin,
  Play,
  CheckCircle2,
  Calendar,
  RefreshCw,
} from 'lucide-react'
import { useGroups } from '@/hooks/useGroups'
import { useStudents } from '@/hooks/useStudents'
import { getTodaysLessons, getBulgarianDayName, isTimePassedToday } from '@/utils/gamification'
import type { TodaysLesson, Student } from '@/types'

interface TodaysLessonsProps {
  onStartLesson: (lesson: TodaysLesson) => void
  compact?: boolean // For embedding in bento cards
}

export default function TodaysLessons({ onStartLesson, compact = false }: TodaysLessonsProps) {
  const { groups, loading: groupsLoading } = useGroups()
  const { students, loading: studentsLoading } = useStudents()

  const loading = groupsLoading || studentsLoading

  // Build map of students by group
  const studentsByGroup = useMemo(() => {
    const map = new Map<string, Student[]>()
    students.forEach((student) => {
      const groupIds = student.groups?.length ? student.groups : (student.group ? [student.group] : [])
      groupIds.forEach((groupId) => {
        if (!map.has(groupId)) {
          map.set(groupId, [])
        }
        map.get(groupId)!.push(student)
      })
    })
    return map
  }, [students])

  // Get today's lessons
  const todaysLessons = useMemo(() => {
    return getTodaysLessons(groups, students, studentsByGroup)
  }, [groups, students, studentsByGroup])

  // Get today's date info
  const today = new Date()
  const dayName = getBulgarianDayName(today.getDay())
  const formattedDate = today.toLocaleDateString('bg-BG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <RefreshCw className="w-6 h-6 text-amber-500 animate-spin" />
      </div>
    )
  }

  // Compact mode for bento card preview
  if (compact) {
    return (
      <div className="space-y-2">
        {todaysLessons.length === 0 ? (
          <div className="text-center py-4 text-gray-400">
            <Calendar className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm">Няма уроци днес</p>
          </div>
        ) : (
          todaysLessons.slice(0, 3).map((lesson) => (
            <CompactLessonCard
              key={`${lesson.type}-${lesson.id}`}
              lesson={lesson}
              onStart={() => onStartLesson(lesson)}
            />
          ))
        )}
        {todaysLessons.length > 3 && (
          <p className="text-xs text-center text-gray-400">+{todaysLessons.length - 3} още</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header with today's info */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-100 rounded-xl">
            <Calendar className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">{dayName}</h2>
            <p className="text-sm text-gray-500">{formattedDate}</p>
          </div>
        </div>
        <div className="px-3 py-1.5 bg-amber-100 text-amber-700 rounded-full text-sm font-bold">
          {todaysLessons.length} урок{todaysLessons.length === 1 ? '' : 'а'}
        </div>
      </div>

      {/* Lessons list */}
      {todaysLessons.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
          <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900">Няма уроци днес</h3>
          <p className="text-gray-500 mt-1 text-sm">
            Няма групи с насрочени занятия за {dayName.toLowerCase()}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {todaysLessons.map((lesson) => (
            <LessonCard
              key={`${lesson.type}-${lesson.id}`}
              lesson={lesson}
              onStart={() => onStartLesson(lesson)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// Full Lesson Card - Mobile Optimized
interface LessonCardProps {
  lesson: TodaysLesson
  onStart: () => void
}

function LessonCard({ lesson, onStart }: LessonCardProps) {
  const isPast = isTimePassedToday(lesson.time)
  const isCompleted = lesson.status === 'completed'
  const isInProgress = lesson.status === 'in_progress'

  return (
    <div
      className={`bg-white rounded-2xl p-4 shadow-sm border-2 transition-all ${
        isCompleted
          ? 'border-green-300 bg-green-50/50'
          : isInProgress
            ? 'border-amber-400 bg-amber-50/50'
            : isPast
              ? 'border-gray-200 bg-gray-50/50'
              : 'border-transparent'
      }`}
    >
      {/* Top Row: Icon + Name + Badge */}
      <div className="flex items-start gap-3 mb-3">
        <div
          className={`p-2.5 rounded-xl flex-shrink-0 ${
            lesson.type === 'group'
              ? 'bg-gradient-to-br from-blue-400 to-blue-600'
              : 'bg-gradient-to-br from-purple-400 to-purple-600'
          }`}
        >
          {lesson.type === 'group' ? (
            <Users className="w-5 h-5 text-white" />
          ) : (
            <User className="w-5 h-5 text-white" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{lesson.name}</h3>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {lesson.type === 'group' && (
              <span className="inline-flex items-center px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                {lesson.studentCount} ученик{lesson.studentCount === 1 ? '' : 'а'}
              </span>
            )}
            {lesson.lessonRange && (
              <span className="inline-flex items-center px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-medium rounded-full">
                Урок {lesson.lessonRange}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Middle Row: Time + Location */}
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 mb-3">
        <div className="flex items-center gap-1.5">
          <Clock className="w-4 h-4" />
          <span>{lesson.time}{lesson.endTime && ` - ${lesson.endTime}`}</span>
        </div>
        {lesson.location && (
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4" />
            <span>{lesson.location}</span>
          </div>
        )}
      </div>

      {/* Bottom Row: Action Button - Full Width on Mobile */}
      {isCompleted ? (
        <div className="flex items-center justify-center gap-2 py-2.5 bg-green-100 text-green-700 rounded-xl font-medium">
          <CheckCircle2 className="w-5 h-5" />
          <span>Завършен</span>
        </div>
      ) : isInProgress ? (
        <button
          onClick={onStart}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-amber-500 text-white rounded-xl font-medium hover:bg-amber-600 active:scale-[0.98] transition"
        >
          <Play className="w-5 h-5" />
          <span>Продължи</span>
        </button>
      ) : (
        <button
          onClick={onStart}
          className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium active:scale-[0.98] transition ${
            isPast
              ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700 shadow-lg shadow-blue-500/20'
          }`}
        >
          <Play className="w-5 h-5" />
          <span>Започни</span>
        </button>
      )}
    </div>
  )
}

// Compact Card for Bento Preview
interface CompactLessonCardProps {
  lesson: TodaysLesson
  onStart: () => void
}

function CompactLessonCard({ lesson, onStart }: CompactLessonCardProps) {
  const isCompleted = lesson.status === 'completed'
  const isInProgress = lesson.status === 'in_progress'

  return (
    <div
      className={`flex items-center gap-3 p-2.5 rounded-xl ${
        isCompleted
          ? 'bg-green-50'
          : isInProgress
            ? 'bg-amber-50'
            : 'bg-gray-50'
      }`}
    >
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
          lesson.type === 'group'
            ? 'bg-blue-500'
            : 'bg-purple-500'
        }`}
      >
        {lesson.type === 'group' ? (
          <Users className="w-4 h-4 text-white" />
        ) : (
          <User className="w-4 h-4 text-white" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{lesson.name}</p>
        <p className="text-xs text-gray-500">{lesson.time}</p>
      </div>
      {isCompleted ? (
        <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
      ) : (
        <button
          onClick={onStart}
          className={`p-2 rounded-lg flex-shrink-0 ${
            isInProgress
              ? 'bg-amber-500 text-white'
              : 'bg-blue-500 text-white'
          }`}
        >
          <Play className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
