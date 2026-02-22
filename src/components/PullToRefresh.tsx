/**
 * 📱 Pull-to-Refresh Indicator Component
 *
 * Visual indicator shown during pull-to-refresh gesture
 *
 * @module components/PullToRefresh
 */

import { Loader2, ArrowDown, Check } from 'lucide-react'

interface PullToRefreshIndicatorProps {
  /** Pull progress from 0 to 1 */
  progress: number
  /** Whether currently refreshing */
  isRefreshing: boolean
  /** Pull distance in pixels */
  pullDistance: number
}

/**
 * Pull-to-refresh visual indicator
 *
 * @example
 * <PullToRefreshIndicator
 *   progress={pullProgress}
 *   isRefreshing={isRefreshing}
 *   pullDistance={pullDistance}
 * />
 */
export default function PullToRefreshIndicator({
  progress,
  isRefreshing,
  pullDistance,
}: PullToRefreshIndicatorProps) {
  if (pullDistance === 0 && !isRefreshing) {
    return null
  }

  const isReady = progress >= 1

  return (
    <div
      className="absolute top-0 left-0 right-0 flex items-center justify-center pointer-events-none z-50 transition-transform duration-200"
      style={{
        transform: `translateY(${Math.min(pullDistance - 40, 40)}px)`,
        opacity: Math.min(progress * 1.5, 1),
      }}
    >
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 ${
          isRefreshing
            ? 'bg-primary text-white scale-100'
            : isReady
              ? 'bg-green-500 text-white scale-110'
              : 'bg-white text-gray-600 scale-100'
        }`}
        style={{
          transform: `rotate(${progress * 180}deg)`,
        }}
      >
        {isRefreshing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : isReady ? (
          <Check className="w-5 h-5" />
        ) : (
          <ArrowDown className="w-5 h-5" />
        )}
      </div>
    </div>
  )
}
