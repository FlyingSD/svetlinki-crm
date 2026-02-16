/**
 * Parent Portal Prefetch Utilities
 *
 * Preloads JS chunks and prefetches children data during auth
 * to eliminate loading flash when entering Parent Portal.
 *
 * @module parentPrefetch
 */

import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { COLLECTIONS } from '@/lib/collections'
import { Student } from '@/types'

// Module-level cache for prefetched children
let cachedChildren: Student[] | null = null
let cacheTimestamp: number = 0
const CACHE_TTL = 30 * 60 * 1000 // 30 minutes (matches existing refresh cycle)

/**
 * Preload Parent Portal JS chunks
 * Called during auth to have chunks ready when navigating to /parent
 */
export function preloadParentChunks(): void {
  // Fire and forget - these will be cached by browser
  import('@/components/parent/ParentLayout')
  import('@/pages/parent/ParentHomePage')
}

/**
 * Prefetch children data for parent user
 * Uses getDocs (one-time fetch) instead of onSnapshot for prefetch
 * Queries by parentIds to match Firestore security rules
 *
 * @param uid - The parent user's UID
 * @returns Promise<Student[]> - Fetched and cached students
 */
export async function prefetchChildrenData(uid: string): Promise<Student[]> {
  if (!uid) {
    return []
  }

  try {
    const q = query(collection(db, COLLECTIONS.STUDENTS), where('parentIds', 'array-contains', uid))
    const snapshot = await getDocs(q)
    const allStudents: Student[] = []

    snapshot.forEach((doc) => {
      const data = doc.data()
      // Filter out soft-deleted students
      if (!data?.isDeleted) {
        // Handle groups migration (same as useStudents.ts)
        const groups =
          data.groups && Array.isArray(data.groups) && data.groups.length > 0
            ? data.groups
            : data.group && typeof data.group === 'string'
              ? [data.group]
              : []

        allStudents.push({
          id: doc.id,
          ...data,
          groups,
        } as Student)
      }
    })

    // Store in cache
    cachedChildren = allStudents
    cacheTimestamp = Date.now()

    return allStudents
  } catch (error) {
    console.warn('[parentPrefetch] Failed to prefetch children:', error)
    return []
  }
}

/**
 * Get cached children data
 * Used by useStudents to skip loading if data is already cached
 *
 * @returns Cached students array or null if cache is empty/expired
 */
export function getCachedChildren(): Student[] | null {
  if (cachedChildren && Date.now() - cacheTimestamp < CACHE_TTL) {
    return cachedChildren
  }
  return null
}

/**
 * Check if cache is valid
 */
export function isCacheValid(): boolean {
  return cachedChildren !== null && Date.now() - cacheTimestamp < CACHE_TTL
}

/**
 * Clear children cache
 * Called on logout to prevent data leakage between users
 */
export function clearChildrenCache(): void {
  cachedChildren = null
  cacheTimestamp = 0
}

/**
 * Update cache with new data
 * Called by useStudents when onSnapshot receives updates
 */
export function updateChildrenCache(students: Student[]): void {
  cachedChildren = students
  cacheTimestamp = Date.now()
}
