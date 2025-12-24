/**
 * useActivityLogs Hook - Advanced audit log retrieval with filtering
 *
 * @description Provides real-time access to activity logs with advanced filtering capabilities.
 * Supports filtering by date range, user, action, entity, severity, and search term.
 *
 * @security Only accessible to admin users (enforced by Firestore rules)
 */

import { useEffect, useState } from 'react'
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Query,
  Timestamp,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import type { ActivityLog, AuditLogFilters } from '@/types'
import toast from 'react-hot-toast'

/**
 * Hook to get activity logs with advanced filtering
 *
 * @param filters - Optional filters to apply to the query
 * @param pageSize - Number of logs to fetch per page (default: 50)
 * @returns Object containing logs, loading state, error, total count, and refresh function
 *
 * @example
 * ```tsx
 * function AuditLogTab() {
 *   const [filters, setFilters] = useState<AuditLogFilters>({})
 *   const { logs, loading, error, totalCount, refresh } = useActivityLogs(filters)
 *
 *   if (loading) return <Spinner />
 *   if (error) return <Error message={error.message} />
 *
 *   return (
 *     <>
 *       <p>Showing {logs.length} of {totalCount} logs</p>
 *       {logs.map(log => <LogRow key={log.id} {...log} />)}
 *     </>
 *   )
 * }
 * ```
 */
export function useActivityLogs(filters?: AuditLogFilters, pageSize = 50) {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [totalCount, setTotalCount] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)

  // Refresh function to manually reload logs
  const refresh = () => setRefreshKey((prev) => prev + 1)

  useEffect(() => {
    setLoading(true)

    try {
      // Build base query
      let q: Query = collection(db, COLLECTIONS.ACTIVITY_LOG)

      // Apply filters
      const constraints: any[] = []

      // Filter by action
      if (filters?.action) {
        constraints.push(where('action', '==', filters.action))
      }

      // Filter by entity
      if (filters?.entity) {
        constraints.push(where('entity', '==', filters.entity))
      }

      // Filter by userId
      if (filters?.userId) {
        constraints.push(where('userId', '==', filters.userId))
      }

      // Filter by severity
      if (filters?.severity) {
        constraints.push(where('severity', '==', filters.severity))
      }

      // Filter by date range
      if (filters?.dateFrom) {
        const fromTimestamp =
          filters.dateFrom instanceof Date
            ? Timestamp.fromDate(filters.dateFrom)
            : filters.dateFrom
        constraints.push(where('timestamp', '>=', fromTimestamp))
      }

      if (filters?.dateTo) {
        const toTimestamp =
          filters.dateTo instanceof Date ? Timestamp.fromDate(filters.dateTo) : filters.dateTo
        constraints.push(where('timestamp', '<=', toTimestamp))
      }

      // Order by timestamp (newest first)
      constraints.push(orderBy('timestamp', 'desc'))

      // Limit results
      constraints.push(limit(pageSize))

      // Build final query
      q = query(q, ...constraints)

      // Set up real-time listener
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          let logsData: ActivityLog[] = []

          snapshot.forEach((doc) => {
            logsData.push({
              id: doc.id,
              ...doc.data(),
            } as ActivityLog)
          })

          // Client-side search filtering (since Firestore doesn't support text search)
          if (filters?.searchTerm && filters.searchTerm.trim()) {
            const searchLower = filters.searchTerm.toLowerCase()
            logsData = logsData.filter((log) => log.description.toLowerCase().includes(searchLower))
          }

          setLogs(logsData)
          setTotalCount(logsData.length)
          setLoading(false)
          setError(null)
        },
        (err) => {
          console.error('Error fetching activity logs:', err)
          setError(err as Error)
          setLoading(false)
          toast.error('Failed to load activity logs')
        }
      )

      return () => unsubscribe()
    } catch (err) {
      console.error('Error setting up activity logs query:', err)
      setError(err as Error)
      setLoading(false)
      toast.error('Failed to set up activity logs query')
    }
  }, [
    filters?.action,
    filters?.entity,
    filters?.userId,
    filters?.severity,
    filters?.dateFrom,
    filters?.dateTo,
    filters?.searchTerm,
    pageSize,
    refreshKey,
  ])

  return { logs, loading, error, totalCount, refresh }
}

/**
 * Hook to get all unique users from activity logs (for filter dropdown)
 *
 * @returns Object containing unique users and loading state
 *
 * @example
 * ```tsx
 * function UserFilter() {
 *   const { users, loading } = useActivityLogUsers()
 *
 *   return (
 *     <select>
 *       <option value="">All Users</option>
 *       {users.map(user => (
 *         <option key={user.userId} value={user.userId}>
 *           {user.userName}
 *         </option>
 *       ))}
 *     </select>
 *   )
 * }
 * ```
 */
export function useActivityLogUsers() {
  const [users, setUsers] = useState<Array<{ userId: string; userName: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(collection(db, COLLECTIONS.ACTIVITY_LOG), orderBy('timestamp', 'desc'))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const userMap = new Map<string, string>()

        snapshot.forEach((doc) => {
          const data = doc.data()
          if (data.userId && data.userName) {
            userMap.set(data.userId, data.userName)
          }
        })

        const uniqueUsers = Array.from(userMap.entries()).map(([userId, userName]) => ({
          userId,
          userName,
        }))

        setUsers(uniqueUsers)
        setLoading(false)
      },
      (err) => {
        console.error('Error fetching activity log users:', err)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  return { users, loading }
}

/**
 * Hook to get activity logs count by entity (for dashboard stats)
 *
 * @returns Object containing entity counts and loading state
 *
 * @example
 * ```tsx
 * function AuditStats() {
 *   const { counts, loading } = useActivityLogCounts()
 *
 *   return (
 *     <div>
 *       <p>Students: {counts.student || 0}</p>
 *       <p>Payments: {counts.payment || 0}</p>
 *     </div>
 *   )
 * }
 * ```
 */
export function useActivityLogCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(collection(db, COLLECTIONS.ACTIVITY_LOG))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const entityCounts: Record<string, number> = {}

        snapshot.forEach((doc) => {
          const data = doc.data()
          const entity = data.entity
          entityCounts[entity] = (entityCounts[entity] || 0) + 1
        })

        setCounts(entityCounts)
        setLoading(false)
      },
      (err) => {
        console.error('Error fetching activity log counts:', err)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  return { counts, loading }
}
