/**
 * 📱 Mobile Modal Component (Bottom Sheet)
 *
 * A mobile-first modal that slides up from the bottom
 * with swipe-to-dismiss functionality
 *
 * Features:
 * - Slides up from bottom on mobile
 * - Swipe down to dismiss
 * - Drag handle indicator
 * - Haptic feedback
 * - Keyboard accessible (Escape to close)
 * - Falls back to centered modal on desktop
 *
 * @module components/MobileModal
 */

import { useState, useRef, useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { triggerHaptic } from '@/utils/touchGestures'

interface MobileModalProps {
  /** Modal visibility */
  isOpen: boolean
  /** Close callback */
  onClose: () => void
  /** Modal title */
  title?: string
  /** Modal content */
  children: ReactNode
  /** Show close button */
  showCloseButton?: boolean
  /** Enable swipe to dismiss */
  enableSwipeToDismiss?: boolean
  /** Swipe threshold to dismiss (px) */
  dismissThreshold?: number
  /** Full height modal (mobile) */
  fullHeight?: boolean
  /** Custom class name */
  className?: string
}

/**
 * Mobile-optimized modal with bottom sheet behavior
 *
 * @example
 * <MobileModal
 *   isOpen={showModal}
 *   onClose={() => setShowModal(false)}
 *   title="Edit Student"
 * >
 *   <form>...</form>
 * </MobileModal>
 */
export default function MobileModal({
  isOpen,
  onClose,
  title,
  children,
  showCloseButton = true,
  enableSwipeToDismiss = true,
  dismissThreshold = 100,
  fullHeight = false,
  className = '',
}: MobileModalProps) {
  const [dragY, setDragY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isClosing, setIsClosing] = useState(false)

  const startY = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  const handleClose = () => {
    triggerHaptic('light')
    setIsClosing(true)
    setTimeout(() => {
      onClose()
      setIsClosing(false)
      setDragY(0)
    }, 200)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!enableSwipeToDismiss) {
      return
    }

    // Only allow drag from top area (drag handle)
    const target = e.target as HTMLElement
    const isDragHandle = target.closest('[data-drag-handle]')

    if (isDragHandle || containerRef.current?.scrollTop === 0) {
      startY.current = e.touches[0].clientY
      setIsDragging(true)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!enableSwipeToDismiss || !isDragging) {
      return
    }

    const currentY = e.touches[0].clientY
    const diff = currentY - startY.current

    // Only allow dragging down
    if (diff > 0) {
      setDragY(diff)

      // Haptic feedback at threshold
      if (diff >= dismissThreshold) {
        triggerHaptic('light')
      }
    }
  }

  const handleTouchEnd = () => {
    if (!enableSwipeToDismiss || !isDragging) {
      return
    }

    setIsDragging(false)

    if (dragY >= dismissThreshold) {
      // Dismiss
      handleClose()
    } else {
      // Snap back
      setDragY(0)
    }
  }

  if (!isOpen && !isClosing) {
    return null
  }

  const translateY = isClosing ? '100%' : `${dragY}px`
  const opacity = isClosing ? 0 : Math.max(0.5, 1 - dragY / 300)

  return (
    <div className="fixed inset-0 z-50 lg:flex lg:items-center lg:justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 transition-opacity duration-200"
        style={{ opacity }}
        onClick={handleClose}
      />

      {/* Modal container */}
      <div
        ref={containerRef}
        className={`
          absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl
          lg:relative lg:rounded-2xl lg:max-w-lg lg:w-full lg:mx-4
          transition-transform duration-200 ease-out
          ${fullHeight ? 'h-[90dvh]' : 'max-h-[90dvh]'}
          ${isDragging ? 'transition-none' : ''}
          ${className}
        `}
        style={{
          transform: `translateY(${translateY})`,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle (mobile only) */}
        <div
          data-drag-handle
          className="lg:hidden flex justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing"
        >
          <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
        </div>

        {/* Header */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            {title && <h2 className="text-lg font-semibold text-gray-900">{title}</h2>}
            {showCloseButton && (
              <button
                onClick={handleClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors -mr-2"
                aria-label="Затвори"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="overflow-y-auto overscroll-contain max-h-[calc(90dvh-120px)]">
          {children}
        </div>
      </div>
    </div>
  )
}
