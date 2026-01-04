/**
 * Notification System Types
 *
 * @description Types for FCM push notifications, in-app notifications,
 * and user notification preferences
 */

import type { Timestamp } from 'firebase/firestore'

// ============================================================================
// NOTIFICATION TYPES
// ============================================================================

/**
 * Types of notifications in the system
 */
export type NotificationType =
  | 'lesson'           // Upcoming lesson reminder
  | 'event'            // Event reminder
  | 'payment_reminder' // Payment due date approaching
  | 'payment_overdue'  // Payment past due date
  | 'homework'         // Homework deadline reminder
  | 'inventory_low'    // Low stock alert (admin only)
  | 'event_rescheduled' // Event time changed
  | 'system'           // System notifications
  // Parent notifications
  | 'homework_verified'      // Teacher verified homework → Parent
  | 'tokens_awarded'         // Tokens awarded to student → Parent
  | 'homework_logged_daily'  // Parent logged homework → Teacher (daily)
  | 'teacher_note'           // Teacher added note → Parent

/**
 * Priority levels for notifications
 */
export type NotificationPriority = 'low' | 'medium' | 'high' | 'critical'

/**
 * Reference types for navigation
 */
export type NotificationReferenceType =
  | 'group'
  | 'event'
  | 'student'
  | 'homework'
  | 'inventory'
  | 'payment'

/**
 * Notification channels
 */
export interface NotificationChannels {
  inApp: boolean
  push: boolean
  email: boolean
}

/**
 * Main notification interface
 * Stored in: notifications/{notificationId}
 */
export interface Notification {
  id: string
  userId: string
  type: NotificationType
  title: string
  body: string
  priority: NotificationPriority

  // Reference for navigation
  referenceType?: NotificationReferenceType
  referenceId?: string

  // Status
  isRead: boolean
  readAt?: Timestamp | null

  // Delivery tracking
  channels: NotificationChannels
  pushSentAt?: Timestamp | null
  emailSentAt?: Timestamp | null

  // Metadata
  createdAt: Timestamp
  expiresAt?: Timestamp | null
}

// ============================================================================
// USER NOTIFICATION SETTINGS
// ============================================================================

/**
 * FCM token info for a device
 */
export interface FCMTokenInfo {
  token: string
  device: 'web' | 'android' | 'ios'
  browser?: string
  createdAt: Timestamp
  lastUsedAt: Timestamp
}

/**
 * Notification preferences for a specific type
 */
export interface LessonNotificationPrefs {
  enabled: boolean
  reminderMinutes: number[] // e.g., [60, 15] = 1 hour and 15 min before
}

export interface EventNotificationPrefs {
  enabled: boolean
  reminderMinutes: number[] // e.g., [1440, 60] = 1 day and 1 hour before
}

export interface PaymentNotificationPrefs {
  enabled: boolean
  reminderDays: number[] // e.g., [7, 3, 1] = 7, 3, 1 days before due date
  overdueAlerts: boolean
}

export interface HomeworkNotificationPrefs {
  enabled: boolean
  reminderDays: number[] // e.g., [2, 1] = 2 days and 1 day before deadline
}

export interface InventoryNotificationPrefs {
  enabled: boolean // Admin only
}

/**
 * All notification preferences grouped
 */
export interface NotificationPreferences {
  lessons: LessonNotificationPrefs
  events: EventNotificationPrefs
  payments: PaymentNotificationPrefs
  homework: HomeworkNotificationPrefs
  inventory: InventoryNotificationPrefs
}

/**
 * Quiet hours configuration
 */
export interface QuietHoursConfig {
  enabled: boolean
  startHour: number // 0-23, e.g., 22 (10 PM)
  endHour: number   // 0-23, e.g., 7 (7 AM)
}

/**
 * User notification settings
 * Stored in: userNotificationSettings/{userId}
 */
export interface UserNotificationSettings {
  id: string // userId

  // FCM tokens for this user's devices
  fcmTokens: FCMTokenInfo[]

  // Which channels to use
  channels: NotificationChannels

  // Per-type preferences
  preferences: NotificationPreferences

  // Quiet hours
  quietHours: QuietHoursConfig

  // Email preferences
  emailDigest: {
    daily: boolean
    weekly: boolean
    immediate: NotificationType[] // Types that trigger immediate email
  }

  updatedAt: Timestamp
}

// ============================================================================
// SCHEDULED REMINDERS
// ============================================================================

/**
 * Scheduled reminder status
 */
export type ScheduledReminderStatus = 'pending' | 'sent' | 'cancelled' | 'failed'

/**
 * Types of scheduled reminders
 */
export type ScheduledReminderType = 'lesson' | 'event' | 'payment' | 'homework'

/**
 * Scheduled reminder for future sending
 * Stored in: scheduledReminders/{reminderId}
 */
export interface ScheduledReminder {
  id: string
  type: ScheduledReminderType

  // Target user
  userId: string
  userRole: 'admin' | 'teacher' | 'parent'

  // Reference to the entity
  referenceType: NotificationReferenceType
  referenceId: string
  referenceTitle: string

  // Timing
  targetTime: Timestamp      // When the event/lesson/deadline occurs
  reminderTime: Timestamp    // When to send the reminder
  intervalMinutes: number    // Original interval (for logging/rescheduling)

  // Status
  status: ScheduledReminderStatus
  sentAt?: Timestamp | null
  cancelledAt?: Timestamp | null
  cancelReason?: string
  failureReason?: string
  retryCount?: number

  // For reschedule detection
  originalTargetTime?: Timestamp

  createdAt: Timestamp
}

// ============================================================================
// SYSTEM CONFIG
// ============================================================================

/**
 * Default reminder settings (system-wide)
 */
export interface NotificationDefaults {
  lessonReminders: number[]    // Default reminder minutes for lessons
  eventReminders: number[]     // Default reminder minutes for events
  paymentReminders: number[]   // Default reminder days for payments
  homeworkReminders: number[]  // Default reminder days for homework
}

/**
 * Email Digest configuration
 */
export interface DigestConfig {
  enabled: boolean
  hour: number // 0-23, час на изпращане
  dayOfWeek?: number // 0-6 (0=Неделя), само за weekly
  types: NotificationType[] // Какви типове да включва
}

/**
 * System notification configuration
 * Stored in: system_config/notifications
 */
export interface NotificationSystemConfig {
  id: 'notifications'

  // Available options for users to choose from
  lessonReminderOptions: number[]   // Minutes: [15, 30, 60, 120, 1440]
  eventReminderOptions: number[]    // Minutes: [60, 120, 1440, 10080]
  paymentReminderOptions: number[]  // Days: [1, 3, 7, 14]
  homeworkReminderOptions: number[] // Days: [1, 2, 3]

  // Default preferences for new users
  defaults: NotificationDefaults

  // Global quiet hours (system override)
  globalQuietHours: QuietHoursConfig

  // Simplified quiet hours settings (for admin UI)
  quietHoursEnabled?: boolean
  quietHoursStart?: number // 0-23
  quietHoursEnd?: number   // 0-23

  // Feature toggles
  inventoryAlertEnabled: boolean
  emailNotificationsEnabled: boolean

  // Email Digest configuration (admin configurable)
  dailyDigest: DigestConfig
  weeklyDigest: DigestConfig

  // Disabled notification templates
  disabledTemplates?: string[]

  // Audit
  updatedBy: string
  updatedAt: Timestamp
}

// ============================================================================
// HELPER TYPES
// ============================================================================

/**
 * Payload for creating a notification
 */
export interface CreateNotificationPayload {
  userId: string
  type: NotificationType
  title: string
  body: string
  priority?: NotificationPriority
  referenceType?: NotificationReferenceType
  referenceId?: string
  channels?: Partial<NotificationChannels>
}

/**
 * Payload for FCM push notification
 */
export interface FCMNotificationPayload {
  title: string
  body: string
  icon?: string
  badge?: string
  data?: Record<string, string>
}

/**
 * Reminder interval option for UI
 */
export interface ReminderIntervalOption {
  id: string
  value: number
  unit: 'minutes' | 'hours' | 'days' | 'weeks'
  label: string
  isActive: boolean
}

// ============================================================================
// DEFAULT VALUES
// ============================================================================

/**
 * Default notification preferences for new users
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  lessons: {
    enabled: true,
    reminderMinutes: [60], // 1 hour before
  },
  events: {
    enabled: true,
    reminderMinutes: [1440, 60], // 1 day and 1 hour before
  },
  payments: {
    enabled: true,
    reminderDays: [7, 3, 1], // 7, 3, 1 days before
    overdueAlerts: true,
  },
  homework: {
    enabled: true,
    reminderDays: [2, 1], // 2 days and 1 day before
  },
  inventory: {
    enabled: true,
  },
}

/**
 * Default quiet hours
 */
export const DEFAULT_QUIET_HOURS: QuietHoursConfig = {
  enabled: true,
  startHour: 22, // 10 PM
  endHour: 7,    // 7 AM
}

/**
 * Default user notification settings
 */
export const DEFAULT_USER_NOTIFICATION_SETTINGS: Omit<UserNotificationSettings, 'id' | 'updatedAt'> = {
  fcmTokens: [],
  channels: {
    inApp: true,
    push: true,
    email: false,
  },
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
  quietHours: DEFAULT_QUIET_HOURS,
  emailDigest: {
    daily: false,
    weekly: false,
    immediate: ['inventory_low', 'payment_overdue'],
  },
}

/**
 * Default system notification config
 */
export const DEFAULT_NOTIFICATION_SYSTEM_CONFIG: Omit<NotificationSystemConfig, 'updatedBy' | 'updatedAt'> = {
  id: 'notifications',
  lessonReminderOptions: [15, 30, 60, 120, 1440],
  eventReminderOptions: [60, 120, 1440, 10080],
  paymentReminderOptions: [1, 3, 7, 14],
  homeworkReminderOptions: [1, 2, 3],
  defaults: {
    lessonReminders: [60],
    eventReminders: [1440, 60],
    paymentReminders: [7, 3, 1],
    homeworkReminders: [2, 1],
  },
  globalQuietHours: DEFAULT_QUIET_HOURS,
  inventoryAlertEnabled: true,
  emailNotificationsEnabled: true,
  dailyDigest: {
    enabled: false,
    hour: 8, // 08:00 сутринта
    types: ['lesson', 'payment_reminder', 'homework'],
  },
  weeklyDigest: {
    enabled: false,
    hour: 9, // 09:00 сутринта
    dayOfWeek: 1, // Понеделник
    types: ['lesson', 'payment_reminder', 'homework', 'event'],
  },
}
