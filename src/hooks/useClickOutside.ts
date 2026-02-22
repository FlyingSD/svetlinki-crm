import { useEffect, useRef, RefObject } from 'react'

/**
 * Hook that detects clicks outside of the specified element
 * and calls the provided callback function.
 *
 * @param callback - Function to call when clicking outside
 * @param enabled - Whether the hook is active (default: true)
 * @returns RefObject to attach to the element you want to detect clicks outside of
 *
 * @example
 * ```tsx
 * function Dropdown() {
 *   const [isOpen, setIsOpen] = useState(false)
 *   const dropdownRef = useClickOutside(() => setIsOpen(false), isOpen)
 *
 *   return (
 *     <div ref={dropdownRef}>
 *       <button onClick={() => setIsOpen(!isOpen)}>Toggle</button>
 *       {isOpen && <div className="dropdown-menu">...</div>}
 *     </div>
 *   )
 * }
 * ```
 */
export function useClickOutside<T extends HTMLElement = HTMLElement>(
  callback: () => void,
  enabled: boolean = true
): RefObject<T> {
  const ref = useRef<T>(null)

  useEffect(() => {
    if (!enabled) {
      return
    }

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        callback()
      }
    }

    // Use mousedown instead of click for better UX (closes immediately on press)
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [callback, enabled])

  return ref
}

/**
 * Hook that detects Escape key press and calls the provided callback.
 * Useful for closing modals/dropdowns with keyboard.
 *
 * @param callback - Function to call when Escape is pressed
 * @param enabled - Whether the hook is active (default: true)
 *
 * @example
 * ```tsx
 * function Modal({ onClose }) {
 *   useEscapeKey(onClose, true)
 *   return <div>...</div>
 * }
 * ```
 */
export function useEscapeKey(callback: () => void, enabled: boolean = true): void {
  useEffect(() => {
    if (!enabled) {
      return
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        callback()
      }
    }

    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('keydown', handleEscape)
    }
  }, [callback, enabled])
}

/**
 * Combined hook for both click outside and escape key.
 * Perfect for dropdown menus and popups.
 *
 * @param callback - Function to call when clicking outside or pressing Escape
 * @param enabled - Whether the hooks are active (default: true)
 * @returns RefObject to attach to the element
 *
 * @example
 * ```tsx
 * function Dropdown() {
 *   const [isOpen, setIsOpen] = useState(false)
 *   const dropdownRef = useClickOutsideOrEscape(() => setIsOpen(false), isOpen)
 *
 *   return (
 *     <div ref={dropdownRef}>
 *       <button onClick={() => setIsOpen(!isOpen)}>Toggle</button>
 *       {isOpen && <div className="dropdown-menu">...</div>}
 *     </div>
 *   )
 * }
 * ```
 */
export function useClickOutsideOrEscape<T extends HTMLElement = HTMLElement>(
  callback: () => void,
  enabled: boolean = true
): RefObject<T> {
  const ref = useClickOutside<T>(callback, enabled)
  useEscapeKey(callback, enabled)
  return ref
}

export default useClickOutside
