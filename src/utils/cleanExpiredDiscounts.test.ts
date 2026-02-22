import { describe, it, expect, vi, beforeEach } from 'vitest'
import { cleanExpiredDiscounts } from './cleanExpiredDiscounts'

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
}))

vi.mock('@/lib/collections', () => ({
  COLLECTIONS: { STUDENTS: 'students', DISCOUNTS: 'discounts' },
}))

const mockGetDocs = vi.fn()
const mockGetDoc = vi.fn()
const mockUpdateDoc = vi.fn()

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  serverTimestamp: vi.fn(() => new Date()),
}))

describe('cleanExpiredDiscounts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUpdateDoc.mockResolvedValue(undefined)
  })

  it('returns { cleanedCount: 0, errors: [] } when no students have discounts', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: 's1', data: () => ({ name: 'Student 1', fee: 100 }) },
        { id: 's2', data: () => ({ name: 'Student 2', fee: 150 }) },
      ],
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(0)
    expect(result.errors).toEqual([])
  })

  it('identifies and cleans expired discounts (endDate < now)', async () => {
    const pastDate = new Date('2024-01-01')

    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 's1',
          data: () => ({ name: 'Student', discountId: 'disc-1', fee: 80, baseFee: 100 }),
        },
      ],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        isActive: true,
        endDate: { toDate: () => pastDate },
        value: 20,
      }),
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(1)
    expect(result.errors).toEqual([])
  })

  it('identifies and cleans inactive discounts (isActive === false)', async () => {
    const futureDate = new Date('2099-12-31')

    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 's1',
          data: () => ({ name: 'Student', discountId: 'disc-1', fee: 80, baseFee: 100 }),
        },
      ],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        isActive: false,
        endDate: { toDate: () => futureDate },
        value: 20,
      }),
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(1)
  })

  it('restores original price (baseFee → fee) when cleaning discount', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 's1',
          data: () => ({ name: 'Student', discountId: 'disc-1', fee: 80, baseFee: 160 }),
        },
      ],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        isActive: false,
        endDate: { toDate: () => new Date('2024-01-01') },
        value: 50,
      }),
    })

    await cleanExpiredDiscounts('admin-uid')

    // First updateDoc call should be for the student (restoring price)
    expect(mockUpdateDoc).toHaveBeenCalled()
    const studentUpdateCall = mockUpdateDoc.mock.calls[0][1]
    expect(studentUpdateCall.fee).toBe(160) // baseFee restored
    expect(studentUpdateCall.baseFee).toBeNull()
    expect(studentUpdateCall.discountId).toBeNull()
  })

  it('cleans discount from student when discount doc does not exist', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 's1',
          data: () => ({ name: 'Student', discountId: 'disc-404', fee: 80, baseFee: 100 }),
        },
      ],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => false,
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(1)
  })

  it('skips active non-expired discounts', async () => {
    const futureDate = new Date('2099-12-31')

    mockGetDocs.mockResolvedValue({
      docs: [
        {
          id: 's1',
          data: () => ({ name: 'Student', discountId: 'disc-1', fee: 80, baseFee: 100 }),
        },
      ],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        isActive: true,
        endDate: { toDate: () => futureDate },
        value: 20,
      }),
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(0)
    expect(result.errors).toEqual([])
  })

  it('continues processing on individual student error (resilient)', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: 's1', data: () => ({ name: 'Bad', discountId: 'disc-1', fee: 80 }) },
        { id: 's2', data: () => ({ name: 'Good', discountId: 'disc-2', fee: 90, baseFee: 120 }) },
      ],
    })

    // First getDoc fails, second succeeds
    mockGetDoc.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        isActive: false,
        endDate: { toDate: () => new Date('2024-01-01') },
        value: 25,
      }),
    })

    const result = await cleanExpiredDiscounts('admin-uid')
    expect(result.cleanedCount).toBe(1)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0]).toContain('s1')
  })

  it('uses fee as fallback when baseFee is missing', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [{ id: 's1', data: () => ({ name: 'Student', discountId: 'disc-1', fee: 100 }) }],
    })

    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        isActive: false,
        endDate: { toDate: () => new Date('2024-01-01') },
        value: 10,
      }),
    })

    await cleanExpiredDiscounts('admin-uid')

    const studentUpdateCall = mockUpdateDoc.mock.calls[0][1]
    expect(studentUpdateCall.fee).toBe(100) // fee used as fallback
  })

  it('throws on complete getDocs failure', async () => {
    mockGetDocs.mockRejectedValue(new Error('Firestore unavailable'))

    await expect(cleanExpiredDiscounts('admin-uid')).rejects.toThrow('Firestore unavailable')
  })
})
