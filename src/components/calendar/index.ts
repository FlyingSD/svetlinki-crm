/**
 * Calendar Components - Barrel Export
 */

export { default as DashboardCalendar } from './DashboardCalendar'
export { default as TimePicker, TimeRangePicker } from './TimePicker'
export { default as LessonProfileModal } from './LessonProfileModal'
export { default as EventProfileModal } from './EventProfileModal'

// Re-export types from hook
export type { CalendarEvent, CalendarFilters } from '@/hooks/useCalendarEvents'
export { calendarEventColors } from '@/hooks/useCalendarEvents'
