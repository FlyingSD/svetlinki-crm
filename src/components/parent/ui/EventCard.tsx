/**
 * EventCard - Single event display card
 *
 * @description Shows event with:
 * - Color-coded icon
 * - Title and date/time
 * - Optional location
 * - Relative date display
 */

import { motion } from 'framer-motion'
import { CalendarDays, Clock, MapPin } from 'lucide-react'
import { formatDate } from '@/utils/formatters'
import { formatDistanceToNow } from 'date-fns'
import { bg } from 'date-fns/locale'

interface EventCardProps {
  id: string
  title: string
  startTime: Date
  location?: string
  color?: string
  index?: number
}

export function EventCard({
  title,
  startTime,
  location,
  color = '#8B5CF6',
  index = 0,
}: EventCardProps) {
  const timeStr = startTime.toLocaleTimeString('bg-BG', {
    hour: '2-digit',
    minute: '2-digit',
  })

  // Relative time (e.g., "след 3 дни")
  const relativeTime = formatDistanceToNow(startTime, {
    addSuffix: true,
    locale: bg,
  })

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1, type: 'spring', stiffness: 120, damping: 14 }}
      className="flex items-start gap-3 p-3 bg-white/5 rounded-xl border border-white/10"
    >
      {/* Color-coded icon */}
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: `${color}20` }}
      >
        <CalendarDays
          className="w-5 h-5"
          style={{ color }}
        />
      </div>

      {/* Event details */}
      <div className="flex-1 min-w-0">
        <div className="font-bold text-white text-sm truncate">
          {title}
        </div>
        <div className="flex items-center gap-2 text-xs text-white/70 mt-0.5">
          <Clock className="w-3 h-3" />
          <span>{formatDate(startTime)}</span>
          <span>•</span>
          <span>{timeStr}</span>
        </div>
        {/* Relative time */}
        <div className="text-[10px] text-white/60 mt-0.5 capitalize">
          {relativeTime}
        </div>
        {/* Location */}
        {location && (
          <div className="flex items-center gap-1 text-xs text-white/70 mt-0.5">
            <MapPin className="w-3 h-3" />
            <span className="truncate">{location}</span>
          </div>
        )}
      </div>
    </motion.div>
  )
}

/**
 * EventsSection - Container for events list
 */
interface EventsSectionProps {
  events: Array<{
    id: string
    title: string
    startTime: Date | { toDate: () => Date }
    location?: string
    color?: string
  }>
  loading?: boolean
}

export function EventsSection({ events, loading }: EventsSectionProps) {
  return (
    <div
      className="glass-panel p-4 rounded-2xl relative overflow-hidden"
      style={{
        borderLeft: '3px solid #8B5CF6',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(139, 92, 246, 0.3) inset',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h3
          className="font-extrabold text-white flex items-center gap-2"
          style={{ fontFamily: 'Nunito, sans-serif' }}
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, #8B5CF6, #A78BFA)',
              boxShadow: '0 0 15px rgba(139, 92, 246, 0.4)',
            }}
          >
            <CalendarDays className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          Предстоящи събития
        </h3>
        <span
          className="text-xs font-bold"
          style={{
            fontFamily: 'Quicksand, sans-serif',
            color: '#A78BFA',
          }}
        >
          Следващите 7 дни
        </span>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-4">
          <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : events.length > 0 ? (
        <div className="space-y-2">
          {events.map((event, index) => {
            const eventDate = event.startTime instanceof Date
              ? event.startTime
              : event.startTime && 'toDate' in event.startTime
                ? event.startTime.toDate()
                : new Date()

            return (
              <EventCard
                key={event.id}
                id={event.id}
                title={event.title}
                startTime={eventDate}
                location={event.location}
                color={event.color}
                index={index}
              />
            )
          })}
        </div>
      ) : (
        <div className="text-center py-4 text-white/70">
          <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-60" />
          <p className="text-sm font-medium">Няма предстоящи събития</p>
          <p className="text-xs text-white/60 mt-1">Всичко е спокойно тази седмица</p>
        </div>
      )}
    </div>
  )
}
