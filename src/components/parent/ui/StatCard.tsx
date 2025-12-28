/**
 * StatCard - Statistic display card for parent portal
 *
 * @description Displays a single statistic with icon, value and label
 * Supports different color variants for visual coding
 */

import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { AnimatedNumber } from './AnimatedNumber'

type StatVariant = 'success' | 'warning' | 'danger' | 'neutral' | 'gold'

interface StatCardProps {
  icon: LucideIcon
  value: string | number
  label: string
  variant?: StatVariant
  suffix?: string
  loading?: boolean
  alert?: boolean
  alertIcon?: LucideIcon
  secondaryText?: string
}

const variantStyles: Record<StatVariant, { icon: string; label: string; glow?: string }> = {
  success: {
    icon: 'sv-text-progress',
    label: 'sv-text-progress',
  },
  warning: {
    icon: 'sv-text-action',
    label: 'sv-text-action',
  },
  danger: {
    icon: 'text-red-400',
    label: 'text-red-400',
    glow: 'bg-red-500/20',
  },
  neutral: {
    icon: 'text-white/80',
    label: 'text-white/75',
  },
  gold: {
    icon: 'sv-text-reward',
    label: 'sv-text-reward',
  },
}

export function StatCard({
  icon: Icon,
  value,
  label,
  variant = 'neutral',
  suffix = '',
  loading = false,
  alert = false,
  alertIcon: AlertIcon,
  secondaryText,
}: StatCardProps) {
  const styles = variantStyles[variant]

  return (
    <div className="glass-panel p-4 rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden">
      {/* Alert glow effect */}
      {alert && styles.glow && (
        <motion.div
          className={`absolute -right-4 -top-4 w-16 h-16 ${styles.glow} rounded-full blur-xl`}
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      <Icon className={`w-6 h-6 ${styles.icon}`} />

      <div>
        {loading ? (
          <div className="w-6 h-6 border-2 border-sv-yellow border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            <div className="stat-value sv-number flex items-center gap-1">
              {AlertIcon && <AlertIcon className="w-4 h-4 text-red-400" />}
              {typeof value === 'number' ? (
                <>
                  <AnimatedNumber value={value} />
                  {suffix}
                </>
              ) : (
                value
              )}
            </div>
            <div className={`stat-label sv-label ${styles.label}`}>{label}</div>
            {secondaryText && (
              <div className="sv-body text-[10px] text-white/70 mt-0.5">{secondaryText}</div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
