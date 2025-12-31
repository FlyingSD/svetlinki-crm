import { AlertTriangle, LogOut } from 'lucide-react'
import { useImpersonateStatus, useExitImpersonate } from '@/hooks/useUsers'
import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'

/**
 * Banner shown when admin is impersonating another user
 *
 * Features:
 * - Shows which user is being impersonated
 * - Displays warning message
 * - Exit button to return to admin account
 * - Sticky at top of page
 *
 * Usage:
 * ```tsx
 * // In your main layout (e.g., App.tsx or Layout.tsx)
 * <ExitImpersonateBanner />
 * ```
 */
export default function ExitImpersonateBanner() {
  const { isImpersonating, impersonatingUserId } = useImpersonateStatus()
  const exitImpersonate = useExitImpersonate()
  const [impersonatedUserName, setImpersonatedUserName] = useState<string>('')

  // Fetch impersonated user's name
  useEffect(() => {
    const fetchUserName = async () => {
      if (impersonatingUserId) {
        try {
          const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, impersonatingUserId))
          if (userDoc.exists()) {
            setImpersonatedUserName(userDoc.data().name || 'Unknown User')
          }
        } catch (error) {
          console.error('Error fetching impersonated user:', error)
        }
      }
    }

    void fetchUserName()
  }, [impersonatingUserId])

  if (!isImpersonating) {
    return null
  }

  return (
    <div className="sticky top-0 z-50 bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          {/* Warning Icon + Message */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg animate-pulse">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm md:text-base">
                Viewing as: {impersonatedUserName || 'Loading...'}
              </p>
              <p className="text-xs text-white/90">
                You are currently viewing the app as this user
              </p>
            </div>
          </div>

          {/* Exit Button */}
          <button
            onClick={() => exitImpersonate.mutate()}
            disabled={exitImpersonate.isPending}
            className="btn btn-sm bg-white text-red-600 hover:bg-red-50 border-none shadow-md"
          >
            <LogOut className="w-4 h-4" />
            Exit Impersonate
          </button>
        </div>
      </div>
    </div>
  )
}
