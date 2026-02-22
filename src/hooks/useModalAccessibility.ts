/**
 * useModalAccessibility - Лек hook за accessibility на модали
 *
 * Добавя WCAG 2.1 Level AA compliance без да пипа визуалния код:
 * - ESC key затваря модала
 * - Focus trap (Tab циклира вътре в модала)
 * - Focus return (връща фокус към trigger елемента при затваряне)
 * - Body scroll lock (предотвратява scroll на body когато модалът е отворен)
 *
 * @example
 * ```tsx
 * function MyModal({ isOpen, onClose }) {
 *   const { modalRef } = useModalAccessibility({
 *     isOpen,
 *     onClose,
 *   })
 *
 *   return (
 *     <div ref={modalRef} role="dialog" aria-modal="true">
 *       {content}
 *     </div>
 *   )
 * }
 * ```
 */

import { useEffect, useRef, useCallback } from 'react'

interface UseModalAccessibilityOptions {
  /** Дали модалът е отворен */
  isOpen: boolean

  /** Callback за затваряне на модала */
  onClose: () => void

  /** Дали ESC key затваря модала (default: true) */
  closeOnEscape?: boolean

  /** Дали да заключи body scroll (default: true) */
  lockBodyScroll?: boolean
}

interface UseModalAccessibilityReturn {
  /** Ref за modal container-а - закачи го на главния div на модала */
  modalRef: React.RefObject<HTMLDivElement>
}

export function useModalAccessibility({
  isOpen,
  onClose,
  closeOnEscape = true,
  lockBodyScroll = true,
}: UseModalAccessibilityOptions): UseModalAccessibilityReturn {
  const modalRef = useRef<HTMLDivElement>(null)
  const previousActiveElement = useRef<HTMLElement | null>(null)

  // ==========================================================================
  // Focus Management - запазва и връща фокус
  // ==========================================================================
  useEffect(() => {
    if (!isOpen) {
      return
    }

    // Запазваме текущо фокусирания елемент
    previousActiveElement.current = document.activeElement as HTMLElement

    // Фокусираме модала
    // Използваме setTimeout за да сме сигурни че DOM е готов
    const timeoutId = setTimeout(() => {
      modalRef.current?.focus()
    }, 0)

    return () => {
      clearTimeout(timeoutId)
      // Връщаме фокуса към предишния елемент при затваряне
      previousActiveElement.current?.focus()
    }
  }, [isOpen])

  // ==========================================================================
  // Body Scroll Lock
  // ==========================================================================
  useEffect(() => {
    if (!isOpen || !lockBodyScroll) {
      return
    }

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [isOpen, lockBodyScroll])

  // ==========================================================================
  // Keyboard Handling - ESC и Focus Trap
  // ==========================================================================
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // ESC затваря модала
      if (closeOnEscape && event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      // Focus trap - Tab циклира вътре в модала
      if (event.key === 'Tab' && modalRef.current) {
        const focusableSelectors = [
          'button:not([disabled])',
          'input:not([disabled])',
          'select:not([disabled])',
          'textarea:not([disabled])',
          'a[href]',
          '[tabindex]:not([tabindex="-1"])',
        ].join(', ')

        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(focusableSelectors)

        if (focusableElements.length === 0) {
          return
        }

        const firstElement = focusableElements[0]
        const lastElement = focusableElements[focusableElements.length - 1]

        // Shift+Tab от първия елемент -> отиваме на последния
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault()
          lastElement.focus()
          return
        }

        // Tab от последния елемент -> отиваме на първия
        if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault()
          firstElement.focus()
        }
      }
    },
    [closeOnEscape, onClose]
  )

  useEffect(() => {
    if (!isOpen) {
      return
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, handleKeyDown])

  return { modalRef }
}

export default useModalAccessibility
