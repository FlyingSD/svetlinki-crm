/**
 * Firestore collection name constants
 * SSOT for all collection names used throughout the app
 *
 * Benefits:
 * - Type safety with autocomplete
 * - No typo risk
 * - Easy refactoring (change in one place)
 * - Clear overview of database structure
 */

export const COLLECTIONS = {
  // User management
  USERS: 'users',

  // Student management
  STUDENTS: 'students',
  PARENTS: 'parents',

  // Financial
  PAYMENTS: 'payments',
  PAYMENT_ITEMS: 'paymentItems', // 🆕 Individual items in a payment (1:N relationship)
  PAYMENT_PLANS: 'paymentPlans',
  EXPENSES: 'expenses',
  INVOICES: 'invoices',
  DISCOUNTS: 'discounts',

  // Inventory
  INVENTORY: 'inventory',
  STOCK_TRANSACTIONS: 'stockTransactions',

  // Academic
  GROUPS: 'groups',
  EVENTS: 'events',
  HOMEWORK: 'homework',
  ATTENDANCE: 'attendance',
  GRADES: 'grades',
  LESSON_OVERRIDES: 'lessonOverrides', // 🆕 Calendar: exceptions for recurring lessons (moved/cancelled)
  LESSON_NOTES: 'lessonNotes', // 🆕 Teacher notes per lesson (group + date)

  // System
  SETTINGS: 'settings',
  SYSTEM_CONFIG: 'system_config', // 🆕 System configuration for dropdown options
  ACTIVITY_LOG: 'activity_logs', // 🔧 FIX: Match Firestore rules naming
  ERROR_LOG: 'errorLog',
  SYSTEM_ERRORS: 'system_errors', // Global error tracker (errorTracker.ts)
  LABELS: 'labels', // 🆕 Custom UI text labels
  REPORTS: 'reports', // 🆕 Generated reports

  // Notifications (FCM)
  NOTIFICATIONS: 'notifications', // 🆕 In-app notification history
  USER_NOTIFICATION_SETTINGS: 'userNotificationSettings', // 🆕 User notification preferences
  SCHEDULED_REMINDERS: 'scheduledReminders', // 🆕 Pending reminders queue
  MAIL: 'mail', // 🆕 Firebase Email Extension queue

  // Google Integration
  GOOGLE_CALENDAR_TOKENS: 'googleCalendarTokens', // 🆕 OAuth tokens for Google Calendar

  // GameCenter (Parent Portal Gamification)
  TOKEN_TRANSACTIONS: 'tokenTransactions', // 🆕 Token earning/spending history
  GAME_SETTINGS: 'gameSettings', // 🆕 Gamification settings (shop items, rewards)

  // GDPR
  DELETION_REQUESTS: 'deletion_requests', // 🔒 GDPR чл.17 заявки за изтриване
  CONSENT_LOGS: 'consent_logs', // 🔒 GDPR чл.7(1) лог на съгласия

  // Video Access System
  VIDEOS: 'videos', // 📹 Video content (YouTube hosted)
  VIDEO_PROFILES: 'videoProfiles', // 📹 Access profiles for students
  // Note: Video settings stored in settings/video document
} as const

// Subcollection paths (for nested collections)
export const SUBCOLLECTIONS = {
  // GameCenter subcollections
  HOMEWORK_ROWS: 'rows', // homework/{homeworkId}/rows
  GAME_PROFILE: 'gameProfile', // students/{studentId}/gameProfile
  SHOP_ITEMS: 'shopItems', // gameSettings/{settingId}/shopItems
  LESSONS: 'lessons', // students/{studentId}/lessons - lesson history
} as const

export type SubcollectionName = (typeof SUBCOLLECTIONS)[keyof typeof SUBCOLLECTIONS]

// Export type for TypeScript autocomplete
export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS]

/**
 * Helper function to get collection name with type safety
 */
export function getCollectionName(key: keyof typeof COLLECTIONS): string {
  return COLLECTIONS[key]
}
