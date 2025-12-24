import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { UserRole } from '@/types'

interface ViewAsState {
  viewAsRole: UserRole | null
  setViewAsRole: (role: UserRole | null) => void
  isViewingAs: () => boolean
  getEffectiveRole: (actualRole: UserRole) => UserRole
}

/**
 * Hook for "View As" functionality
 * Allows admins to switch between role views without impersonating specific users
 *
 * @example
 * const { viewAsRole, setViewAsRole, isViewingAs, getEffectiveRole } = useViewAs()
 *
 * // Admin switches to parent view
 * setViewAsRole('parent')
 *
 * // Get effective role for current user
 * const effectiveRole = getEffectiveRole(userData.role)
 */
export const useViewAs = create<ViewAsState>()(
  persist(
    (set, get) => ({
      viewAsRole: null,

      setViewAsRole: (role: UserRole | null) => {
        set({ viewAsRole: role })
      },

      isViewingAs: () => {
        return get().viewAsRole !== null
      },

      getEffectiveRole: (actualRole: UserRole) => {
        const { viewAsRole } = get()

        // Only admins can use "View As" functionality
        if (actualRole !== 'admin') {
          return actualRole
        }

        // Return the view-as role if set, otherwise return actual role
        return viewAsRole || actualRole
      },
    }),
    {
      name: 'view-as-storage',
    }
  )
)
