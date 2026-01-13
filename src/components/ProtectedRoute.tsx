/**
 * ProtectedRoute Component
 * Protects routes based on authentication and user roles
 * Redirects to appropriate login page if not authenticated
 */

import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useViewAs } from '@/hooks/useViewAs'
import { useFeaturePermissions } from '@/hooks/useFeaturePermissions'
import { UserRole, FeatureName } from '@/types'
import { ParentHomeSkeleton } from '@/components/ui/Skeleton'

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: UserRole[] // If not specified, any authenticated user can access
  redirectTo?: string // Custom redirect path
}

export function ProtectedRoute({ children, allowedRoles, redirectTo }: ProtectedRouteProps) {
  const { user, userData, loading, userDataLoading } = useAuth()
  const { getEffectiveRole } = useViewAs()
  const location = useLocation()

  // Detect parent portal route for theme-appropriate loading
  const isParentRoute = location.pathname.startsWith('/parent')

  // Show loading state while checking authentication and user data
  // 🔧 FIX: Also check userDataLoading to prevent race condition where
  // userData is null (defaults to 'parent' role) before Firestore fetch completes
  if (loading || userDataLoading) {
    // Use dark theme for parent portal
    if (isParentRoute) {
      return <ParentHomeSkeleton />
    }
    // Light theme for admin/teacher
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // Not authenticated - redirect to landing page
  if (!user || !userData) {
    return <Navigate to={redirectTo || '/'} replace />
  }

  // Get effective role (considers "View As" mode for admins)
  const actualRole = userData?.role || 'parent'
  const effectiveRole = getEffectiveRole(actualRole)

  // Check role-based access using effective role
  if (allowedRoles && !allowedRoles?.includes(effectiveRole)) {
    // Show access denied message instead of redirect
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Няма достъп</h2>
          <p className="text-gray-600 mb-4">
            Нямате необходимите права за достъп до тази страница.
          </p>
          <p className="text-sm text-gray-500">
            Текуща роля: <span className="font-semibold">{effectiveRole}</span>
            <br />
            Изисква се: <span className="font-semibold">{allowedRoles.join(', ')}</span>
          </p>
        </div>
      </div>
    )
  }

  // Authenticated and authorized - render children
  return <>{children}</>
}

// ========================================
// Feature-based Protected Route
// ========================================

interface FeatureProtectedRouteProps {
  children: React.ReactNode
  feature: FeatureName
}

/**
 * FeatureProtectedRoute - Protects routes based on dynamic feature permissions
 *
 * Unlike ProtectedRoute which uses hardcoded allowedRoles,
 * this component checks the feature permissions from Firestore settings.
 * This allows admins to dynamically grant/revoke access to features for teachers and parents.
 *
 * @example
 * ```tsx
 * <FeatureProtectedRoute feature="inventory">
 *   <InventoryPage />
 * </FeatureProtectedRoute>
 * ```
 */
export function FeatureProtectedRoute({ children, feature }: FeatureProtectedRouteProps) {
  const { user, userData, loading: authLoading, userDataLoading } = useAuth()
  const { getEffectiveRole } = useViewAs()
  const { hasFeatureAccess, loading: permissionsLoading } = useFeaturePermissions()

  // Show loading state while checking authentication, user data, and permissions
  // 🔧 FIX: Also check userDataLoading to prevent race condition where
  // userData is null (defaults to 'parent' role) before Firestore fetch completes
  if (authLoading || userDataLoading || permissionsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Зареждане...</p>
        </div>
      </div>
    )
  }

  // Not authenticated - redirect to landing page
  if (!user || !userData) {
    return <Navigate to="/" replace />
  }

  // Get effective role (considers "View As" mode for admins)
  const actualRole = userData?.role || 'parent'
  const effectiveRole = getEffectiveRole(actualRole)

  // Check feature access based on effective role and dynamic permissions
  const hasAccess = hasFeatureAccess(feature, effectiveRole)

  if (!hasAccess) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-orange-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 0h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Функцията е деактивирана</h2>
          <p className="text-gray-600 mb-4">
            Нямате достъп до тази функция с вашата текуща роля.
          </p>
          <p className="text-sm text-gray-500 mb-4">
            Текуща роля: <span className="font-semibold capitalize">{effectiveRole}</span>
            <br />
            Функция: <span className="font-semibold">{feature}</span>
          </p>
          {actualRole === 'admin' && effectiveRole !== 'admin' && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              💡 Гледате като <strong>{effectiveRole}</strong>. Превключете обратно на администратор за пълен достъп.
            </div>
          )}
          {effectiveRole !== 'admin' && (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
              Ако смятате, че трябва да имате достъп, свържете се с администратор.
            </div>
          )}
        </div>
      </div>
    )
  }

  // User has access - render children
  return <>{children}</>
}
