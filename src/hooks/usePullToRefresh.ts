/**
 * 📱 Pull-to-Refresh Hook
 *
 * Native-like pull-to-refresh functionality for mobile web apps
 * Uses touch events and CSS transitions for smooth UX
 *
 * @module hooks/usePullToRefresh
 */

import { useState, useRef, useCallback, useEffect } from 'react'
import { triggerHaptic } from '@/utils/touchGestures'

interface UsePullToRefreshOptions {
  /** Callback when refresh is triggered */
  onRefresh: () => Promise<void>
  /** Minimum pull distance to trigger refresh (px) */
  threshold?: number
  /** Maximum pull distance (px) */
  maxPull?: number
  /** Enable haptic feedback */
  enableHaptic?: boolean
  /** Disabled state */
  disabled?: boolean
}

interface UsePullToRefreshReturn {
  /** Whether currently refreshing */
  isRefreshing: boolean
  /** Current pull distance (0 to maxPull) */
  pullDistance: number
  /** Pull progress (0 to 1) */
  pullProgress: number
  /** Ref to attach to the scrollable container */
  containerRef: React.RefObject<HTMLDivElement>
  /** Manually trigger refresh */
  refresh: () => Promise<void>
}

/**
 * Pull-to-refresh hook for mobile list pages
 * Uses native event listeners with { passive: false } to allow preventDefault
 *
 * @example
 * const { isRefreshing, pullDistance, containerRef } = usePullToRefresh({
 *   onRefresh: async () => {
 *     await refetchData()
 *   }
 * })
 *
 * return (
 *   <div ref={containerRef} className="overflow-y-auto">
 *     {isRefreshing && <RefreshIndicator />}
 *     {pullDistance > 0 && <PullIndicator progress={pullDistance / 60} />}
 *     {items.map(...)}
 *   </div>
 * )
 */
export function usePullToRefresh({
  onRefresh,
  threshold = 80,
  maxPull = 120,
  enableHaptic = true,
  disabled = false,
}: UsePullToRefreshOptions): UsePullToRefreshReturn {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [pullDistance, setPullDistance] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const startY = useRef(0)
  const currentY = useRef(0)
  const isPulling = useRef(false)
  const hasTriggeredHaptic = useRef(false)

  // Store refs for callbacks to avoid stale closures in native event listeners
  const pullDistanceRef = useRef(pullDistance)
  pullDistanceRef.current = pullDistance

  const pullProgress = Math.min(pullDistance / threshold, 1)

  const refresh = useCallback(async () => {
    if (isRefreshing) {
      return
    }

    setIsRefreshing(true)
    if (enableHaptic) {
      triggerHaptic('medium')
    }

    try {
      await onRefresh()
    } catch (error) {
      console.error('Manual refresh error:', error)
      if (enableHaptic) {
        triggerHaptic('error')
      }
    } finally {
      setIsRefreshing(false)
    }
  }, [isRefreshing, onRefresh, enableHaptic])

  // Use native event listeners with { passive: false } to allow preventDefault
  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }

    const handleTouchStart = (e: TouchEvent) => {
      if (disabled || isRefreshing) {
        return
      }

      // Only start pull if at top of scroll
      if (container.scrollTop <= 0) {
        startY.current = e.touches[0].clientY
        isPulling.current = true
        hasTriggeredHaptic.current = false
      }
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (disabled || isRefreshing || !isPulling.current) {
        return
      }

      if (container.scrollTop > 0) {
        isPulling.current = false
        setPullDistance(0)
        return
      }

      currentY.current = e.touches[0].clientY
      const diff = currentY.current - startY.current

      if (diff > 0) {
        // Apply resistance - pull feels harder as you go further
        const resistance = 0.5
        const resistedDiff = Math.min(diff * resistance, maxPull)

        setPullDistance(resistedDiff)

        // Trigger haptic when threshold is reached
        if (resistedDiff >= threshold && !hasTriggeredHaptic.current && enableHaptic) {
          triggerHaptic('medium')
          hasTriggeredHaptic.current = true
        }

        // Prevent default scroll behavior when pulling
        if (resistedDiff > 10) {
          e.preventDefault()
        }
      }
    }

    const handleTouchEnd = async () => {
      if (disabled || isRefreshing || !isPulling.current) {
        return
      }

      isPulling.current = false
      const currentPullDistance = pullDistanceRef.current

      if (currentPullDistance >= threshold) {
        // Trigger refresh
        setIsRefreshing(true)
        if (enableHaptic) {
          triggerHaptic('success')
        }

        try {
          await onRefresh()
        } catch (error) {
          console.error('Pull-to-refresh error:', error)
          if (enableHaptic) {
            triggerHaptic('error')
          }
        } finally {
          setIsRefreshing(false)
          setPullDistance(0)
        }
      } else {
        // Reset without triggering
        setPullDistance(0)
      }
    }

    // Add listeners with { passive: false } to allow preventDefault
    container.addEventListener('touchstart', handleTouchStart, { passive: true })
    container.addEventListener('touchmove', handleTouchMove, { passive: false })
    container.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      container.removeEventListener('touchstart', handleTouchStart)
      container.removeEventListener('touchmove', handleTouchMove)
      container.removeEventListener('touchend', handleTouchEnd)
    }
  }, [disabled, isRefreshing, threshold, maxPull, enableHaptic, onRefresh])

  // Clean up on unmount
  useEffect(() => {
    return () => {
      setPullDistance(0)
      setIsRefreshing(false)
    }
  }, [])

  return {
    isRefreshing,
    pullDistance,
    pullProgress,
    containerRef,
    refresh,
  }
}

export default usePullToRefresh
