import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  logActivity,
  logStudentActivity,
  logPaymentActivity,
  LogActivityParams,
} from './auditLogger'

// Mock Firebase
vi.mock('@/lib/firebase', () => ({
  db: {},
}))

vi.mock('@/lib/collections', () => ({
  COLLECTIONS: { ACTIVITY_LOG: 'activity_logs' },
}))

const mockAddDoc = vi.fn()
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  serverTimestamp: vi.fn(() => new Date()),
}))

describe('auditLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAddDoc.mockResolvedValue({ id: 'log-123' })
  })

  describe('logActivity', () => {
    const validParams: LogActivityParams = {
      action: 'create',
      entity: 'student',
      entityId: 'stu-1',
      description: 'Created student: Test',
      userId: 'user-1',
      userName: 'Admin User',
    }

    it('never throws exception (non-blocking)', async () => {
      mockAddDoc.mockRejectedValue(new Error('Firestore down'))

      // Should not throw
      await expect(logActivity(validParams)).resolves.toBeUndefined()
    })

    it('skips logging when userId is missing', async () => {
      await logActivity({ ...validParams, userId: '' })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('skips logging when action is missing', async () => {
      await logActivity({ ...validParams, action: '' as any })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('skips logging when entity is missing', async () => {
      await logActivity({ ...validParams, entity: '' as any })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('skips logging when entityId is missing', async () => {
      await logActivity({ ...validParams, entityId: '' })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('skips logging when description is missing', async () => {
      await logActivity({ ...validParams, description: '' })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('skips logging when userName is missing', async () => {
      await logActivity({ ...validParams, userName: '' })
      expect(mockAddDoc).not.toHaveBeenCalled()
    })

    it('calls addDoc with correct fields for valid params', async () => {
      await logActivity(validParams)

      expect(mockAddDoc).toHaveBeenCalledTimes(1)
      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.action).toBe('create')
      expect(logEntry.entity).toBe('student')
      expect(logEntry.entityId).toBe('stu-1')
      expect(logEntry.description).toBe('Created student: Test')
      expect(logEntry.userId).toBe('user-1')
      expect(logEntry.userName).toBe('Admin User')
      expect(logEntry.timestamp).toBeDefined()
    })

    it('defaults severity to info', async () => {
      await logActivity(validParams)

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('info')
    })

    it('uses provided severity', async () => {
      await logActivity({ ...validParams, severity: 'warning' })

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('warning')
    })

    it('stores metadata when provided', async () => {
      const metadata = { oldValue: 100, newValue: 200 }
      await logActivity({ ...validParams, metadata })

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.metadata).toEqual(metadata)
    })

    it('defaults metadata to empty object', async () => {
      await logActivity(validParams)

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.metadata).toEqual({})
    })
  })

  describe('logStudentActivity', () => {
    it('sets severity to warning for delete action', async () => {
      await logStudentActivity('delete', 'stu-1', 'Test Student', 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('warning')
    })

    it('sets severity to info for create action', async () => {
      await logStudentActivity('create', 'stu-1', 'Test Student', 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('info')
    })

    it('sets severity to info for update action', async () => {
      await logStudentActivity('update', 'stu-1', 'Test Student', 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('info')
    })

    it('generates correct description', async () => {
      await logStudentActivity('create', 'stu-1', 'Ivan Ivanov', 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.description).toBe('Created student: Ivan Ivanov')
    })
  })

  describe('logPaymentActivity', () => {
    it('sets severity to warning for delete', async () => {
      await logPaymentActivity('delete', 'pay-1', 'Student', 100, 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.severity).toBe('warning')
    })

    it('includes amount in description', async () => {
      await logPaymentActivity('create', 'pay-1', 'Ivan', 150, 'user-1', 'Admin')

      const logEntry = mockAddDoc.mock.calls[0][1]
      expect(logEntry.description).toBe('Created payment: 150 BGN for Ivan')
    })
  })
})
