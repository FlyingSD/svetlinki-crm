import { useState, useEffect } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { FeatureName, RoleFeaturePermissions, UserRole } from '@/types'

/**
 * Default feature permissions
 * These are used when settings don't exist in database yet
 */
const DEFAULT_PERMISSIONS: RoleFeaturePermissions = {
  teacher: {
    dashboard: true,
    students: true,
    groups: true, // Teachers see their groups
    homework: true,
    parents: true,
    payments: true,
    expenses: false, // Only admins - financial data is confidential
    inventory: true, // Teachers can access inventory (they sell to students)
    attendance: true,
    events: true,
    discounts: true, // Teachers can manage discounts (they create them in StudentModal)
    reports: false, // Only admins by default
    errors: true,
    'my-children': false, // Not applicable for teachers
    'game-center': true, // Teachers can verify homework and manage tokens
  },
  parent: {
    dashboard: true, // Parent dashboard
    students: false, // Parents don't manage all students
    groups: false, // Parents see groups in my-children
    homework: false, // Parents see homework in my-children
    parents: false, // Parents don't manage other parents
    payments: true, // Parents see their payments
    expenses: false, // Parents don't see expenses
    inventory: false, // Parents don't manage inventory
    attendance: false, // Parents see attendance in my-children
    events: true, // Parents can see events
    discounts: false, // Parents don't manage discounts
    reports: false, // Parents don't see financial reports
    errors: false, // Parents don't see error dashboard
    'my-children': true, // Main page for parents
    'game-center': false, // Parents see gamification in my-children detail view
  },
}

/**
 * Hook to check if a feature is enabled for current user's role
 */
export function useFeaturePermissions() {
  const [permissions, setPermissions] = useState<RoleFeaturePermissions>(DEFAULT_PERMISSIONS)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 🔥 REALTIME LISTENER: Automatically updates when permissions change in Firestore
    const docRef = doc(db, 'settings', 'system')

    const unsubscribe = onSnapshot(
      docRef,
      (docSnap) => {
        if (docSnap?.exists()) {
          const data = docSnap?.data()
          if (data?.featurePermissions) {
            // Merge with defaults to ensure new features are included
            const mergedPermissions: RoleFeaturePermissions = {
              teacher: {
                ...DEFAULT_PERMISSIONS.teacher,
                ...(data.featurePermissions?.teacher || {}),
              },
              parent: {
                ...DEFAULT_PERMISSIONS.parent,
                ...(data.featurePermissions?.parent || {}),
              },
            }
            setPermissions(mergedPermissions)
          }
        }
        setLoading(false)
      },
      (error) => {
        console.error('Error listening to feature permissions:', error)
        // Keep default permissions on error
        setLoading(false)
      }
    )

    // Cleanup listener on unmount
    return () => unsubscribe()
  }, [])

  const loadPermissions = async () => {
    // This function is kept for manual reload if needed
    try {
      const docRef = doc(db, 'settings', 'system')
      const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap?.exists()) {
          const data = docSnap?.data()
          if (data?.featurePermissions) {
            setPermissions(data?.featurePermissions as RoleFeaturePermissions)
          }
        }
      })
      return unsubscribe
    } catch (error) {
      console.error('Error loading feature permissions:', error)
    }
  }

  /**
   * Check if a feature is enabled for a specific role
   */
  const hasFeatureAccess = (feature: FeatureName, role: UserRole): boolean => {
    // Admins always have access to everything
    if (role === 'admin') {
      return true
    }

    // Check role-specific permissions
    if (role === 'teacher' || role === 'parent') {
      return permissions[role][feature] ?? false
    }

    return false
  }

  /**
   * Get all enabled features for a role
   */
  const getEnabledFeatures = (role: UserRole): FeatureName[] => {
    if (role === 'admin') {
      // Admins have access to all features
      return Object.keys(DEFAULT_PERMISSIONS?.teacher) as FeatureName[]
    }

    if (role === 'teacher' || role === 'parent') {
      return Object.entries(permissions[role])
        .filter(([_, enabled]) => enabled)
        .map(([feature]) => feature as FeatureName)
    }

    return []
  }

  return {
    permissions,
    loading,
    hasFeatureAccess,
    getEnabledFeatures,
    reload: loadPermissions,
  }
}
