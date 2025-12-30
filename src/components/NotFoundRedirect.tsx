/**
 * NotFoundRedirect Component
 * Role-aware 404 redirect for PWA
 * Redirects users to appropriate page based on their role
 */

import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

export default function NotFoundRedirect() {
  const { user, isParent, isTeacher, isAdmin } = useAuth()

  // Not logged in -> landing page
  if (!user) {
    return <Navigate to="/" replace />
  }

  // Parent -> parent portal
  if (isParent) {
    return <Navigate to="/parent" replace />
  }

  // Teacher or Admin -> dashboard
  if (isTeacher || isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  // Fallback -> landing page
  return <Navigate to="/" replace />
}
