/**
 * NextLessonCard - Shows upcoming lesson from group schedule
 *
 * @description Displays next scheduled lesson with:
 * - Day and time
 * - Relative time ("след 2 дни")
 * - Location if available
 *
 * @note Receives schedule from context (no internal hook)
 */

import { useMemo } from 'react'
import { Clock, MapPin, BookOpen } from 'lucide-react'
import { formatDistanceToNow, addDays, setHours, setMinutes } from 'date-fns'
import { bg } from 'date-fns/locale'

// Schedule item type
interface ScheduleItem {
  dayOfWeek: string
  startTime: string
  endTime: string
  location?: string
}

interface NextLessonCardProps {
  schedule: ScheduleItem[] | null
}

// Map Bulgarian day names to day indices (0 = Sunday)
const dayNameToIndex: Record<string, number> = {
  Неделя: 0,
  Понеделник: 1,
  Вторник: 2,
  Сряда: 3,
  Четвъртък: 4,
  Петък: 5,
  Събота: 6,
}

export function NextLessonCard({ schedule }: NextLessonCardProps) {
  // Calculate next lesson date/time
  const nextLesson = useMemo(() => {
    if (!schedule || schedule.length === 0) {
      return null
    }

    const now = new Date()
    const currentDayIndex = now.getDay()
    const currentHour = now.getHours()
    const currentMinute = now.getMinutes()

    let closestLesson: {
      dayOfWeek: string
      startTime: string
      endTime: string
      location?: string
      date: Date
      daysUntil: number
    } | null = null

    // Check each schedule item
    for (const scheduleItem of schedule) {
      const targetDayIndex = dayNameToIndex[scheduleItem.dayOfWeek]
      if (targetDayIndex === undefined) {
        continue
      }

      // Parse start time
      const [hours, minutes] = scheduleItem.startTime.split(':').map(Number)

      // Calculate days until this lesson
      let daysUntil = targetDayIndex - currentDayIndex

      // If it's today, check if the lesson time hasn't passed
      if (daysUntil === 0) {
        const lessonPassed =
          currentHour > hours || (currentHour === hours && currentMinute >= minutes)
        if (lessonPassed) {
          daysUntil = 7 // Next week
        }
      } else if (daysUntil < 0) {
        daysUntil += 7 // Next week
      }

      // Calculate actual date
      const lessonDate = addDays(now, daysUntil)
      const lessonDateTime = setMinutes(setHours(lessonDate, hours), minutes)

      // Check if this is closer than current closest
      if (!closestLesson || daysUntil < closestLesson.daysUntil) {
        closestLesson = {
          dayOfWeek: scheduleItem.dayOfWeek,
          startTime: scheduleItem.startTime,
          endTime: scheduleItem.endTime,
          location: scheduleItem.location,
          date: lessonDateTime,
          daysUntil,
        }
      }
    }

    return closestLesson
  }, [schedule])

  // No schedule data
  if (!schedule || !nextLesson) {
    return (
      <div className="glass-panel p-4 rounded-2xl">
        <div className="flex items-center gap-3 text-white/70">
          <BookOpen className="w-5 h-5" />
          <span className="text-sm">Няма зададен график</span>
        </div>
      </div>
    )
  }

  // Format relative time
  const relativeTime = formatDistanceToNow(nextLesson.date, {
    addSuffix: true,
    locale: bg,
  })

  // Format display
  const isToday = nextLesson.daysUntil === 0
  const isTomorrow = nextLesson.daysUntil === 1

  return (
    <div className="glass-panel p-4 rounded-2xl">
      <div className="flex items-center gap-3">
        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center">
          <BookOpen className="w-6 h-6 text-blue-400" />
        </div>

        {/* Content */}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-white">Следващ урок</h4>
            {isToday && (
              <span className="px-2 py-0.5 bg-green-500/20 border border-green-500/30 rounded-full text-[10px] font-bold text-green-400">
                ДНЕС
              </span>
            )}
            {isTomorrow && (
              <span className="px-2 py-0.5 bg-sv-teal/20 border border-sv-teal/30 rounded-full text-[10px] font-bold text-sv-teal">
                УТРЕ
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-sm text-white/85 mt-0.5">
            <span className="font-medium">{nextLesson.dayOfWeek}</span>
            <span className="text-white/50">•</span>
            <Clock className="w-3 h-3" />
            <span>
              {nextLesson.startTime} - {nextLesson.endTime}
            </span>
          </div>

          {/* Relative time */}
          <div className="text-xs text-white/70 mt-0.5 capitalize">{relativeTime}</div>

          {/* Location */}
          {nextLesson.location && (
            <div className="flex items-center gap-1 text-xs text-white/70 mt-1">
              <MapPin className="w-3 h-3" />
              <span>{nextLesson.location}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
