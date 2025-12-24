/**
 * TimePicker - Time Selection Component
 *
 * Dropdown for selecting time in 30-minute intervals
 * Used for scheduling lessons and events
 */

import { useState, useRef, useEffect } from 'react'
import { Clock, ChevronDown } from 'lucide-react'

interface TimePickerProps {
  value: string // "HH:MM" format
  onChange: (time: string) => void
  label?: string
  minTime?: string // "HH:MM" - earliest selectable time
  maxTime?: string // "HH:MM" - latest selectable time
  interval?: number // minutes between options (default 30)
  className?: string
}

/**
 * Generate time options in 30-minute intervals
 */
function generateTimeOptions(
  minTime = '06:00',
  maxTime = '22:00',
  interval = 30
): string[] {
  const options: string[] = []
  const [minHour, minMinute] = minTime.split(':').map(Number)
  const [maxHour, maxMinute] = maxTime.split(':').map(Number)

  let currentHour = minHour
  let currentMinute = minMinute

  while (
    currentHour < maxHour ||
    (currentHour === maxHour && currentMinute <= maxMinute)
  ) {
    const timeString = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`
    options.push(timeString)

    currentMinute += interval
    if (currentMinute >= 60) {
      currentMinute = 0
      currentHour++
    }
  }

  return options
}

export default function TimePicker({
  value,
  onChange,
  label,
  minTime = '06:00',
  maxTime = '22:00',
  interval = 30,
  className = '',
}: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef<HTMLButtonElement>(null)

  const timeOptions = generateTimeOptions(minTime, maxTime, interval)

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Scroll to selected time when opening
  useEffect(() => {
    if (isOpen && selectedRef.current) {
      selectedRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [isOpen])

  const handleSelect = (time: string) => {
    onChange(time)
    setIsOpen(false)
  }

  // Format display time (24h or 12h based on preference)
  const formatDisplayTime = (time: string): string => {
    const [hours, minutes] = time.split(':').map(Number)
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  }

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-left hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-gray-400" />
          <span className="font-medium text-gray-900">
            {formatDisplayTime(value)}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto animate-fade-in">
          <div className="p-1">
            {timeOptions.map((time) => (
              <button
                key={time}
                ref={time === value ? selectedRef : undefined}
                type="button"
                onClick={() => handleSelect(time)}
                className={`w-full px-3 py-2 text-left text-sm rounded-lg transition-colors ${
                  time === value
                    ? 'bg-indigo-100 text-indigo-700 font-medium'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                {formatDisplayTime(time)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Quick time range picker for start/end time
interface TimeRangePickerProps {
  startTime: string
  endTime: string
  onStartChange: (time: string) => void
  onEndChange: (time: string) => void
  className?: string
}

export function TimeRangePicker({
  startTime,
  endTime,
  onStartChange,
  onEndChange,
  className = '',
}: TimeRangePickerProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <TimePicker
        value={startTime}
        onChange={onStartChange}
        label="Начало"
        className="flex-1"
      />
      <span className="text-gray-400 mt-6">—</span>
      <TimePicker
        value={endTime}
        onChange={onEndChange}
        label="Край"
        minTime={startTime}
        className="flex-1"
      />
    </div>
  )
}
