/**
 * useCalendarEvents - Unified Calendar Data Hook
 *
 * Combines all data sources into a single calendar feed:
 * - Groups.schedule → recurring lessons (blue)
 * - Events → special events (violet)
 * - Students.dueDate → payment due dates (red)
 * - Homework.dueDate → homework deadlines (orange)
 */

import { useMemo } from 'react'
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  setHours,
  setMinutes,
  addMonths,
  subMonths,
} from 'date-fns'
import { useGroups } from './useGroups'
import { useEvents } from './useEvents'
import { useStudents } from './useStudents'
import { useHomework } from './useHomework'
import type { Group, Student, Homework } from '@/types'

// Calendar event type
export interface CalendarEvent {
  id: string
  title: string
  start: Date
  end: Date
  type: 'lesson' | 'event' | 'payment' | 'homework'
  color: string
  allDay?: boolean
  resource?: {
    originalData: any
    groupId?: string
    studentId?: string
    homeworkId?: string
    eventId?: string
  }
}

// Event colors matching Tailwind palette
export const calendarEventColors = {
  lesson: '#3B82F6', // blue-500
  event: '#8B5CF6', // violet-500
  payment: '#EF4444', // red-500
  homework: '#F97316', // orange-500
}

// Filter configuration
export interface CalendarFilters {
  showLessons: boolean
  showEvents: boolean
  showPayments: boolean
  showHomework: boolean
}

// Day name mapping (Bulgarian → index)
const dayNameToIndex: Record<string, number> = {
  Неделя: 0,
  Понеделник: 1,
  Вторник: 2,
  Сряда: 3,
  Четвъртък: 4,
  Петък: 5,
  Събота: 6,
}

/**
 * Parse time string "HH:MM" to hours and minutes
 */
function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeStr.split(':').map(Number)
  return { hours: hours || 0, minutes: minutes || 0 }
}

/**
 * Helper to convert Date or Timestamp to Date
 */
function toDate(value: Date | { toDate: () => Date } | undefined): Date | null {
  if (!value) {
    return null
  }
  if (value instanceof Date) {
    return value
  }
  if (typeof value.toDate === 'function') {
    return value.toDate()
  }
  return null
}

/**
 * Generate recurring lesson events from group schedules
 * Respects group.startDate and group.endDate for date range filtering
 */
function generateLessonEvents(
  groups: Group[],
  currentDate: Date,
  monthsToGenerate: number = 1
): CalendarEvent[] {
  const events: CalendarEvent[] = []

  // Generate for current month and adjacent months for smooth navigation
  const rangeStart = startOfMonth(subMonths(currentDate, 1))
  const rangeEnd = endOfMonth(addMonths(currentDate, monthsToGenerate))

  const allDays = eachDayOfInterval({ start: rangeStart, end: rangeEnd })

  groups.forEach((group) => {
    if (!group.schedule || group.status !== 'active') {
      return
    }

    // Parse group's active date range
    const groupStartDate = toDate(group.startDate)
    const groupEndDate = toDate(group.endDate)

    group.schedule.forEach((scheduleItem) => {
      const targetDayIndex = dayNameToIndex[scheduleItem.dayOfWeek]
      if (targetDayIndex === undefined) {
        return
      }

      const { hours: startHours, minutes: startMinutes } = parseTime(scheduleItem.startTime)
      const { hours: endHours, minutes: endMinutes } = parseTime(scheduleItem.endTime)

      // Find all days matching this weekday
      allDays.forEach((day) => {
        if (getDay(day) === targetDayIndex) {
          // Skip if day is before group's start date
          if (groupStartDate && day < groupStartDate) {
            return
          }
          // Skip if day is after group's end date
          if (groupEndDate && day > groupEndDate) {
            return
          }

          const startTime = setMinutes(setHours(day, startHours), startMinutes)
          const endTime = setMinutes(setHours(day, endHours), endMinutes)

          events.push({
            id: `lesson-${group.id}-${day.toISOString()}`,
            title: group.name,
            start: startTime,
            end: endTime,
            type: 'lesson',
            color: calendarEventColors.lesson,
            resource: {
              originalData: group,
              groupId: group.id,
            },
          })
        }
      })
    })
  })

  return events
}

/**
 * Convert CRM events to calendar events
 * Uses the event's custom color if set, otherwise falls back to default
 */
function convertEvents(crmEvents: any[]): CalendarEvent[] {
  return crmEvents.map((event) => {
    const startTime =
      event.startTime instanceof Date ? event.startTime : event.startTime?.toDate?.()
    const endTime = event.endTime instanceof Date ? event.endTime : event.endTime?.toDate?.()

    return {
      id: `event-${event.id}`,
      title: event.title,
      start: startTime || new Date(),
      end: endTime || new Date(),
      type: 'event' as const,
      color: event.color || calendarEventColors.event, // Use custom color if set
      resource: {
        originalData: event,
        eventId: event.id,
      },
    }
  })
}

/**
 * Generate payment due date events from students
 */
function generatePaymentEvents(students: Student[]): CalendarEvent[] {
  return students
    .filter((s) => s.status === 'active' && !s.isDeleted && s.dueDate)
    .map((student) => {
      const dueDate =
        student.dueDate instanceof Date ? student.dueDate : student.dueDate?.toDate?.()
      if (!dueDate) {
        return null
      }

      // Payment events are all-day
      const startOfDay = new Date(dueDate)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(dueDate)
      endOfDay.setHours(23, 59, 59, 999)

      return {
        id: `payment-${student.id}`,
        title: `💰 ${student.name} - ${student.fee}лв`,
        start: startOfDay,
        end: endOfDay,
        type: 'payment' as const,
        color: calendarEventColors.payment,
        allDay: true,
        resource: {
          originalData: student,
          studentId: student.id,
        },
      }
    })
    .filter(Boolean) as CalendarEvent[]
}

/**
 * Generate homework deadline events
 */
function generateHomeworkEvents(homeworkList: Homework[]): CalendarEvent[] {
  return homeworkList
    .filter((hw) => hw.status !== 'completed' && hw.dueDate)
    .map((hw) => {
      const dueDate = hw.dueDate instanceof Date ? hw.dueDate : hw.dueDate?.toDate?.()
      if (!dueDate) {
        return null
      }

      // Homework events are all-day
      const startOfDay = new Date(dueDate)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(dueDate)
      endOfDay.setHours(23, 59, 59, 999)

      return {
        id: `homework-${hw.id}`,
        title: `📚 ${hw.studentName}: ${hw.title}`,
        start: startOfDay,
        end: endOfDay,
        type: 'homework' as const,
        color: calendarEventColors.homework,
        allDay: true,
        resource: {
          originalData: hw,
          homeworkId: hw.id,
          studentId: hw.studentId,
        },
      }
    })
    .filter(Boolean) as CalendarEvent[]
}

/**
 * Main hook for unified calendar events
 */
export function useCalendarEvents(
  filters: CalendarFilters = {
    showLessons: true,
    showEvents: true,
    showPayments: true,
    showHomework: true,
  },
  currentDate: Date = new Date()
) {
  const { groups, loading: loadingGroups } = useGroups()
  const { events, loading: loadingEvents } = useEvents()
  const { students, loading: loadingStudents } = useStudents()
  const { homework, loading: loadingHomework } = useHomework()

  const loading = loadingGroups || loadingEvents || loadingStudents || loadingHomework

  const calendarEvents = useMemo(() => {
    const allEvents: CalendarEvent[] = []

    // Add lessons from groups
    if (filters.showLessons && groups) {
      allEvents.push(...generateLessonEvents(groups, currentDate))
    }

    // Add special events
    if (filters.showEvents && events) {
      allEvents.push(...convertEvents(events))
    }

    // Add payment due dates
    if (filters.showPayments && students) {
      allEvents.push(...generatePaymentEvents(students))
    }

    // Add homework deadlines
    if (filters.showHomework && homework) {
      allEvents.push(...generateHomeworkEvents(homework))
    }

    return allEvents
  }, [groups, events, students, homework, filters, currentDate])

  // Stats for filters
  const stats = useMemo(() => {
    return {
      lessonsCount: groups?.reduce((sum, g) => sum + (g.schedule?.length || 0), 0) || 0,
      eventsCount: events?.length || 0,
      paymentsCount: students?.filter((s) => s.status === 'active' && !s.isDeleted).length || 0,
      homeworkCount: homework?.filter((h) => h.status !== 'completed').length || 0,
    }
  }, [groups, events, students, homework])

  return {
    calendarEvents,
    loading,
    stats,
    // Raw data for modals
    groups,
    events,
    students,
    homework,
  }
}

export default useCalendarEvents
