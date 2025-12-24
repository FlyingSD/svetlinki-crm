import React from 'react'
import { cn } from '../../utils/cn'

// Types
export type BentoItem = {
  id: string | number
  title?: string
  element: React.ReactNode
  width: number  // How many columns to span (1-4)
  height: number // How many rows to span (1-3)
  className?: string
}

export type BentoGridProps = {
  items: BentoItem[]
  gridCols?: number  // Default 4 for desktop
  rowHeight?: number // Default 120px
  className?: string
  gap?: number       // Gap in rem
}

// Glass Card wrapper with Svetlinki styling
export const GlassCard = ({
  children,
  className,
  variant = 'default',
  onClick,
}: {
  children: React.ReactNode
  className?: string
  variant?: 'default' | 'yellow' | 'orange' | 'blue' | 'coral' | 'success' | 'danger'
  onClick?: () => void
}) => {
  const variants = {
    default: 'bg-white border-cream-400 text-gray-900 shadow-lg',
    yellow: 'bg-sv-yellow/90 border-sv-yellow text-sv-dark',
    orange: 'bg-sv-orange/90 border-sv-orange text-white',
    blue: 'bg-sv-blue/90 border-sv-blue text-white',
    coral: 'bg-sv-coral/90 border-sv-coral text-white',
    success: 'bg-emerald-500/90 border-emerald-400 text-white',
    danger: 'bg-red-500/90 border-red-400 text-white',
  }

  return (
    <div
      className={cn(
        'backdrop-blur-xl rounded-2xl border p-4 shadow-xl',
        'transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl',
        variants[variant],
        onClick && 'cursor-pointer',
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

// Main Bento Grid Component
export const BentoGrid = ({
  items,
  gridCols = 4,
  rowHeight = 120,
  className,
  gap = 1.5,
}: BentoGridProps) => {
  return (
    <div
      className={cn('grid p-4', className)}
      style={{
        gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
        gridAutoRows: `${rowHeight}px`,
        gap: `${gap}rem`,
      }}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            'bento-item overflow-hidden',
            item.className
          )}
          style={{
            gridColumn: `span ${item.width}`,
            gridRow: `span ${item.height}`,
          }}
        >
          {item.element}
        </div>
      ))}
    </div>
  )
}

// Responsive Bento Grid - auto-adjusts columns for mobile
export const ResponsiveBentoGrid = ({
  items,
  className,
}: {
  items: BentoItem[]
  className?: string
}) => {
  return (
    <div
      className={cn(
        'grid gap-4 p-4',
        'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        className
      )}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            'bento-item overflow-hidden',
            // Responsive spanning
            item.width >= 2 && 'sm:col-span-2',
            item.width >= 3 && 'lg:col-span-2',
            item.width >= 4 && 'xl:col-span-2',
            item.height >= 2 && 'row-span-2',
            item.className
          )}
        >
          {item.element}
        </div>
      ))}
    </div>
  )
}

// Stat Card for Dashboard - Don't Make Me Think: Clear, scannable info
export const StatCard = ({
  title,
  value,
  subtitle,
  icon,
  variant = 'default',
  trend,
  onClick,
}: {
  title: string
  value: string | number
  subtitle?: string
  icon?: React.ReactNode
  variant?: 'default' | 'yellow' | 'orange' | 'blue' | 'coral' | 'success' | 'danger'
  trend?: { value: number; isPositive: boolean }
  onClick?: () => void
}) => {
  const isLightVariant = variant === 'yellow' || variant === 'default'
  const textColor = isLightVariant ? 'text-gray-900' : 'text-white'
  const subtleColor = isLightVariant ? 'text-gray-600' : 'text-white/80'

  return (
    <GlassCard variant={variant} onClick={onClick} className="h-full flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <span className={cn(subtleColor, 'text-sm font-medium')}>{title}</span>
        {icon && <span className={subtleColor}>{icon}</span>}
      </div>
      <div className="mt-2">
        <div className={cn('text-3xl font-bold', textColor)}>{value}</div>
        {subtitle && (
          <div className={cn(subtleColor, 'text-sm mt-1')}>{subtitle}</div>
        )}
        {trend && (
          <div className={cn(
            'text-sm mt-1 flex items-center gap-1 font-semibold',
            trend.isPositive ? 'text-green-600' : 'text-red-600'
          )}>
            {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
          </div>
        )}
      </div>
    </GlassCard>
  )
}

// Alert Card - Don't Make Me Think: Obvious attention grabber
export const AlertCard = ({
  title,
  message,
  action,
  variant = 'orange',
}: {
  title: string
  message: string
  action?: { label: string; onClick: () => void }
  variant?: 'orange' | 'coral' | 'yellow'
}) => {
  return (
    <GlassCard variant={variant} className="h-full">
      <div className="flex items-center gap-3">
        <span className="text-2xl">⚠️</span>
        <div className="flex-1">
          <div className="font-bold text-white">{title}</div>
          <div className="text-white/70 text-sm">{message}</div>
        </div>
        {action && (
          <button
            onClick={action.onClick}
            className="bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {action.label}
          </button>
        )}
      </div>
    </GlassCard>
  )
}

// Quick Action Button - Don't Make Me Think: Big, obvious touch targets
export const QuickAction = ({
  icon,
  label,
  onClick,
  variant = 'default',
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  variant?: 'default' | 'yellow' | 'orange' | 'blue'
}) => {
  const isLightVariant = variant === 'yellow' || variant === 'default'
  const textColor = isLightVariant ? 'text-gray-900' : 'text-white'

  return (
    <GlassCard
      variant={variant}
      onClick={onClick}
      className="flex flex-col items-center justify-center gap-2 min-h-[100px] hover:scale-105"
    >
      <span className="text-3xl">{icon}</span>
      <span className={`${textColor} font-medium text-sm text-center`}>{label}</span>
    </GlassCard>
  )
}

export default BentoGrid
