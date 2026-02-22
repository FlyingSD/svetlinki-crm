/**
 * DashboardCalendar - Main Calendar Widget for Dashboard
 *
 * Features:
 * - Month/Week/Day/Agenda views
 * - Shows lessons, events, payment due dates, homework
 * - Click on date to add new item
 * - Click on event to view/edit details
 * - Mobile-friendly with swipe navigation
 * - Drag & drop to reschedule (desktop)
 */

import { useState, useCallback, useMemo } from 'react'
import { Calendar, dateFnsLocalizer, Views, SlotInfo } from 'react-big-calendar'
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop'
import { format, parse, startOfWeek, getDay } from 'date-fns'
import { bg } from 'date-fns/locale'
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CreditCard,
  BookOpen,
  Check,
  Users,
} from 'lucide-react'
import {
  useCalendarEvents,
  CalendarEvent,
  CalendarFilters,
  calendarEventColors,
} from '@/hooks/useCalendarEvents'
import { useSwipe } from '@/hooks/useSwipe'

// Import drag-and-drop addon styles
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css'

// Create DnD Calendar with proper typing
const DnDCalendar = withDragAndDrop<CalendarEvent>(Calendar as any)

// Setup date-fns localizer for Bulgarian
const locales = { bg }

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { locale: bg, weekStartsOn: 1 }),
  getDay,
  locales,
})

// Bulgarian messages for the calendar
const messages = {
  allDay: 'Цял ден',
  previous: 'Назад',
  next: 'Напред',
  today: 'Днес',
  month: 'Месец',
  week: 'Седмица',
  day: 'Ден',
  agenda: 'Списък',
  date: 'Дата',
  time: 'Час',
  event: 'Събитие',
  noEventsInRange: 'Няма събития за този период',
  showMore: (total: number) => `+${total} още`,
}

interface DashboardCalendarProps {
  onAddEvent?: (date: Date, type: 'lesson' | 'event' | 'homework' | 'payment') => void
  onEventClick?: (event: CalendarEvent) => void
  onEventDrop?: (event: CalendarEvent, newStart: Date, newEnd: Date) => void
  className?: string
}

export default function DashboardCalendar({
  onAddEvent,
  onEventClick,
  onEventDrop,
  className = '',
}: DashboardCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<(typeof Views)[keyof typeof Views]>(Views.MONTH)
  const [filters, setFilters] = useState<CalendarFilters>({
    showLessons: true,
    showEvents: true,
    showPayments: true,
    showHomework: true,
  })
  const [selectedSlot, setSelectedSlot] = useState<{ date: Date; show: boolean }>({
    date: new Date(),
    show: false,
  })

  const { calendarEvents, loading, stats } = useCalendarEvents(filters, currentDate)

  // Navigation handlers
  const handleNavigate = useCallback(
    (direction: 'PREV' | 'NEXT' | 'TODAY') => {
      setCurrentDate((prev) => {
        const increment = view === Views.MONTH ? 1 : view === Views.WEEK ? 7 : 1
        const multiplier = view === Views.MONTH ? 30 : 1

        if (direction === 'PREV') {
          return new Date(prev.getTime() - increment * multiplier * 24 * 60 * 60 * 1000)
        } else if (direction === 'NEXT') {
          return new Date(prev.getTime() + increment * multiplier * 24 * 60 * 60 * 1000)
        } else {
          return new Date()
        }
      })
    },
    [view]
  )

  // Swipe handlers for mobile navigation
  const swipeHandlers = useSwipe({
    onSwipeLeft: () => handleNavigate('NEXT'),
    onSwipeRight: () => handleNavigate('PREV'),
  })

  // Toggle filter
  const toggleFilter = useCallback((key: keyof CalendarFilters) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  // Handle slot selection (click on empty date)
  const handleSelectSlot = useCallback((slotInfo: SlotInfo) => {
    setSelectedSlot({ date: slotInfo.start, show: true })
  }, [])

  // Handle event selection (click on event)
  const handleSelectEvent = useCallback(
    (event: CalendarEvent) => {
      onEventClick?.(event)
    },
    [onEventClick]
  )

  // Handle drag and drop
  const handleEventDrop = useCallback(
    ({ event, start, end }: { event: CalendarEvent; start: string | Date; end: string | Date }) => {
      const startDate = typeof start === 'string' ? new Date(start) : start
      const endDate = typeof end === 'string' ? new Date(end) : end
      onEventDrop?.(event, startDate, endDate)
    },
    [onEventDrop]
  )

  // Custom event style based on type
  const eventStyleGetter = useCallback((event: CalendarEvent) => {
    return {
      style: {
        backgroundColor: event.color,
        borderRadius: '6px',
        border: 'none',
        color: 'white',
        fontSize: '11px',
        padding: '2px 6px',
      },
      className: `event-${event.type}`,
    }
  }, [])

  // Format the header date
  const headerLabel = useMemo(() => {
    const monthName = format(currentDate, 'LLLL yyyy', { locale: bg })
    return monthName.charAt(0).toUpperCase() + monthName.slice(1)
  }, [currentDate])

  // Quick add menu items (Събитие = events including lessons)
  const quickAddItems = [
    {
      type: 'event' as const,
      icon: CalendarIcon,
      label: 'Събитие / Урок',
      color: 'text-violet-600 bg-violet-50',
    },
    {
      type: 'homework' as const,
      icon: BookOpen,
      label: 'Домашно',
      color: 'text-orange-600 bg-orange-50',
    },
    {
      type: 'payment' as const,
      icon: CreditCard,
      label: 'Плащане',
      color: 'text-red-600 bg-red-50',
    },
  ]

  if (loading) {
    return (
      <div className={`dashboard-calendar ${className}`}>
        <div className="flex items-center justify-center h-[400px]">
          <div className="text-center">
            <div className="w-10 h-10 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500">Зареждане на календара...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`dashboard-calendar ${className}`} {...swipeHandlers}>
      {/* Custom Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-100">
        {/* Navigation */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleNavigate('PREV')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          <h2 className="text-lg font-bold text-gray-900 min-w-[160px] text-center">
            {headerLabel}
          </h2>
          <button
            onClick={() => handleNavigate('NEXT')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
          <button
            onClick={() => handleNavigate('TODAY')}
            className="px-3 py-1.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors ml-2"
          >
            Днес
          </button>
        </div>

        {/* View Selector */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
          {[
            { key: Views.MONTH, label: 'М' },
            { key: Views.WEEK, label: 'С' },
            { key: Views.DAY, label: 'Д' },
            { key: Views.AGENDA, label: 'А' },
          ].map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                view === v.key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="calendar-filters">
        <button
          onClick={() => toggleFilter('showLessons')}
          className={`calendar-filter-btn filter-lesson ${filters.showLessons ? 'active' : 'opacity-50'}`}
        >
          {filters.showLessons && <Check className="w-3 h-3" />}
          <Users className="w-3 h-3" />
          <span>Уроци ({stats.lessonsCount})</span>
        </button>
        <button
          onClick={() => toggleFilter('showEvents')}
          className={`calendar-filter-btn filter-event ${filters.showEvents ? 'active' : 'opacity-50'}`}
        >
          {filters.showEvents && <Check className="w-3 h-3" />}
          <CalendarIcon className="w-3 h-3" />
          <span>Събития ({stats.eventsCount})</span>
        </button>
        <button
          onClick={() => toggleFilter('showPayments')}
          className={`calendar-filter-btn filter-payment ${filters.showPayments ? 'active' : 'opacity-50'}`}
        >
          {filters.showPayments && <Check className="w-3 h-3" />}
          <CreditCard className="w-3 h-3" />
          <span>Падежи ({stats.paymentsCount})</span>
        </button>
        <button
          onClick={() => toggleFilter('showHomework')}
          className={`calendar-filter-btn filter-homework ${filters.showHomework ? 'active' : 'opacity-50'}`}
        >
          {filters.showHomework && <Check className="w-3 h-3" />}
          <BookOpen className="w-3 h-3" />
          <span>Домашни ({stats.homeworkCount})</span>
        </button>
      </div>

      {/* Calendar */}
      <div className="p-2">
        <DnDCalendar
          localizer={localizer}
          events={calendarEvents}
          view={view}
          date={currentDate}
          onView={(newView) => setView(newView)}
          onNavigate={(date) => setCurrentDate(date)}
          onSelectSlot={handleSelectSlot}
          onSelectEvent={handleSelectEvent}
          onEventDrop={handleEventDrop}
          eventPropGetter={eventStyleGetter}
          selectable
          resizable={false}
          popup
          messages={messages}
          formats={{
            dayHeaderFormat: (date: Date) => format(date, 'EEEE, d MMMM', { locale: bg }),
            dayFormat: (date: Date) => format(date, 'EEE d', { locale: bg }),
            weekdayFormat: (date: Date) => format(date, 'EEE', { locale: bg }),
            monthHeaderFormat: (date: Date) => format(date, 'LLLL yyyy', { locale: bg }),
            dayRangeHeaderFormat: ({ start, end }: { start: Date; end: Date }) =>
              `${format(start, 'd MMM', { locale: bg })} — ${format(end, 'd MMM', { locale: bg })}`,
            agendaDateFormat: (date: Date) => format(date, 'd MMMM (EEEE)', { locale: bg }),
            agendaTimeFormat: (date: Date) => format(date, 'HH:mm', { locale: bg }),
            agendaTimeRangeFormat: ({ start, end }: { start: Date; end: Date }) =>
              `${format(start, 'HH:mm')} — ${format(end, 'HH:mm')}`,
          }}
          style={{ minHeight: 380 }}
          toolbar={false}
        />
      </div>

      {/* Quick Add Popup */}
      {selectedSlot.show && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setSelectedSlot((prev) => ({ ...prev, show: false }))}
          />
          <div className="calendar-popover fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50">
            <div className="text-sm font-medium text-gray-500 mb-3">
              Добави за {format(selectedSlot.date, 'd MMMM', { locale: bg })}
            </div>
            <div className="space-y-1">
              {quickAddItems.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.type}
                    onClick={() => {
                      onAddEvent?.(selectedSlot.date, item.type)
                      setSelectedSlot((prev) => ({ ...prev, show: false }))
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors hover:bg-gray-50 ${item.color}`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      {/* Mobile FAB */}
      <button
        onClick={() => setSelectedSlot({ date: new Date(), show: true })}
        className="calendar-fab lg:hidden"
      >
        <Plus className="w-6 h-6" />
      </button>
    </div>
  )
}
