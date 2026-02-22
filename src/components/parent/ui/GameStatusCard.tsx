/**
 * GameStatusCard - GameCenter status display
 *
 * @description Shows student's game progress:
 * - Current level with name
 * - Token balance with animation
 * - Streak indicator
 * - Progress bar to next level
 */

import { motion } from 'framer-motion'
import { AnimatedNumber } from './AnimatedNumber'
import { AnimatedFlame } from './AnimatedFlame'

interface GameStatusCardProps {
  level: number
  levelName: string
  tokens: number
  pendingTokens: number
  currentLesson: number
  totalLessons: number
  streak: number
  loggedToday: boolean
}

export function GameStatusCard({
  level,
  levelName,
  tokens,
  pendingTokens,
  currentLesson,
  totalLessons,
  streak,
  loggedToday,
}: GameStatusCardProps) {
  const progressPercent = totalLessons > 0 ? Math.round((currentLesson / totalLessons) * 100) : 0

  return (
    <div
      className="glass-panel p-5 rounded-3xl relative overflow-hidden"
      style={{
        borderLeft: '3px solid #FFD832',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(255, 216, 50, 0.3) inset',
      }}
    >
      <div className="flex items-center gap-4 mb-4">
        <div className="flex-1">
          {/* Level badge */}
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, #FFD832, #FFE566)',
                boxShadow: '0 0 15px rgba(255, 216, 50, 0.4)',
              }}
            >
              <span
                className="text-xs font-extrabold"
                style={{
                  fontFamily: 'Nunito, sans-serif',
                  color: '#1A254F',
                }}
              >
                {level}
              </span>
            </div>
            <span
              className="text-xs font-bold"
              style={{
                fontFamily: 'Quicksand, sans-serif',
                color: '#FFE566',
              }}
            >
              Текущо Ниво
            </span>
          </div>

          {/* Level name */}
          <h2
            className="text-3xl text-white leading-tight drop-shadow-glow mt-2 font-extrabold"
            style={{ fontFamily: 'Nunito, sans-serif' }}
          >
            {levelName}
          </h2>

          {/* Streak indicator - always show (gray when 0) */}
          <AnimatedFlame streak={streak} loggedToday={loggedToday} bonusTokens={pendingTokens} />
        </div>

        {/* Token balance */}
        <div className="text-right">
          <motion.div
            className="sv-number text-4xl sv-text-reward leading-none"
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
          >
            <AnimatedNumber value={tokens} /> <span className="token-coin">🪙</span>
          </motion.div>
          <div className="sv-label mt-1 sv-text-progress">БАЛАНС</div>
          {pendingTokens > 0 && (
            <motion.div
              className="sv-body text-xs sv-text-progress mt-1"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
            >
              +{pendingTokens} 🪙 чакащи
            </motion.div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-2">
        <div className="sv-body flex justify-between text-xs font-semibold text-white/90">
          <span>
            Урок <span className="sv-number">{currentLesson}</span> от{' '}
            <span className="sv-number">{totalLessons}</span>
          </span>
          <span>
            <span className="sv-number">{progressPercent}%</span> завършени
          </span>
        </div>
        <div className="sv-progress">
          <motion.div
            className="sv-progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
          />
          {/* Progress markers */}
          <div className="absolute top-0 bottom-0 left-[20%] w-px bg-white/10" />
          <div className="absolute top-0 bottom-0 left-[40%] w-px bg-white/10" />
          <div className="absolute top-0 bottom-0 left-[60%] w-px bg-white/10" />
          <div className="absolute top-0 bottom-0 left-[80%] w-px bg-white/10" />
        </div>
      </div>
    </div>
  )
}
