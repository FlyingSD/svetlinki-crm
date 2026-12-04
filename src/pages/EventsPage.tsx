import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  Search,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Briefcase,
  X,
  ChevronDown,
  Users,
  Eye,
  ArrowRight,
  Sparkles,
} from 'lucide-react'
import { format } from 'date-fns'
import { bg } from 'date-fns/locale'
import { useEvents } from '@/hooks/useEvents'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import PullToRefreshIndicator from '@/components/PullToRefresh'
import { useAuth } from '@/hooks/useAuth'
import { useStudentsByParent } from '@/hooks/useStudents'
import { useSystemConfig } from '@/hooks/useSystemConfig'
import EventModal from '@/components/EventModal'
import { EventProfileModal } from '@/components/calendar'
import type { ClassEvent } from '@/types'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

export default function EventsPage() {
  const { events, loading } = useEvents({ limit: 50 })
  const { user, isParent, isAdmin } = useAuth()
  const { students: myChildren } = useStudentsByParent(user?.uid || '')
  const { config } = useSystemConfig()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const highlightProcessed = useRef(false)

  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<ClassEvent | null>(null)
  const [editingEvent, setEditingEvent] = useState<ClassEvent | null>(null)
  const [filterType, setFilterType] = useState<string>('all')
  const [shouldOpenModal, setShouldOpenModal] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  // Pull-to-refresh
  const { isRefreshing, pullDistance, pullProgress, containerRef } = usePullToRefresh({
    onRefresh: async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    },
    disabled: loading,
  })

  // Auto-open modal if navigated from Dashboard QuickActions
  useEffect(() => {
    const state = location.state as { openModal?: boolean } | null
    if (state?.openModal) {
      setShouldOpenModal(true)
      navigate('.', { replace: true, state: {} })
    }
  }, [location.state, navigate])

  // Open modal after data is loaded
  useEffect(() => {
    if (shouldOpenModal && !loading) {
      setIsModalOpen(true)
      setShouldOpenModal(false)
    }
  }, [shouldOpenModal, loading])

  // Handle highlight parameter from notification navigation
  useEffect(() => {
    if (loading || highlightProcessed.current) {
      return
    }

    const highlightId = searchParams.get('highlight')
    if (highlightId && events.length > 0) {
      const eventToHighlight = events.find((e) => e.id === highlightId)
      if (eventToHighlight) {
        // Open the event profile modal
        setSelectedEvent(eventToHighlight)
        setIsProfileOpen(true)
        highlightProcessed.current = true
        // Clear the highlight parameter from URL
        setSearchParams({}, { replace: true })
      }
    }
  }, [loading, events, searchParams, setSearchParams])

  // Get groups of parent's children for filtering
  const myChildrenGroups = isParent ? myChildren?.map((child) => child?.group) : []

  // Filter events
  const filteredEvents = events?.filter((event) => {
    const matchesSearch =
      event?.title.toLowerCase().includes(searchTerm?.toLowerCase()) ||
      event?.businessDescription?.toLowerCase().includes(searchTerm?.toLowerCase())
    const matchesType = filterType === 'all' || event.type === filterType

    const matchesParentAccess =
      !isParent || !event?.group || myChildrenGroups?.includes(event?.group)

    return matchesSearch && matchesType && matchesParentAccess
  })

  // Stats (also filtered for parents)
  const upcomingEvents = events?.filter((e) => {
    const eventDate = e?.startTime instanceof Date ? e?.startTime : e?.startTime.toDate()
    const matchesParentAccess = !isParent || !e?.group || myChildrenGroups?.includes(e?.group)
    return eventDate > new Date() && matchesParentAccess
  })

  const todayEvents = events?.filter((e) => {
    const eventDate = e?.startTime instanceof Date ? e?.startTime : e?.startTime.toDate()
    const today = new Date()
    const matchesParentAccess = !isParent || !e?.group || myChildrenGroups?.includes(e?.group)
    return eventDate?.toDateString() === today?.toDateString() && matchesParentAccess
  })

  // Open profile modal (preview)
  const handleCardClick = (event: ClassEvent) => {
    setSelectedEvent(event)
    setIsProfileOpen(true)
  }

  // Edit from profile modal
  const handleEditFromProfile = () => {
    setIsProfileOpen(false)
    setEditingEvent(selectedEvent)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingEvent(null)
  }

  const handleCloseProfile = () => {
    setIsProfileOpen(false)
    setSelectedEvent(null)
  }

  // Navigate to calendar with date
  const handleShowInCalendar = (event: ClassEvent) => {
    const eventDate =
      event.startTime instanceof Date ? event.startTime : event.startTime?.toDate?.()
    if (eventDate) {
      navigate('/', { state: { scrollToCalendar: true, calendarDate: eventDate.toISOString() } })
    }
  }

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setFilterType('all')
  }

  const getTypeColor = (type: string) => {
    const colorMap: Record<string, { bg: string; text: string; border: string; gradient: string }> =
      {
        Урок: {
          bg: 'bg-blue-50',
          text: 'text-blue-700',
          border: 'border-blue-200',
          gradient: 'from-blue-500 to-indigo-600',
        },
        Събитие: {
          bg: 'bg-purple-50',
          text: 'text-purple-700',
          border: 'border-purple-200',
          gradient: 'from-purple-500 to-violet-600',
        },
        Ваканция: {
          bg: 'bg-orange-50',
          text: 'text-orange-700',
          border: 'border-orange-200',
          gradient: 'from-orange-400 to-amber-500',
        },
        Друго: {
          bg: 'bg-gray-50',
          text: 'text-gray-700',
          border: 'border-gray-200',
          gradient: 'from-gray-400 to-gray-500',
        },
      }
    return (
      colorMap[type] || {
        bg: 'bg-gray-50',
        text: 'text-gray-700',
        border: 'border-gray-200',
        gradient: 'from-gray-400 to-gray-500',
      }
    )
  }

  const hasActiveFilters = searchTerm || filterType !== 'all'

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане на събития...</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="p-6 space-y-6 animate-fade-in relative">
      <PullToRefreshIndicator
        progress={pullProgress}
        isRefreshing={isRefreshing}
        pullDistance={pullDistance}
      />
      {/* Header with Calendar Link */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Събития</h1>
            <p className="text-gray-600 mt-1 text-sm sm:text-base">
              {isParent ? 'Преглед на уроци и събития' : 'Управление на уроци и събития'}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {/* Calendar Link */}
            <button
              onClick={() => navigate('/', { state: { scrollToCalendar: true } })}
              className="btn btn-ghost border border-gray-200 hover:border-violet-300 hover:bg-violet-50"
            >
              <CalendarIcon className="w-5 h-5 text-violet-500" />
              <span className="hidden sm:inline">Виж в календара</span>
            </button>
            {!isParent && (
              <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
                <Plus className="w-5 h-5" />
                Добави събитие
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stats - Bento Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Events */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-500 to-violet-600 p-6 text-white shadow-lg shadow-purple-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <CalendarIcon className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-purple-100">Общо събития</p>
            <p className="mt-2 text-3xl font-bold">{events?.length}</p>
            <p className="mt-1 text-sm text-purple-100">в календара</p>
          </div>
        </div>

        {/* Today */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-6 text-white shadow-lg shadow-blue-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <Clock className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-blue-100">Днес</p>
            <p className="mt-2 text-3xl font-bold">{todayEvents?.length}</p>
            <p className="mt-1 text-sm text-blue-100">събития</p>
          </div>
        </div>

        {/* Upcoming */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white shadow-lg shadow-green-500/20">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 h-24 w-24 rounded-full bg-white/10" />
          <CalendarIcon className="absolute right-4 top-4 h-8 w-8 text-white/20" />
          <div className="relative">
            <p className="text-sm font-medium text-green-100">Предстоящи</p>
            <p className="mt-2 text-3xl font-bold">{upcomingEvents?.length}</p>
            <p className="mt-1 text-sm text-green-100">събития</p>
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
            <span className="font-medium text-gray-900">Филтри и търсене</span>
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
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Търсене по заглавие или бизнес описание..."
                className="input pl-10 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e?.target.value)}
              />
            </div>

            {/* Type filter */}
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setFilterType('all')}
                className={`btn ${filterType === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              >
                Всички
              </button>
              {config.eventTypes.map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`btn ${filterType === type ? 'btn-primary' : 'btn-ghost'}`}
                >
                  {type}
                </button>
              ))}
            </div>

            {/* Clear All Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={handleClearAllFilters}
                className="btn btn-ghost text-gray-600"
                title="Изчисти всички филтри"
              >
                <X className="w-4 h-4" />
                Изчисти всички филтри
              </button>
            )}
          </div>
        )}
      </div>

      {/* Events Cards Grid */}
      {filteredEvents.length === 0 ? (
        <div className="card rounded-2xl text-center py-12">
          <div className="w-20 h-20 bg-gradient-to-br from-violet-100 to-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CalendarIcon className="w-10 h-10 text-violet-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Няма намерени събития</h3>
          <p className="text-gray-600 mb-4">
            {searchTerm
              ? 'Опитайте с друг критерий за търсене'
              : 'Започнете като добавите първото си събитие'}
          </p>
          {!searchTerm && !isParent && (
            <button onClick={() => setIsModalOpen(true)} className="btn btn-primary">
              <Sparkles className="w-5 h-5" />
              Добави първо събитие
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents?.map((event) => {
            const startTime =
              event?.startTime instanceof Date ? event?.startTime : event?.startTime.toDate()
            const endTime =
              event?.endTime instanceof Date ? event?.endTime : event?.endTime.toDate()
            const typeColors = getTypeColor(event?.type)
            const isPast = startTime < new Date()
            const eventColor = event.color || '#8B5CF6'
            const hasStudents = event.studentIds && event.studentIds.length > 0

            return (
              <div
                key={event?.id}
                onClick={() => handleCardClick(event)}
                className={`group relative bg-white rounded-2xl overflow-hidden border border-gray-100 hover:border-transparent hover:shadow-xl hover:shadow-violet-500/10 transition-all duration-300 cursor-pointer ${
                  isPast ? 'opacity-60' : ''
                }`}
              >
                {/* Color Stripe Top */}
                <div
                  className="h-1.5 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${eventColor} 0%, ${eventColor}99 100%)`,
                  }}
                />

                {/* Card Content */}
                <div className="p-5">
                  {/* Header with Type Badge */}
                  <div className="flex items-start justify-between mb-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${typeColors.bg} ${typeColors.text}`}
                    >
                      {event?.type}
                    </span>
                    <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleShowInCalendar(event)
                        }}
                        className="p-1.5 bg-gray-100 hover:bg-violet-100 rounded-lg transition-colors"
                        title="Виж в календара"
                      >
                        <CalendarIcon className="w-4 h-4 text-gray-500 hover:text-violet-600" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleCardClick(event)
                        }}
                        className="p-1.5 bg-gray-100 hover:bg-violet-100 rounded-lg transition-colors"
                        title="Преглед"
                      >
                        <Eye className="w-4 h-4 text-gray-500 hover:text-violet-600" />
                      </button>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="font-bold text-gray-900 text-lg mb-1 group-hover:text-violet-700 transition-colors line-clamp-1">
                    {event?.title}
                  </h3>

                  {/* Date & Time - Compact */}
                  <div className="flex items-center gap-3 text-sm text-gray-500 mb-4">
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5" />
                      <span>{format(startTime, 'd MMM', { locale: bg })}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {format(startTime, 'HH:mm')} - {format(endTime, 'HH:mm')}
                      </span>
                    </div>
                  </div>

                  {/* Info Row */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {event?.group && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium">
                        <Users className="w-3 h-3" />
                        {event?.group}
                      </span>
                    )}
                    {event?.location && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs">
                        <MapPin className="w-3 h-3" />
                        {event?.location}
                      </span>
                    )}
                    {hasStudents && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium">
                        <Users className="w-3 h-3" />
                        {event.studentIds?.length} ученици
                      </span>
                    )}
                  </div>

                  {/* Business Description */}
                  {event?.businessDescription && (
                    <div className="flex items-center gap-2 p-2.5 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl">
                      <Briefcase className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span className="text-sm font-medium text-amber-800 line-clamp-1">
                        {event?.businessDescription}
                      </span>
                    </div>
                  )}

                  {/* Notes Preview */}
                  {event?.notes && (
                    <p className="text-sm text-gray-500 mt-3 line-clamp-2 italic">
                      "{event?.notes}"
                    </p>
                  )}
                </div>

                {/* Hover Action Bar */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-violet-500 to-violet-500/90 text-white py-3 px-5 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex items-center justify-between">
                  <span className="text-sm font-medium">Виж детайли</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Event Profile Modal (Preview) */}
      {isProfileOpen && selectedEvent && (
        <EventProfileModal
          event={selectedEvent}
          onClose={handleCloseProfile}
          onEdit={isAdmin ? handleEditFromProfile : undefined}
        />
      )}

      {/* Event Modal (Edit/Create) */}
      {isModalOpen && <EventModal event={editingEvent} onClose={handleCloseModal} />}
    </div>
  )
}
