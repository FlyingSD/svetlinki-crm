/**
 * HomeworkWidget - Homework tracking and logging widget
 *
 * @description Shows active homework with:
 * - Title and description
 * - Progress bar
 * - Row counter with +/- buttons
 * - Streak bonus indicator
 * - Urgency counter (hours until midnight)
 */

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { BookOpen, TrendingUp, Minus, Plus, Clock, AlertTriangle } from 'lucide-react'
import { feedback } from '@/utils/gameFeedback'
import type { ActiveHomework } from '@/types'

interface HomeworkWidgetProps {
  homework: ActiveHomework | null
  streak: number
  pendingTokens: number
  onSaveRows: (rows: number) => Promise<void>
  isSaving: boolean
  loggedToday?: boolean
}

/**
 * Calculate hours remaining until midnight
 */
function getHoursUntilMidnight(): number {
  const now = new Date()
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  const diffMs = midnight.getTime() - now.getTime()
  return Math.floor(diffMs / (1000 * 60 * 60))
}

/**
 * Format hours remaining with urgency level
 */
function formatTimeRemaining(hours: number): { text: string; urgent: boolean } {
  if (hours <= 0) {
    return { text: 'По-малко от час!', urgent: true }
  }
  if (hours === 1) {
    return { text: 'Остава 1 час!', urgent: true }
  }
  if (hours <= 3) {
    return { text: `Остават ${hours} часа!`, urgent: true }
  }
  return { text: `Остават ${hours} часа`, urgent: false }
}

export function HomeworkWidget({
  homework,
  streak,
  pendingTokens,
  onSaveRows,
  isSaving,
  loggedToday = false,
}: HomeworkWidgetProps) {
  const [todayRows, setTodayRows] = useState(0)

  // Calculate urgency
  const urgency = useMemo(() => {
    if (loggedToday) {return null} // Already logged today
    const hours = getHoursUntilMidnight()
    return formatTimeRemaining(hours)
  }, [loggedToday])

  const handleSave = async () => {
    if (todayRows > 0) {
      await onSaveRows(todayRows)
      setTodayRows(0)
    }
  }

  // No active homework - empty state
  if (!homework) {
    return (
      <div className="glass-panel p-5 rounded-3xl border-l-4 border-l-orange-500/30 relative overflow-hidden">
        <div className="text-center py-6 relative z-10">
          <BookOpen className="w-12 h-12 text-white/30 mx-auto mb-3" />
          <h3 className="sv-display text-white/80 mb-1">Няма активно домашно</h3>
          <p className="sv-body text-xs text-white/70">
            Учителят ще зададе домашно след следващия урок
          </p>
        </div>
      </div>
    )
  }

  const progressPercent = Math.round((homework.markedRows / homework.totalRows) * 100)
  const isComplete = homework.markedRows >= homework.totalRows
  const remaining = homework.totalRows - homework.markedRows

  return (
    <div
      className="glass-panel p-5 rounded-3xl relative overflow-hidden"
      style={{
        borderLeft: '3px solid #FF8C00',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 140, 0, 0.3) inset',
      }}
    >
      {/* Glow effect */}
      <div className="absolute right-0 top-0 w-32 h-32 bg-orange-500/10 blur-2xl rounded-full pointer-events-none" />

      {/* Header */}
      <div className="flex justify-between items-start mb-4 relative z-10">
        <div>
          <h3
            className="text-lg text-white flex items-center gap-2 font-extrabold"
            style={{ fontFamily: 'Nunito, sans-serif' }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #FF8C00, #FFA033)',
                boxShadow: '0 0 15px rgba(255, 140, 0, 0.4)',
              }}
            >
              <BookOpen className="w-4 h-4 text-white" strokeWidth={2.5} />
            </div>
            ДОМАШНО
          </h3>
          <p className="sv-body text-sm text-white/85 mt-1">
            {homework.title}
          </p>

          {/* Description */}
          {homework.description && (
            <div className="mt-2 p-2 bg-white/5 rounded-lg border border-white/10">
              <p className="sv-body text-base text-white/90 leading-snug font-medium line-clamp-2">
                {homework.description}
              </p>
            </div>
          )}

          {/* Streak bonus message */}
          {streak >= 2 && (
            <div className="flex items-center gap-1.5 mt-1">
              <TrendingUp className="w-3 h-3 text-green-400" />
              <p className="sv-label text-green-400">
                {streak} дни подред → Бонус токени!
              </p>
            </div>
          )}
        </div>

        {/* Progress counter */}
        <div className="text-right">
          <div className="sv-badge sv-badge-action">
            <span className="sv-number">{homework.markedRows}/{homework.totalRows}</span>
            {homework.bonusRows && homework.bonusRows > 0 && (
              <span className="text-purple-400 ml-1">+{homework.bonusRows}</span>
            )}
          </div>
          <p className="sv-label text-white/70 mt-1">маркирани</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4 relative z-10">
        <div className="sv-progress">
          <motion.div
            className="sv-progress-fill sv-progress-fill-homework"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </div>
        <div className="flex justify-between mt-1 sv-label text-white/70">
          <span>0</span>
          <span>{homework.totalRows} реда</span>
        </div>
      </div>

      {/* Urgency banner - shows when not logged today */}
      {urgency && (
        <div className={`sv-urgency mb-3 relative z-10 ${
          urgency.urgent ? 'sv-urgency-high' : 'sv-urgency-low'
        }`}>
          {urgency.urgent ? (
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          ) : (
            <Clock className="w-4 h-4 flex-shrink-0" />
          )}
          <span className="sv-body font-bold">
            {urgency.text}
          </span>
          <span className="sv-label text-white/75 ml-auto">
            Запиши домашното си!
          </span>
        </div>
      )}

      {/* Input action - stacked layout for mobile */}
      <div className="bg-black/20 p-3 rounded-xl relative z-10 space-y-3">
        <div className="sv-label text-white/70 text-center">
          Днешни редове
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              feedback.tap()
              setTodayRows(Math.max(0, todayRows - 1))
            }}
            className="sv-counter-btn"
          >
            <Minus className="w-5 h-5" />
          </motion.button>
          <div className="sv-counter-display flex-1">
            {todayRows}
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              feedback.tap()
              setTodayRows(todayRows + 1)
            }}
            className="sv-counter-btn"
          >
            <Plus className="w-5 h-5" />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleSave}
            disabled={todayRows === 0 || isSaving}
            className="sv-btn-action whitespace-nowrap"
          >
            {isSaving ? '...' : 'Запази'}
          </motion.button>
        </div>
      </div>

      {/* Summary footer */}
      <div className="mt-3 pt-3 border-t border-white/10 flex justify-between sv-body text-xs text-white/80">
        <span>
          🪙 <span className="sv-number">{homework.markedRows}</span> реда
          {homework.bonusRows && homework.bonusRows > 0 && (
            <span className="text-purple-400"> +{homework.bonusRows} бонус</span>
          )}
          {pendingTokens > 0 && (
            <span className="sv-text-progress"> ({pendingTokens} чакащи)</span>
          )}
        </span>
        <span>
          {isComplete ? (
            <span className="sv-text-progress font-bold">✓ Всичко готово!</span>
          ) : (
            <>Остават: <span className="sv-number">{remaining}</span> реда</>
          )}
        </span>
      </div>
    </div>
  )
}
