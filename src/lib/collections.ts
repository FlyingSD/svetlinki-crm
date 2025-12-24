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

  // System
  SETTINGS: 'settings',
  SYSTEM_CONFIG: 'system_config', // 🆕 System configuration for dropdown options
  ACTIVITY_LOG: 'activity_logs', // 🔧 FIX: Match Firestore rules naming
  ERROR_LOG: 'errorLog',

  // Notifications (FCM)
  NOTIFICATIONS: 'notifications', // 🆕 In-app notification history
  USER_NOTIFICATION_SETTINGS: 'userNotificationSettings', // 🆕 User notification preferences
  SCHEDULED_REMINDERS: 'scheduledReminders', // 🆕 Pending reminders queue
} as const

// Export type for TypeScript autocomplete
export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS]

/**
 * Helper function to get collection name with type safety
 */
export function getCollectionName(key: keyof typeof COLLECTIONS): string {
  return COLLECTIONS[key]
}
