/**
 * AnimatedFlame - Dynamic streak indicator with CSS animations
 *
 * @description Shows streak status with 5 visual levels using Svetlinki logo:
 * - Level 0: Extinguished (gray, no animation)
 * - Level 1-3: Искрица (Yellow - bouncy, playful)
 * - Level 4-6: Жара (Orange - confident pulse)
 * - Level 7-13: Лъчко (Teal - steady glow)
 * - Level 14+: Сияна EPIC (Rainbow shimmer)
 *
 * Uses CSS animations from SvetlinkiBackground.css
 * Click to cycle through levels in dev mode!
 */

import { useState } from 'react'

// Svetlinki logo from Firebase Storage (public assets folder)
const LOGO_URL = 'https://firebasestorage.googleapis.com/v0/b/your-firebase-project.firebasestorage.app/o/assets%2FLogo%20Malko.png?alt=media'

// Test levels for cycling: 0, 2 (Искрица), 5 (Жара), 10 (Лъчко), 15 (Сияна)
const TEST_LEVELS = [0, 2, 5, 10, 15]
const LEVEL_NAMES = ['OFF', 'Искрица 💛', 'Жара 🧡', 'Лъчко 💚', 'Сияна 💙']

interface AnimatedFlameProps {
  streak: number
  loggedToday: boolean
  bonusTokens?: number // Actual bonus tokens to display instead of percentage
}

/**
 * Get data-streak attribute value based on streak count
 */
function getStreakLevel(streak: number): string {
  if (streak === 0) {return '0'}
  if (streak >= 14) {return 'epic'}
  return streak.toString()
}

/**
 * Get bonus percentage based on streak (2% per day, max 30%)
 */
function getStreakBonus(streak: number): number {
  return Math.min(streak * 2, 30)
}

/**
 * Format streak text with correct Bulgarian grammar
 */
function formatStreakText(streak: number): string {
  if (streak === 0) {return 'Няма'}
  if (streak === 1) {return '1 ден'}
  return `${streak} дни`
}

export function AnimatedFlame({ streak, loggedToday, bonusTokens }: AnimatedFlameProps) {
  // Dev mode: click to cycle through levels
  const isDev = import.meta.env.DEV
  const [testIndex, setTestIndex] = useState<number | null>(null)

  // Use test value if in dev mode and testing, otherwise use real streak
  const effectiveStreak = isDev && testIndex !== null ? TEST_LEVELS[testIndex] : streak
  const streakLevel = getStreakLevel(effectiveStreak)

  // Calculate test bonus tokens for dev mode (simulate ~10 base tokens)
  const testBonusTokens = isDev && testIndex !== null
    ? Math.round(10 * getStreakBonus(TEST_LEVELS[testIndex]) / 100)
    : bonusTokens

  // Danger state - NOT logged today and has streak
  const isAtRisk = !loggedToday && effectiveStreak > 0 && testIndex === null

  // Cycle through test levels on click (dev only)
  const handleClick = () => {
    if (!isDev) {return}
    setTestIndex(prev => {
      if (prev === null) {return 0}
      return (prev + 1) % TEST_LEVELS.length
    })
  }

  return (
    <div className="flex items-center gap-3 mt-3">
      {/* Logo with CSS animation - clickable in dev mode */}
      {/* Крушката гасне само когато streak === 0, не при "в риск" състояние */}
      <div
        className={`streak-flame ${isDev ? 'cursor-pointer' : ''}`}
        data-streak={streakLevel}
        onClick={handleClick}
        title={isDev ? 'Click to cycle through levels' : undefined}
      >
        <div className="flame-glow" />
        <img
          src={LOGO_URL}
          alt="Svetlinki"
          className="flame-emoji"
        />
      </div>

      {/* Streak info - cleaner layout */}
      <div className="streak-info">
        <div className={`streak-days ${isAtRisk ? 'text-gray-400' : ''}`}>
          {formatStreakText(effectiveStreak)}
        </div>
        <div className="streak-label">
          {isAtRisk ? (
            <span className="text-red-400">в риск!</span>
          ) : (
            'поредни'
          )}
        </div>
        {effectiveStreak > 0 && !isAtRisk && (testBonusTokens ?? 0) > 0 && (
          <div className="streak-bonus">
            +{testBonusTokens} 🪙
          </div>
        )}
      </div>
    </div>
  )
}
