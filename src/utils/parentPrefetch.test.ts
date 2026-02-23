import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  prefetchChildrenData,
  getCachedChildren,
  isCacheValid,
  clearChildrenCache,
  updateChildrenCache,
} from './parentPrefetch'

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
}))

vi.mock('@/lib/collections', () => ({
  COLLECTIONS: { STUDENTS: 'students' },
}))

const mockGetDocs = vi.fn()
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  getDocs: (...args: any[]) => mockGetDocs(...args),
}))

describe('parentPrefetch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearChildrenCache()
  })

  // ── Cache Functions ──

  describe('getCachedChildren', () => {
    it('returns null when cache is empty', () => {
      expect(getCachedChildren()).toBeNull()
    })

    it('returns cached data after updateChildrenCache', () => {
      const students = [
        { id: 's1', name: 'Student 1' },
        { id: 's2', name: 'Student 2' },
      ] as any[]

      updateChildrenCache(students)
      expect(getCachedChildren()).toEqual(students)
    })
  })

  describe('updateChildrenCache', () => {
    it('stores students and makes them accessible via getCachedChildren', () => {
      const students = [{ id: 's1', name: 'Test' }] as any[]
      updateChildrenCache(students)

      const cached = getCachedChildren()
      expect(cached).toEqual(students)
      expect(cached).toHaveLength(1)
    })

    it('overwrites previous cache', () => {
      updateChildrenCache([{ id: 's1' }] as any[])
      updateChildrenCache([{ id: 's2' }, { id: 's3' }] as any[])

      const cached = getCachedChildren()
      expect(cached).toHaveLength(2)
      expect(cached![0].id).toBe('s2')
    })
  })

  describe('isCacheValid', () => {
    it('returns false when cache is empty', () => {
      expect(isCacheValid()).toBe(false)
    })

    it('returns true right after update', () => {
      updateChildrenCache([{ id: 's1' }] as any[])
      expect(isCacheValid()).toBe(true)
    })

    it('returns false after TTL expires (30 min)', () => {
      updateChildrenCache([{ id: 's1' }] as any[])

      // Advance time past 30 min TTL
      vi.useFakeTimers()
      vi.advanceTimersByTime(31 * 60 * 1000)

      expect(isCacheValid()).toBe(false)
      expect(getCachedChildren()).toBeNull()

      vi.useRealTimers()
    })
  })

  describe('clearChildrenCache', () => {
    it('clears the cache (logout security)', () => {
      updateChildrenCache([{ id: 's1' }] as any[])
      expect(getCachedChildren()).not.toBeNull()

      clearChildrenCache()
      expect(getCachedChildren()).toBeNull()
      expect(isCacheValid()).toBe(false)
    })
  })

  // ── prefetchChildrenData ──

  describe('prefetchChildrenData', () => {
    it('returns empty array for empty uid', async () => {
      const result = await prefetchChildrenData('')
      expect(result).toEqual([])
      expect(mockGetDocs).not.toHaveBeenCalled()
    })

    it('filters out isDeleted students', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({ id: 's1', data: () => ({ name: 'Active', isDeleted: false, groups: ['A'] }) })
          cb({ id: 's2', data: () => ({ name: 'Deleted', isDeleted: true, groups: ['A'] }) })
        },
      })

      const result = await prefetchChildrenData('parent-uid')
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe('s1')
    })

    it('migrates group string to groups array', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({
            id: 's1',
            data: () => ({ name: 'Student', group: 'Group A', groups: [] }),
          })
        },
      })

      const result = await prefetchChildrenData('parent-uid')
      expect(result[0].groups).toEqual(['Group A'])
    })

    it('preserves existing groups array', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({
            id: 's1',
            data: () => ({ name: 'Student', groups: ['Group A', 'Group B'] }),
          })
        },
      })

      const result = await prefetchChildrenData('parent-uid')
      expect(result[0].groups).toEqual(['Group A', 'Group B'])
    })

    it('sets empty groups when neither group nor groups exist', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({
            id: 's1',
            data: () => ({ name: 'Student' }),
          })
        },
      })

      const result = await prefetchChildrenData('parent-uid')
      expect(result[0].groups).toEqual([])
    })

    it('caches results after fetch', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({ id: 's1', data: () => ({ name: 'Student', groups: ['A'] }) })
        },
      })

      await prefetchChildrenData('parent-uid')
      expect(getCachedChildren()).toHaveLength(1)
      expect(isCacheValid()).toBe(true)
    })

    it('returns empty array on Firebase error', async () => {
      mockGetDocs.mockRejectedValue(new Error('Firebase error'))

      const result = await prefetchChildrenData('parent-uid')
      expect(result).toEqual([])
    })

    it('fetches multiple students correctly', async () => {
      mockGetDocs.mockResolvedValue({
        forEach: (cb: any) => {
          cb({ id: 's1', data: () => ({ name: 'Student 1', groups: ['A'] }) })
          cb({ id: 's2', data: () => ({ name: 'Student 2', groups: ['B'] }) })
          cb({ id: 's3', data: () => ({ name: 'Student 3', groups: ['A', 'C'] }) })
        },
      })

      const result = await prefetchChildrenData('parent-uid')
      expect(result).toHaveLength(3)
      expect(result.map((s) => s.id)).toEqual(['s1', 's2', 's3'])
    })
  })
})
