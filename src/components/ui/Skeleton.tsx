/**
 * Skeleton Components
 * Placeholder loading states that match content structure
 * Reduces perceived loading time and prevents layout shift
 */

import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
}

/**
 * Base skeleton with shimmer animation
 */
export function Skeleton({ className }: SkeletonProps) {
  return <div className={cn('animate-pulse rounded-md bg-white/20', className)} />
}

/**
 * Circular skeleton for avatars/icons
 */
export function SkeletonCircle({ className }: SkeletonProps) {
  return <div className={cn('animate-pulse rounded-full bg-white/20', className)} />
}

/**
 * Text line skeleton
 */
export function SkeletonText({ className, lines = 1 }: SkeletonProps & { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'animate-pulse rounded bg-white/20 h-4',
            i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full',
            className
          )}
          style={{ animationDelay: `${i * 0.1}s` }}
        />
      ))}
    </div>
  )
}

/**
 * Card skeleton with glass effect (matches Svetlinki theme)
 */
export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <div className={cn('relative rounded-2xl overflow-hidden', className)}>
      {/* Left accent border */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/20 z-10" />

      {/* Glass background */}
      <div className="absolute inset-0 bg-white/10 backdrop-blur-sm" />

      {/* Content */}
      <div className="relative p-6">
        {/* Icon placeholder */}
        <div className="w-14 h-14 rounded-xl bg-white/20 animate-pulse mb-5" />

        {/* Title placeholder */}
        <div className="h-7 bg-white/20 rounded animate-pulse w-3/4 mb-3" />

        {/* Description placeholder */}
        <div className="space-y-2 mb-5">
          <div
            className="h-4 bg-white/15 rounded animate-pulse w-full"
            style={{ animationDelay: '0.1s' }}
          />
          <div
            className="h-4 bg-white/15 rounded animate-pulse w-5/6"
            style={{ animationDelay: '0.2s' }}
          />
        </div>

        {/* Button placeholder */}
        <div
          className="h-10 w-32 bg-white/20 rounded-full animate-pulse"
          style={{ animationDelay: '0.3s' }}
        />
      </div>
    </div>
  )
}

/**
 * Landing Page Skeleton
 * Matches the exact structure of LandingPage for seamless transition
 */
export function LandingPageSkeleton() {
  return (
    <div className="h-dvh overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4 sm:p-6 relative bg-[#1A254F]">
        {/* Simplified background gradient */}
        <div
          className="fixed inset-0 z-0"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(253, 214, 73, 0.3) 0%, transparent 50%)',
          }}
        />

        <div className="max-w-4xl w-full relative z-10">
          {/* Header skeleton */}
          <header className="text-center mb-10 sm:mb-14">
            {/* Logo placeholder */}
            <div className="w-28 h-28 sm:w-36 sm:h-36 mx-auto mb-4 rounded-full bg-white/10 animate-pulse" />

            {/* Subtitle placeholder */}
            <div className="h-4 w-40 mx-auto bg-white/15 rounded animate-pulse mb-3" />

            {/* Title placeholder */}
            <div className="h-12 sm:h-14 w-64 sm:w-80 mx-auto bg-white/20 rounded animate-pulse mb-5" />

            {/* Description placeholder */}
            <div className="h-5 w-72 sm:w-96 mx-auto bg-white/10 rounded animate-pulse" />
          </header>

          {/* Cards skeleton */}
          <div className="grid md:grid-cols-2 gap-5 sm:gap-8 max-w-3xl mx-auto px-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>

          {/* Footer skeleton */}
          <div className="text-center mt-10 sm:mt-14">
            <div className="h-4 w-48 mx-auto bg-white/10 rounded animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Parent Portal Home Skeleton
 * Matches ParentHomePage structure
 */
export function ParentHomeSkeleton() {
  return (
    <div className="min-h-screen bg-[#1A254F] p-4 pb-24">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="h-4 w-24 bg-white/15 rounded animate-pulse mb-2" />
          <div className="h-7 w-40 bg-white/20 rounded animate-pulse" />
        </div>
        <div className="w-12 h-12 rounded-full bg-white/15 animate-pulse" />
      </div>

      {/* Student card skeleton */}
      <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-5 mb-4">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 rounded-2xl bg-white/20 animate-pulse" />
          <div className="flex-1">
            <div className="h-6 w-32 bg-white/20 rounded animate-pulse mb-2" />
            <div className="h-4 w-24 bg-white/15 rounded animate-pulse" />
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 p-3">
            <div className="h-3 w-16 bg-white/15 rounded animate-pulse mb-2" />
            <div className="h-6 w-12 bg-white/20 rounded animate-pulse" />
          </div>
          <div className="rounded-xl bg-white/10 p-3">
            <div className="h-3 w-16 bg-white/15 rounded animate-pulse mb-2" />
            <div className="h-6 w-20 bg-white/20 rounded animate-pulse" />
          </div>
        </div>
      </div>

      {/* Homework widget skeleton */}
      <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-5 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-28 bg-white/20 rounded animate-pulse" />
          <div className="h-8 w-20 bg-white/15 rounded-full animate-pulse" />
        </div>
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white/5">
              <div className="w-10 h-10 rounded-lg bg-white/15 animate-pulse" />
              <div className="flex-1">
                <div className="h-4 w-24 bg-white/15 rounded animate-pulse mb-1" />
                <div className="h-3 w-16 bg-white/10 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Events skeleton */}
      <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-5">
        <div className="h-5 w-32 bg-white/20 rounded animate-pulse mb-4" />
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="flex gap-3 p-3 rounded-xl bg-white/5">
              <div className="w-12 h-12 rounded-xl bg-white/15 animate-pulse" />
              <div className="flex-1">
                <div className="h-4 w-32 bg-white/15 rounded animate-pulse mb-2" />
                <div className="h-3 w-20 bg-white/10 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Dashboard Skeleton for admin/teacher view
 */
export function DashboardSkeleton() {
  return (
    <div className="p-6 space-y-6 bg-cream-50 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="h-8 w-48 bg-gray-200 rounded animate-pulse mb-2" />
          <div className="h-4 w-32 bg-gray-100 rounded animate-pulse" />
        </div>
        <div className="h-10 w-32 bg-gray-200 rounded-lg animate-pulse" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-xl p-5 border border-cream-400">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-gray-100 animate-pulse" />
              <div>
                <div className="h-3 w-16 bg-gray-100 rounded animate-pulse mb-2" />
                <div className="h-7 w-12 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main content area */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 border border-cream-400">
          <div className="h-6 w-32 bg-gray-200 rounded animate-pulse mb-4" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-gray-50 rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-cream-400">
          <div className="h-6 w-28 bg-gray-200 rounded animate-pulse mb-4" />
          <div className="h-64 bg-gray-50 rounded-lg animate-pulse" />
        </div>
      </div>
    </div>
  )
}

export default Skeleton
