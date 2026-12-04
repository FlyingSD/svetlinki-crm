/**
 * 🔒 Firebase Cloud Functions for Custom Claims (CRITICAL #1 FIX)
 *
 * Implements Firebase Auth custom claims to:
 * - Avoid getUserData() Firestore reads in security rules (DoS vulnerability)
 * - Store user roles in JWT tokens for instant validation
 * - Improve performance and security
 *
 * Functions:
 * - onUserCreate: Sets initial custom claims when user is created
 * - setUserRole: Admin callable function to update user roles
 *
 * @security Custom claims are signed by Firebase and cannot be tampered with
 */

import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import { beforeUserCreated, HttpsError } from 'firebase-functions/v2/identity'

// Import parent notification triggers
import {
  onStudentHomeworkUpdate,
  onTokenTransaction,
  onParentNoteAdded,
  resolveParentUserIds,
} from './parentNotifications'

// Import template helper for rendering notifications
import { renderNotificationFromTemplate } from './templateHelper'

// 🔒 SECURITY: Rate limiting for DoS protection
import { checkRateLimit, cleanupRateLimits } from './rateLimiter'

// 🔒 GDPR: Hard delete (чл.17 Right to Erasure)
import { gdprHardDeleteStudent, executeHardDelete } from './gdprHardDelete'

admin.initializeApp()

// 🔒 SECURITY: HTML-encode strings before inserting into email templates
// Prevents HTML/content injection from notification body/title
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Re-export parent notification functions
export { onStudentHomeworkUpdate, onTokenTransaction, onParentNoteAdded }

// Re-export GDPR function
export { gdprHardDeleteStudent }

// ============================================================================
// BLOCKING FUNCTION — Prevent unauthorized sign-up (R0 pen test fix)
// ============================================================================

/**
 * Blocks account creation unless the email exists in the `parents` collection.
 *
 * - Admin SDK operations (createUserByAdmin) do NOT trigger blocking functions,
 *   so admin/teacher creation is unaffected.
 * - Only client-side createUserWithEmailAndPassword() is checked.
 * - Generic error message to avoid information leakage.
 */
export const beforecreated = beforeUserCreated({ region: 'europe-west1' }, async (event) => {
  const email = event.data.email?.toLowerCase().trim()

  if (!email) {
    throw new HttpsError('invalid-argument', 'Registration is not allowed.')
  }

  const parentsSnap = await admin
    .firestore()
    .collection('parents')
    .where('email', '==', email)
    .limit(1)
    .get()

  if (parentsSnap.empty) {
    functions.logger.warn(`Blocked sign-up attempt for unregistered email: ${email}`)
    throw new HttpsError('permission-denied', 'Registration is not allowed.')
  }

  functions.logger.info(`Allowed parent sign-up for: ${email}`)
})

// ============================================================================
// LOOKUP STUDENT BY CODE — Secure QR linking (pen test fix: students IDOR)
// ============================================================================

/**
 * Callable function for parent QR linking flow.
 * Returns minimal student info (name, id) by studentCode.
 * Replaces direct Firestore GET which allowed IDOR.
 *
 * @security Only parents can call. Rate limited. Returns minimal data.
 */
export const lookupStudentByCode = functions
  .region('europe-west1')
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Трябва да сте влезли.')
    }

    const callerRole = context.auth.token?.role
    if (callerRole !== 'parent') {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Само родители могат да линкват деца.'
      )
    }

    await checkRateLimit(context, 'lookupStudentByCode', 'sensitive')

    const code = typeof data?.code === 'string' ? data.code.trim() : ''
    if (!code || code.length < 3 || code.length > 20) {
      throw new functions.https.HttpsError('invalid-argument', 'Невалиден код.')
    }

    // Try direct lookup by document ID first
    const studentRef = admin.firestore().collection('students').doc(code)
    let studentDoc = await studentRef.get()

    // If not found by ID, query by studentCode field
    if (!studentDoc.exists) {
      const snapshot = await admin
        .firestore()
        .collection('students')
        .where('studentCode', '==', code)
        .limit(1)
        .get()

      if (snapshot.empty) {
        throw new functions.https.HttpsError('not-found', 'Ученик с този код не е намерен.')
      }
      studentDoc = snapshot.docs[0]
    }

    const student = studentDoc.data()
    if (!student) {
      throw new functions.https.HttpsError('not-found', 'Ученик с този код не е намерен.')
    }

    if (student.isDeleted) {
      throw new functions.https.HttpsError('not-found', 'Ученик с този код не е намерен.')
    }

    // Return minimal data only
    return {
      studentId: studentDoc.id,
      name: student.name || '',
      group: student.group || '',
      studentCode: student.studentCode || '',
    }
  })

// ============================================================================
// TYPES
// ============================================================================

export type UserRole = 'admin' | 'teacher' | 'parent'

export interface CustomClaims {
  role: UserRole
  groups?: string[] // For teachers: assigned groups
  studentIds?: string[] // For parents: linked students
}

export interface SetUserRoleRequest {
  userId: string
  role: UserRole
  groups?: string[]
  studentIds?: string[]
}

// ============================================================================
// ON USER CREATE - Set Initial Custom Claims
// ============================================================================

/**
 * Cloud Function triggered when a new user is created
 * Sets initial custom claims based on user document
 *
 * @security Only runs after Firestore user document is created
 */
export const onUserCreate = functions
  .region('europe-west1')
  .firestore.document('users/{userId}')
  .onCreate(async (snap, context) => {
    const userId = context.params.userId
    const userData = snap.data()

    try {
      // Extract role and metadata from user document
      const role: UserRole = userData?.role || 'parent'
      const groups: string[] = userData?.assignedGroups || userData?.groups || []
      const studentIds: string[] = userData?.studentIds || []

      // Set custom claims
      const customClaims: CustomClaims = {
        role,
        ...(groups.length > 0 && { groups }),
        ...(studentIds.length > 0 && { studentIds }),
      }

      await admin.auth().setCustomUserClaims(userId, customClaims)

      functions.logger.info(`Custom claims set for user ${userId}:`, customClaims)

      // Update user document to trigger token refresh
      await snap.ref.update({
        customClaimsSet: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    } catch (error) {
      functions.logger.error(`Error setting custom claims for user ${userId}:`, error)
      throw error
    }
  })

// ============================================================================
// ON USER UPDATE - Update Custom Claims
// ============================================================================

/**
 * Cloud Function triggered when user document is updated
 * Updates custom claims if role/groups/studentIds changed
 *
 * @security Ensures custom claims stay in sync with Firestore
 */
export const onUserUpdate = functions
  .region('europe-west1')
  .firestore.document('users/{userId}')
  .onUpdate(async (change, context) => {
    const userId = context.params.userId
    const beforeData = change.before.data()
    const afterData = change.after.data()

    // Check if role, groups, or studentIds changed
    const roleChanged = beforeData?.role !== afterData?.role
    const groupsChanged =
      JSON.stringify(beforeData?.assignedGroups) !== JSON.stringify(afterData?.assignedGroups)
    const studentIdsChanged =
      JSON.stringify(beforeData?.studentIds) !== JSON.stringify(afterData?.studentIds)

    if (!roleChanged && !groupsChanged && !studentIdsChanged) {
      return null
    }

    try {
      const role: UserRole = afterData?.role || 'parent'
      const groups: string[] = afterData?.assignedGroups || afterData?.groups || []
      const studentIds: string[] = afterData?.studentIds || []

      const customClaims: CustomClaims = {
        role,
        ...(groups.length > 0 && { groups }),
        ...(studentIds.length > 0 && { studentIds }),
      }

      await admin.auth().setCustomUserClaims(userId, customClaims)

      functions.logger.info(`Custom claims updated for user ${userId}:`, customClaims)

      // Update timestamp to trigger client token refresh
      await change.after.ref.update({
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    } catch (error) {
      functions.logger.error(`Error updating custom claims for user ${userId}:`, error)
      throw error
    }

    return null
  })

// ============================================================================
// CALLABLE FUNCTION - Set User Role (Admin Only)
// ============================================================================

/**
 * Callable Cloud Function to set user role and custom claims
 * Can only be called by admins
 *
 * @param data - {userId, role, groups?, studentIds?}
 * @returns {success: boolean, message: string}
 *
 * @security Validates caller is admin before allowing role changes
 *
 * @example
 * ```typescript
 * const setUserRole = httpsCallable(functions, 'setUserRole')
 * await setUserRole({
 *   userId: 'abc123',
 *   role: 'teacher',
 *   groups: ['Group 1', 'Group 2']
 * })
 * ```
 */
export const setUserRole = functions
  .region('europe-west1')
  .https.onCall(async (data: SetUserRoleRequest, context) => {
    // Check authentication
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated to set roles'
      )
    }

    // 🔒 SECURITY: Rate limit sensitive admin operations
    await checkRateLimit(context, 'setUserRole', 'sensitive')

    // Check if caller is admin
    const callerToken = context.auth.token
    if (callerToken?.role !== 'admin') {
      throw new functions.https.HttpsError('permission-denied', 'Only admins can set user roles')
    }

    // Validate request data
    if (!data?.userId || !data?.role) {
      throw new functions.https.HttpsError('invalid-argument', 'userId and role are required')
    }

    const validRoles: UserRole[] = ['admin', 'teacher', 'parent']
    if (!validRoles.includes(data?.role)) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        `Invalid role. Must be one of: ${validRoles.join(', ')}`
      )
    }

    try {
      const { userId, role } = data
      // 🔧 FIX: Use nullish coalescing because Firebase serializes undefined as null
      const groups = data.groups ?? []
      const studentIds = data.studentIds ?? []

      // Build custom claims
      const customClaims: CustomClaims = {
        role,
        ...(groups.length > 0 && { groups }),
        ...(studentIds.length > 0 && { studentIds }),
      }

      const firestoreUpdate = {
        role,
        ...(groups.length > 0 && { assignedGroups: groups }),
        ...(studentIds.length > 0 && { studentIds }),
        customClaimsSet: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }

      // 🔒 FIX (DA-15): Firestore first, then Auth claims — prevents desync on partial failure
      // Save previous data for rollback if Auth claims fail
      const userDocRef = admin.firestore().collection('users').doc(userId)
      const previousDoc = await userDocRef.get()
      const previousData = previousDoc.data()

      // Step 1: Update Firestore (easy to rollback)
      await userDocRef.update(firestoreUpdate)

      // Step 2: Set Auth claims (if this fails, rollback Firestore)
      try {
        await admin.auth().setCustomUserClaims(userId, customClaims)
      } catch (claimsError) {
        // Rollback Firestore to previous state
        functions.logger.error(
          `Auth claims failed for ${userId}, rolling back Firestore`,
          claimsError
        )
        await userDocRef.update({
          role: previousData?.role || 'parent',
          assignedGroups: previousData?.assignedGroups || [],
          studentIds: previousData?.studentIds || [],
          customClaimsSet: previousData?.customClaimsSet || false,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        throw claimsError
      }

      functions.logger.info(`Role set for user ${userId} by ${context.auth.uid}:`, customClaims)

      return {
        success: true,
        message: `Role '${role}' successfully set for user ${userId}`,
      }
    } catch (error) {
      functions.logger.error(`Error setting role for user ${data?.userId}:`, error)

      throw new functions.https.HttpsError(
        'internal',
        `Failed to set role: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================================================
// CALLABLE FUNCTION - Create User By Admin (Admin Only)
// ============================================================================

/**
 * Callable Cloud Function to create a new user (admin/teacher)
 * Uses Firebase Admin SDK so the calling admin doesn't get logged out
 *
 * @param data - {email, password, name, role, phone?, assignedGroups?}
 * @returns {success: boolean, userId: string, message: string}
 *
 * @security Only admins can create users. Rate limited.
 *
 * @example
 * ```typescript
 * const createUserByAdmin = httpsCallable(functions, 'createUserByAdmin')
 * await createUserByAdmin({
 *   email: 'teacher@example.com',
 *   password: 'securePassword123',
 *   name: 'Иван Петров',
 *   role: 'teacher',
 *   assignedGroups: ['group-1', 'group-2']
 * })
 * ```
 */
export interface CreateUserRequest {
  email: string
  password: string
  name: string
  role: UserRole
  phone?: string
  assignedGroups?: string[]
}

export const createUserByAdmin = functions
  .region('europe-west1')
  .https.onCall(async (data: CreateUserRequest, context) => {
    // Check authentication
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated to create users'
      )
    }

    // 🔒 SECURITY: Rate limit sensitive admin operations
    await checkRateLimit(context, 'createUserByAdmin', 'sensitive')

    // Check if caller is admin
    const callerToken = context.auth.token
    if (callerToken?.role !== 'admin') {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Само администратори могат да създават потребители'
      )
    }

    // Validate request data
    if (!data?.email || !data?.password || !data?.name || !data?.role) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'email, password, name и role са задължителни'
      )
    }

    // Only allow creating admin and teacher (parents register themselves)
    const allowedRoles: UserRole[] = ['admin', 'teacher']
    if (!allowedRoles.includes(data.role)) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Може да създавате само admin или teacher потребители'
      )
    }

    // Validate password length
    if (data.password.length < 6) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Паролата трябва да е минимум 6 символа'
      )
    }

    let createdUserId: string | null = null

    try {
      const { email, password, name, role, phone } = data
      // 🔧 FIX: Use nullish coalescing because Firebase serializes undefined as null
      // and JS default values only work for undefined, not null
      const assignedGroups = data.assignedGroups ?? []

      // 1. Create Firebase Auth user using Admin SDK (won't log out caller!)
      const userRecord = await admin.auth().createUser({
        email,
        password,
        displayName: name,
        disabled: false,
      })

      createdUserId = userRecord.uid

      // 2. Set custom claims
      const customClaims: CustomClaims = {
        role,
        ...(assignedGroups.length > 0 && { groups: assignedGroups }),
      }

      await admin.auth().setCustomUserClaims(createdUserId, customClaims)

      // 3. Create Firestore user document
      await admin
        .firestore()
        .collection('users')
        .doc(createdUserId)
        .set({
          id: createdUserId,
          email,
          name,
          role,
          phone: phone || null,
          isActive: true,
          ...(role === 'teacher' && { assignedGroups }),
          customClaimsSet: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          createdBy: context.auth.uid,
        })

      functions.logger.info(`User created by admin ${context.auth.uid}:`, {
        userId: createdUserId,
        email,
        role,
      })

      return {
        success: true,
        userId: createdUserId,
        message: `Потребител ${name} (${role}) създаден успешно`,
      }
    } catch (error) {
      // Rollback: delete orphaned Auth user if it was created before the failure
      if (createdUserId) {
        try {
          await admin.auth().deleteUser(createdUserId)
          functions.logger.warn(`Rolled back Auth user ${createdUserId} after failed creation`)
        } catch (rollbackError) {
          functions.logger.error(`Failed to rollback Auth user ${createdUserId}:`, rollbackError)
        }
      }

      functions.logger.error('Error creating user:', error)

      // Handle specific Firebase Auth errors
      if (error instanceof Error) {
        if (error.message.includes('email-already-exists')) {
          throw new functions.https.HttpsError(
            'already-exists',
            'Потребител с този имейл вече съществува'
          )
        }
        if (error.message.includes('invalid-email')) {
          throw new functions.https.HttpsError('invalid-argument', 'Невалиден имейл адрес')
        }
      }

      throw new functions.https.HttpsError(
        'internal',
        `Грешка при създаване: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================================================
// CALLABLE FUNCTION - Refresh Custom Claims (User Self-Service)
// ============================================================================

/**
 * Callable function for users to refresh their own custom claims
 * Useful after admin changes their role/permissions
 *
 * @returns {success: boolean, claims: CustomClaims}
 */
export const refreshCustomClaims = functions
  .region('europe-west1')
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated')
    }

    // 🔒 SECURITY: Rate limit auth operations
    await checkRateLimit(context, 'refreshCustomClaims', 'auth')

    const userId = context.auth.uid

    try {
      // Fetch latest user data from Firestore
      const userDoc = await admin.firestore().collection('users').doc(userId).get()

      if (!userDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'User document not found')
      }

      const userData = userDoc.data()!
      const role: UserRole = userData?.role || 'parent'
      const groups: string[] = userData?.assignedGroups || userData?.groups || []
      const studentIds: string[] = userData?.studentIds || []

      // Update custom claims
      const customClaims: CustomClaims = {
        role,
        ...(groups.length > 0 && { groups }),
        ...(studentIds.length > 0 && { studentIds }),
      }

      await admin.auth().setCustomUserClaims(userId, customClaims)

      functions.logger.info(`Custom claims refreshed for user ${userId}`)

      return {
        success: true,
        claims: customClaims,
        message: 'Custom claims refreshed. Please sign out and sign in again to apply changes.',
      }
    } catch (error) {
      functions.logger.error(`Error refreshing claims for user ${userId}:`, error)

      throw new functions.https.HttpsError(
        'internal',
        `Failed to refresh claims: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================================================
// FCM PUSH NOTIFICATIONS
// ============================================================================

/**
 * Interface for FCM notification payload
 */
interface FCMNotificationPayload {
  title: string
  body: string
  icon?: string
  data?: Record<string, string>
}

/**
 * Notification types supported by the system
 */
type NotificationType =
  | 'lesson'
  | 'event'
  | 'payment_reminder'
  | 'payment_overdue'
  | 'homework'
  | 'inventory_low'
  | 'event_rescheduled'
  | 'system'
  | 'test'

/**
 * Check if current time is within user's quiet hours
 * @param userId - User ID to check
 * @returns true if in quiet hours (should NOT send), false otherwise
 */
async function isInQuietHours(userId: string): Promise<boolean> {
  try {
    // Get user notification settings
    const settingsDoc = await admin
      .firestore()
      .collection('userNotificationSettings')
      .doc(userId)
      .get()

    if (!settingsDoc.exists) return false

    const settings = settingsDoc.data()
    const quietHours = settings?.quietHours

    if (!quietHours?.enabled) return false

    // Get current hour in Sofia timezone
    const now = new Date()
    const sofiaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Sofia' }))
    const currentHour = sofiaTime.getHours()

    const startHour = quietHours.startHour ?? 22
    const endHour = quietHours.endHour ?? 7

    // Handle overnight quiet hours (e.g., 22:00 to 07:00)
    if (startHour > endHour) {
      // Overnight: quiet if current >= start OR current < end
      return currentHour >= startHour || currentHour < endHour
    } else {
      // Same day: quiet if current >= start AND current < end
      return currentHour >= startHour && currentHour < endHour
    }
  } catch (error) {
    functions.logger.error(`Error checking quiet hours for ${userId}:`, error)
    return false // Default to allowing notifications on error
  }
}

/**
 * Check if user has enabled notifications for a specific type
 * @param userId - User ID
 * @param notificationType - Type of notification
 * @returns true if notification type is enabled, false otherwise
 */
async function isNotificationTypeEnabled(
  userId: string,
  notificationType: NotificationType
): Promise<boolean> {
  try {
    // Test notifications always allowed
    if (notificationType === 'test' || notificationType === 'system') return true

    const settingsDoc = await admin
      .firestore()
      .collection('userNotificationSettings')
      .doc(userId)
      .get()

    if (!settingsDoc.exists) {
      // No settings = use defaults (all enabled)
      return true
    }

    const settings = settingsDoc.data()
    const prefs = settings?.preferences

    if (!prefs) return true

    // Map notification types to preference keys
    switch (notificationType) {
      case 'lesson':
        return prefs.lessons?.enabled !== false
      case 'event':
        return prefs.events?.enabled !== false
      case 'payment_reminder':
      case 'payment_overdue':
        return prefs.payments?.enabled !== false
      case 'homework':
        return prefs.homework?.enabled !== false
      case 'inventory_low':
        return prefs.inventory?.enabled !== false
      default:
        return true
    }
  } catch (error) {
    functions.logger.error(`Error checking notification prefs for ${userId}:`, error)
    return true // Default to allowing on error
  }
}

/**
 * Helper function to send push notification to a user
 * @param userId - Target user ID
 * @param notification - Notification payload
 * @param options - Optional settings for quiet hours and type checking
 * @returns Promise<{success: boolean, results: any[]}>
 */
async function sendPushNotificationToUser(
  userId: string,
  notification: FCMNotificationPayload,
  options?: {
    notificationType?: NotificationType
    skipQuietHours?: boolean
    skipPreferenceCheck?: boolean
  }
): Promise<{ success: boolean; sentCount: number; errors: string[]; skipped?: string }> {
  const errors: string[] = []
  let sentCount = 0
  const notificationType = options?.notificationType || 'system'

  try {
    // Check quiet hours (unless skipped or critical)
    if (!options?.skipQuietHours && notificationType !== 'test') {
      const inQuietHours = await isInQuietHours(userId)
      if (inQuietHours) {
        functions.logger.info(`Notification skipped for ${userId}: quiet hours active`)
        return { success: false, sentCount: 0, errors: [], skipped: 'quiet_hours' }
      }
    }

    // Check if notification type is enabled (unless skipped)
    if (!options?.skipPreferenceCheck) {
      const isEnabled = await isNotificationTypeEnabled(userId, notificationType)
      if (!isEnabled) {
        functions.logger.info(`Notification skipped for ${userId}: ${notificationType} disabled`)
        return { success: false, sentCount: 0, errors: [], skipped: 'type_disabled' }
      }
    }

    // Get user's FCM tokens from userNotificationSettings
    const settingsDoc = await admin
      .firestore()
      .collection('userNotificationSettings')
      .doc(userId)
      .get()

    if (!settingsDoc.exists) {
      return { success: false, sentCount: 0, errors: ['User notification settings not found'] }
    }

    const settings = settingsDoc.data()

    // Check if push is enabled
    if (!settings?.channels?.push) {
      return { success: false, sentCount: 0, errors: ['Push notifications disabled for user'] }
    }

    // Get FCM tokens
    const fcmTokens = settings?.fcmTokens || []
    if (fcmTokens.length === 0) {
      return { success: false, sentCount: 0, errors: ['No FCM tokens registered'] }
    }

    // Send to all registered tokens
    const tokens = fcmTokens.map((t: { token: string }) => t.token)

    // Use sendEachForMulticast for multiple tokens
    const message = {
      notification: {
        title: notification.title,
        body: notification.body,
        ...(notification.icon && { imageUrl: notification.icon }),
      },
      data: notification.data || {},
      tokens,
    }

    const response = await admin.messaging().sendEachForMulticast(message)

    sentCount = response.successCount

    // Log failures
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        errors.push(`Token ${idx}: ${resp.error?.message || 'Unknown error'}`)
        functions.logger.warn(`FCM send failed for token ${idx}:`, resp.error)
      }
    })

    functions.logger.info(`FCM sent to user ${userId}: ${sentCount}/${tokens.length} successful`)

    return { success: sentCount > 0, sentCount, errors }
  } catch (error) {
    functions.logger.error(`Error sending push to user ${userId}:`, error)
    return {
      success: false,
      sentCount: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
    }
  }
}

// ============================================================================
// ON NOTIFICATION CREATE - Send Push & Email Notifications
// ============================================================================

/**
 * Cloud Function triggered when a notification document is created
 * Sends FCM push notification if push channel is enabled
 * Sends email notification if email channel is enabled
 */
export const onNotificationCreate = functions
  .region('europe-west1')
  .firestore.document('notifications/{notificationId}')
  .onCreate(async (snap, context) => {
    const notificationId = context.params.notificationId
    const notification = snap.data()

    const userId = notification?.userId
    if (!userId) {
      functions.logger.error(`Notification ${notificationId}: no userId`)
      return null
    }

    const channels = notification?.channels || {}
    const shouldSendPush = channels.push === true
    const shouldSendEmail = channels.email === true

    // If neither channel is enabled, skip
    if (!shouldSendPush && !shouldSendEmail) {
      functions.logger.info(`Notification ${notificationId}: no channels enabled, skipping`)
      return null
    }

    const updateData: Record<string, unknown> = {}

    // ---- PUSH NOTIFICATION ----
    if (shouldSendPush) {
      try {
        const result = await sendPushNotificationToUser(
          userId,
          {
            title: notification.title || 'Светлинки',
            body: notification.body || 'Ново известие',
            data: {
              notificationId,
              type: notification.type || '',
              referenceType: notification.referenceType || '',
              referenceId: notification.referenceId || '',
              priority: notification.priority || 'medium',
            },
          },
          {
            notificationType: (notification.type as NotificationType) || 'system',
            skipQuietHours: notification.priority === 'critical',
          }
        )

        updateData.pushSentAt = result.success ? admin.firestore.FieldValue.serverTimestamp() : null
        updateData.pushError = result.errors.length > 0 ? result.errors.join('; ') : null
        updateData.pushSkipped = result.skipped || null

        functions.logger.info(`Notification ${notificationId} push result:`, result)
      } catch (error) {
        functions.logger.error(`Error sending push for ${notificationId}:`, error)
        updateData.pushError = error instanceof Error ? error.message : 'Unknown error'
      }
    }

    // ---- EMAIL NOTIFICATION ----
    if (shouldSendEmail) {
      try {
        // Check if email is enabled for this user and notification type
        const isEmailEnabled = await isEmailEnabledForUser(userId, notification.type)

        if (isEmailEnabled) {
          const userEmail = await getUserEmail(userId)

          if (userEmail) {
            const emailSubject = notification.emailSubject || `Светлинки: ${notification.title}`
            const emailDocId = await sendEmailNotification({
              to: userEmail,
              subject: emailSubject,
              body: notification.body || '',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 8px 8px 0 0;">
                    <h1 style="color: white; margin: 0; font-size: 24px;">🔔 ${escapeHtml(notification.title)}</h1>
                  </div>
                  <div style="background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb;">
                    <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">${escapeHtml(notification.body)}</p>
                    <p style="color: #6b7280; font-size: 14px; margin: 0;">
                      Това известие е от Светлинки.<br>
                      За повече информация, влезте в системата.
                    </p>
                  </div>
                </div>
              `,
            })

            updateData.emailSentAt = admin.firestore.FieldValue.serverTimestamp()
            updateData.emailDocId = emailDocId
            functions.logger.info(`Notification ${notificationId} email sent to ${userEmail}`)
          } else {
            updateData.emailSkipped = 'No email address'
            functions.logger.info(`Notification ${notificationId}: user ${userId} has no email`)
          }
        } else {
          updateData.emailSkipped = 'Email disabled for user/type'
          functions.logger.info(`Notification ${notificationId}: email disabled for user ${userId}`)
        }
      } catch (error) {
        functions.logger.error(`Error sending email for ${notificationId}:`, error)
        updateData.emailError = error instanceof Error ? error.message : 'Unknown error'
      }
    }

    // Update notification document with results
    if (Object.keys(updateData).length > 0) {
      await snap.ref.update(updateData)
    }

    return { notificationId, channels: { push: shouldSendPush, email: shouldSendEmail } }
  })

// ============================================================================
// CALLABLE FUNCTION - Send Test Push Notification
// ============================================================================

/**
 * Callable function to send a test push notification
 * Used for testing FCM setup
 *
 * @param data - {title?: string, body?: string}
 * @returns {success: boolean, message: string}
 */
export const sendTestPushNotification = functions
  .region('europe-west1')
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated')
    }

    // 🔒 SECURITY: Only admins can send test push notifications
    const callerToken = context.auth.token
    if (callerToken?.role !== 'admin') {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Only admins can send test push notifications'
      )
    }

    // 🔒 SECURITY: Rate limit to prevent notification spam
    await checkRateLimit(context, 'sendTestPushNotification', 'default')

    const userId = context.auth.uid
    const title = data?.title || 'Тестово известие'
    const body =
      data?.body ||
      `Това е тестово push известие от Светлинки. Изпратено: ${new Date().toLocaleTimeString('bg-BG')}`

    try {
      const result = await sendPushNotificationToUser(userId, {
        title,
        body,
        data: {
          type: 'test',
          timestamp: Date.now().toString(),
        },
      })

      if (result.success) {
        return {
          success: true,
          message: `Push известие изпратено успешно! (${result.sentCount} устройства)`,
          sentCount: result.sentCount,
        }
      } else {
        return {
          success: false,
          message: `Грешка при изпращане: ${result.errors.join(', ')}`,
          errors: result.errors,
        }
      }
    } catch (error) {
      functions.logger.error(`Error sending test push to ${userId}:`, error)
      throw new functions.https.HttpsError(
        'internal',
        `Failed to send test push: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================================================
// SCHEDULED FUNCTION - Process Reminders (Every 30 minutes)
// ============================================================================

/**
 * Check if email notifications are enabled for a user and notification type
 */
async function isEmailEnabledForUser(userId: string, notificationType: string): Promise<boolean> {
  try {
    const settingsDoc = await admin
      .firestore()
      .collection('userNotificationSettings')
      .doc(userId)
      .get()

    if (!settingsDoc.exists) {
      // Default: email enabled for critical/high priority
      return true
    }

    const settings = settingsDoc.data()

    // Check if email channel is enabled globally
    if (settings?.channels?.email === false) {
      return false
    }

    // Check type-specific email preferences
    const prefs = settings?.preferences
    if (!prefs) return true

    switch (notificationType) {
      case 'lesson':
        return prefs.lessons?.email !== false
      case 'event':
      case 'event_rescheduled':
        return prefs.events?.email !== false
      case 'payment_reminder':
      case 'payment_overdue':
        return prefs.payments?.email !== false
      case 'homework':
        return prefs.homework?.email !== false
      case 'inventory_low':
        return prefs.inventory?.email !== false
      default:
        return true
    }
  } catch (error) {
    functions.logger.error(`Error checking email prefs for ${userId}:`, error)
    return false
  }
}

/**
 * Get user email address from Firestore
 */
async function getUserEmail(userId: string): Promise<string | null> {
  try {
    const userDoc = await admin.firestore().collection('users').doc(userId).get()

    if (!userDoc.exists) return null

    return userDoc.data()?.email || null
  } catch (error) {
    functions.logger.error(`Error getting email for ${userId}:`, error)
    return null
  }
}

/**
 * Send email notification via Firebase Trigger Email extension
 * Creates a document in the 'mail' collection
 */
async function sendEmailNotification(params: {
  to: string
  subject: string
  body: string
  html?: string
}): Promise<string | null> {
  try {
    const mailDoc = await admin
      .firestore()
      .collection('mail')
      .add({
        to: params.to,
        message: {
          subject: params.subject,
          text: params.body,
          html: params.html || `<p>${escapeHtml(params.body)}</p>`,
        },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })

    functions.logger.info(`Email queued with ID: ${mailDoc.id}`)
    return mailDoc.id
  } catch (error) {
    functions.logger.error('Error sending email:', error)
    return null
  }
}

/**
 * Create a notification document in Firestore
 * Also sends email for high/critical priority notifications
 */
async function createNotification(params: {
  userId: string
  type: string
  title: string
  body: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  referenceType?: string
  referenceId?: string
  reminderKey?: string
  channels?: { push: boolean; email: boolean; inApp: boolean }
}): Promise<string> {
  const notificationRef = admin.firestore().collection('notifications').doc()

  // Determine if email should be sent
  // If channels provided from template, use that; otherwise use priority-based logic
  const shouldSendEmail =
    params.channels?.email ??
    (params.priority === 'critical' ||
      (params.priority === 'high' && (await isEmailEnabledForUser(params.userId, params.type))))

  let emailSent = false
  let emailDocId: string | null = null

  if (shouldSendEmail) {
    const userEmail = await getUserEmail(params.userId)
    if (userEmail) {
      emailDocId = await sendEmailNotification({
        to: userEmail,
        subject: `Светлинки: ${params.title}`,
        body: params.body,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 8px 8px 0 0;">
              <h1 style="color: white; margin: 0; font-size: 24px;">🔔 ${escapeHtml(params.title)}</h1>
            </div>
            <div style="background: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb;">
              <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 16px 0;">${escapeHtml(params.body)}</p>
              <p style="color: #6b7280; font-size: 14px; margin: 0;">
                Това известие е от Светлинки.<br>
                За повече информация, влезте в системата.
              </p>
            </div>
          </div>
        `,
      })
      emailSent = !!emailDocId
    }
  }

  await notificationRef.set({
    ...params,
    reminderKey: params.reminderKey || params.referenceId || null,
    isRead: false,
    channels: {
      inApp: params.channels?.inApp ?? true,
      push: params.channels?.push ?? true,
      email: emailSent,
    },
    emailDocId: emailDocId || null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return notificationRef.id
}

/**
 * Check if a reminder was already sent recently (within 24 hours)
 * Uses reminderKey field for deduplication, falls back to referenceId for old notifications
 */
async function wasReminderSentRecently(
  userId: string,
  type: string,
  reminderKey: string,
  withinHours: number = 24
): Promise<boolean> {
  const cutoffTime = new Date()
  cutoffTime.setHours(cutoffTime.getHours() - withinHours)

  // Primary: check by reminderKey (new notifications)
  const byKey = await admin
    .firestore()
    .collection('notifications')
    .where('userId', '==', userId)
    .where('type', '==', type)
    .where('reminderKey', '==', reminderKey)
    .where('createdAt', '>=', cutoffTime)
    .limit(1)
    .get()

  if (!byKey.empty) return true

  // Fallback: check by referenceId for old notifications without reminderKey
  // Extract the base referenceId (before the first dash-separated suffix like "-payment_reminder_3days")
  const baseRefId = reminderKey.split('-')[0]
  if (baseRefId && baseRefId !== reminderKey) {
    const byRef = await admin
      .firestore()
      .collection('notifications')
      .where('userId', '==', userId)
      .where('type', '==', type)
      .where('referenceId', '==', baseRefId)
      .where('createdAt', '>=', cutoffTime)
      .limit(1)
      .get()

    if (!byRef.empty) return true
  }

  return false
}

/**
 * Get day name in Bulgarian
 */
function getDayName(dayIndex: number): string {
  const days = ['Неделя', 'Понеделник', 'Вторник', 'Сряда', 'Четвъртък', 'Петък', 'Събота']
  return days[dayIndex] || ''
}

/**
 * Check if a notification template is enabled (not in disabledTemplates)
 */
function isTemplateEnabled(disabledTemplates: string[], templateKey: string): boolean {
  return !disabledTemplates.includes(templateKey)
}

/**
 * Scheduled Cloud Function - Process Reminders
 * Runs every 30 minutes to check for:
 * - Upcoming lessons (1 hour before, 3 hours before, 1 day before)
 * - Upcoming payments (7 days, 3 days, 1 day before due)
 * - Homework deadlines (2 days before)
 *
 * Respects disabledTemplates from system_config/notifications
 */
export const processReminders = functions
  .region('europe-west1')
  .runWith({ maxInstances: 1 })
  .pubsub.schedule('every 30 minutes')
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const now = new Date()
    const stats = { lessons: 0, payments: 0, homework: 0, errors: 0, skipped: 0 }

    // Load notification config to check which templates are enabled
    const configDoc = await admin.firestore().collection('system_config').doc('notifications').get()
    const config = configDoc.exists ? configDoc.data() : {}
    const disabledTemplates: string[] = config?.disabledTemplates || []

    functions.logger.info('Loaded notification config', {
      disabledTemplates,
      configExists: configDoc.exists,
    })

    // 🔧 FIX: Convert to Sofia timezone (server runs on UTC)
    const sofiaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Sofia' }))

    functions.logger.info('Processing reminders...', {
      timestamp: now.toISOString(),
      sofiaTime: sofiaTime.toISOString(),
    })

    try {
      // ========================================
      // 1. LESSON REMINDERS (1 hour before)
      // ========================================
      const currentDay = sofiaTime.getDay() // 0 = Sunday, 1 = Monday, etc.
      const currentHour = sofiaTime.getHours()
      const currentMinute = sofiaTime.getMinutes()

      // Check if lesson_1h template is enabled
      const lesson1hEnabled = isTemplateEnabled(disabledTemplates, 'lesson_1h')
      if (!lesson1hEnabled) {
        functions.logger.info('lesson_1h template is disabled, skipping 1-hour reminders')
        stats.skipped++
      }

      // Check for lessons starting in the next 30-60 minutes
      const targetHour = currentMinute >= 30 ? currentHour + 1 : currentHour

      // Query groups with schedule on current day
      const groupsSnapshot = await admin
        .firestore()
        .collection('groups')
        .where('status', '==', 'active')
        .get()

      if (lesson1hEnabled) {
        for (const groupDoc of groupsSnapshot.docs) {
          const group = groupDoc.data()
          const schedule = group.schedule || []

          // Find lessons for today that match target time
          for (const slot of schedule) {
            // Check if this slot is for today
            const slotDay = slot.day || slot.dayOfWeek
            if (slotDay !== currentDay && slotDay !== getDayName(currentDay)) continue

            // Check if time matches (lesson starts in ~1 hour)
            const slotTime = slot.time || slot.startTime
            if (!slotTime) continue

            // Simple time comparison - check if lesson is within next hour
            const [slotHour] = slotTime.split(':').map(Number)
            if (slotHour !== targetHour) continue

            // Get teacher to notify
            const teacherId = group.teacherId
            if (!teacherId) continue

            // Check if already sent
            const reminderKey = `${groupDoc.id}-${currentDay}-${slotTime}`
            if (await wasReminderSentRecently(teacherId, 'lesson', reminderKey)) {
              continue
            }

            // Create notification for teacher
            try {
              await createNotification({
                userId: teacherId,
                type: 'lesson',
                title: `Урок след 1 час`,
                body: `${group.name} в ${slotTime}`,
                priority: 'medium',
                referenceType: 'group',
                referenceId: groupDoc.id,
                reminderKey,
              })
              stats.lessons++
              functions.logger.info(`Lesson reminder sent: ${group.name} at ${slotTime}`)
            } catch (err) {
              functions.logger.error(`Error sending lesson reminder:`, err)
              stats.errors++
            }

            // === PARENT NOTIFICATIONS FOR LESSON ===
            // Get students in this group to notify their parents
            try {
              const groupStudentsSnapshot = await admin
                .firestore()
                .collection('students')
                .where('groups', 'array-contains', group.name)
                .where('isDeleted', '!=', true)
                .get()

              for (const studentDoc of groupStudentsSnapshot.docs) {
                const student = studentDoc.data()
                const parentDocIds = student.parentIds || []

                // Resolve parent doc IDs to Auth user IDs
                const parentUserIds = await resolveParentUserIds(parentDocIds)

                for (const userId of parentUserIds) {
                  // Unique key for parent lesson reminder
                  const parentReminderKey = `${groupDoc.id}-${currentDay}-${slotTime}-parent-${userId}`

                  if (await wasReminderSentRecently(userId, 'lesson', parentReminderKey)) {
                    continue
                  }

                  try {
                    await createNotification({
                      userId,
                      type: 'lesson',
                      title: 'Имате урок след 1 час',
                      body: `${student.name} - ${group.name} в ${slotTime}`,
                      priority: 'medium',
                      referenceType: 'group',
                      referenceId: groupDoc.id,
                      reminderKey: parentReminderKey,
                    })
                    stats.lessons++
                  } catch (err) {
                    functions.logger.error(`Error sending parent lesson reminder:`, err)
                    stats.errors++
                  }
                }
              }
            } catch (err) {
              functions.logger.error(`Error fetching students for group ${group.name}:`, err)
            }
            // === END PARENT NOTIFICATIONS ===
          }
        }
      } // END if (lesson1hEnabled)

      // ========================================
      // 1b. PARENT LESSON REMINDERS - 1 DAY BEFORE
      // ========================================
      const lesson1dayEnabled = isTemplateEnabled(disabledTemplates, 'lesson_1day')
      if (!lesson1dayEnabled) {
        functions.logger.info('lesson_1day template is disabled, skipping 1-day reminders')
        stats.skipped++
      }

      if (lesson1dayEnabled) {
        // Check for lessons tomorrow at this time
        const tomorrowDay = (currentDay + 1) % 7
        const tomorrowGroups = await admin
          .firestore()
          .collection('groups')
          .where('status', '==', 'active')
          .get()

        for (const groupDoc of tomorrowGroups.docs) {
          const group = groupDoc.data()
          const schedule = group.schedule || []

          for (const slot of schedule) {
            const slotDay = slot.day || slot.dayOfWeek
            if (slotDay !== tomorrowDay && slotDay !== getDayName(tomorrowDay)) continue

            const slotTime = slot.time || slot.startTime
            if (!slotTime) continue

            // Check if lesson time matches current hour (so notification sent 24h before)
            const [slotHour] = slotTime.split(':').map(Number)
            if (slotHour !== currentHour) continue

            // Get students in this group to notify their parents
            try {
              const groupStudentsSnapshot = await admin
                .firestore()
                .collection('students')
                .where('groups', 'array-contains', group.name)
                .where('isDeleted', '!=', true)
                .get()

              for (const studentDoc of groupStudentsSnapshot.docs) {
                const student = studentDoc.data()
                const parentDocIds = student.parentIds || []

                // Resolve parent doc IDs to Auth user IDs
                const parentUserIds = await resolveParentUserIds(parentDocIds)

                for (const userId of parentUserIds) {
                  const parentReminderKey = `${groupDoc.id}-${tomorrowDay}-${slotTime}-parent-1day-${userId}`

                  if (await wasReminderSentRecently(userId, 'lesson', parentReminderKey)) {
                    continue
                  }

                  try {
                    await createNotification({
                      userId,
                      type: 'lesson',
                      title: 'Имате урок утре',
                      body: `${student.name} - ${group.name} в ${slotTime}`,
                      priority: 'low',
                      referenceType: 'group',
                      referenceId: groupDoc.id,
                      reminderKey: parentReminderKey,
                    })
                    stats.lessons++
                  } catch (err) {
                    functions.logger.error(`Error sending parent 1-day lesson reminder:`, err)
                    stats.errors++
                  }
                }
              }
            } catch (err) {
              functions.logger.error(
                `Error fetching students for 1-day reminder ${group.name}:`,
                err
              )
            }
          }
        }
      } // END if (lesson1dayEnabled)

      // ========================================
      // 1c. PARENT LESSON REMINDERS - 3 HOURS BEFORE
      // ========================================
      const lesson3hEnabled = isTemplateEnabled(disabledTemplates, 'lesson_3h')
      if (!lesson3hEnabled) {
        functions.logger.info('lesson_3h template is disabled, skipping 3-hour reminders')
        stats.skipped++
      }

      if (lesson3hEnabled) {
        // Check for lessons starting in 3 hours
        const threeHoursFromNow = (currentHour + 3) % 24

        for (const groupDoc of groupsSnapshot.docs) {
          const group = groupDoc.data()
          const schedule = group.schedule || []

          for (const slot of schedule) {
            const slotDay = slot.day || slot.dayOfWeek
            if (slotDay !== currentDay && slotDay !== getDayName(currentDay)) continue

            const slotTime = slot.time || slot.startTime
            if (!slotTime) continue

            const [slotHour] = slotTime.split(':').map(Number)
            if (slotHour !== threeHoursFromNow) continue

            // Get students in this group to notify their parents
            try {
              const groupStudentsSnapshot = await admin
                .firestore()
                .collection('students')
                .where('groups', 'array-contains', group.name)
                .where('isDeleted', '!=', true)
                .get()

              for (const studentDoc of groupStudentsSnapshot.docs) {
                const student = studentDoc.data()
                const parentDocIds = student.parentIds || []

                // Resolve parent doc IDs to Auth user IDs
                const parentUserIds = await resolveParentUserIds(parentDocIds)

                for (const userId of parentUserIds) {
                  const parentReminderKey = `${groupDoc.id}-${currentDay}-${slotTime}-parent-3hr-${userId}`

                  if (await wasReminderSentRecently(userId, 'lesson', parentReminderKey)) {
                    continue
                  }

                  try {
                    await createNotification({
                      userId,
                      type: 'lesson',
                      title: 'Имате урок след 3 часа',
                      body: `${student.name} - ${group.name} в ${slotTime}`,
                      priority: 'medium',
                      referenceType: 'group',
                      referenceId: groupDoc.id,
                      reminderKey: parentReminderKey,
                    })
                    stats.lessons++
                  } catch (err) {
                    functions.logger.error(`Error sending parent 3-hour lesson reminder:`, err)
                    stats.errors++
                  }
                }
              }
            } catch (err) {
              functions.logger.error(
                `Error fetching students for 3-hour reminder ${group.name}:`,
                err
              )
            }
          }
        }
      } // END if (lesson3hEnabled)

      // ========================================
      // 2. PAYMENT REMINDERS (7, 3, 1 days before due)
      // ========================================
      // Check which payment reminder intervals are enabled
      const payment7dEnabled = isTemplateEnabled(disabledTemplates, 'payment_reminder_7days')
      const payment3dEnabled = isTemplateEnabled(disabledTemplates, 'payment_reminder_3days')
      const payment1dEnabled = isTemplateEnabled(disabledTemplates, 'payment_reminder_1day')

      if (!payment7dEnabled && !payment3dEnabled && !payment1dEnabled) {
        functions.logger.info('All payment reminder templates are disabled')
        stats.skipped++
      }

      // Date variables for payment and homework reminders
      const sevenDaysFromNow = new Date()
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7)
      sevenDaysFromNow.setHours(23, 59, 59, 999)

      const threeDaysFromNow = new Date()
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3)
      threeDaysFromNow.setHours(23, 59, 59, 999)

      const oneDayFromNow = new Date()
      oneDayFromNow.setDate(oneDayFromNow.getDate() + 1)
      oneDayFromNow.setHours(23, 59, 59, 999)

      const twoDaysFromNow = new Date()
      twoDaysFromNow.setDate(twoDaysFromNow.getDate() + 2)
      twoDaysFromNow.setHours(0, 0, 0, 0)

      // Query all students with upcoming due dates (next 8 days)
      const eightDaysFromNow = new Date()
      eightDaysFromNow.setDate(eightDaysFromNow.getDate() + 8)

      const studentsSnapshot = await admin
        .firestore()
        .collection('students')
        .where('isDeleted', '!=', true)
        .where('dueDate', '>=', admin.firestore.Timestamp.fromDate(now))
        .where('dueDate', '<=', admin.firestore.Timestamp.fromDate(eightDaysFromNow))
        .get()

      for (const studentDoc of studentsSnapshot.docs) {
        const student = studentDoc.data()
        const dueDate = student.dueDate?.toDate?.() || new Date(student.dueDate)

        // Calculate days until due
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

        // Determine which template key to check based on days
        let templateKey = ''
        let shouldSend = false

        if (daysUntilDue === 7 && payment7dEnabled) {
          templateKey = 'payment_reminder_7days'
          shouldSend = true
        } else if (daysUntilDue === 3 && payment3dEnabled) {
          templateKey = 'payment_reminder_3days'
          shouldSend = true
        } else if (daysUntilDue === 1 && payment1dEnabled) {
          templateKey = 'payment_reminder_1day'
          shouldSend = true
        }

        if (!shouldSend) continue

        // Get all admins and teachers to notify
        const usersSnapshot = await admin
          .firestore()
          .collection('users')
          .where('role', 'in', ['admin', 'teacher'])
          .where('isActive', '==', true)
          .get()

        for (const userDoc of usersSnapshot.docs) {
          const userId = userDoc.id

          // Check if already sent - use templateKey in reminderKey for specificity
          const reminderKey = `${studentDoc.id}-${templateKey}`
          if (await wasReminderSentRecently(userId, 'payment_reminder', reminderKey)) {
            continue
          }

          try {
            await createNotification({
              userId,
              type: 'payment_reminder',
              title: daysUntilDue === 1 ? 'Плащане утре!' : `Плащане след ${daysUntilDue} дни`,
              body: `${student.name} - ${student.fee || 0} лв.`,
              priority: daysUntilDue <= 1 ? 'high' : 'medium',
              referenceType: 'student',
              referenceId: studentDoc.id,
              reminderKey,
            })
            stats.payments++
          } catch (err) {
            functions.logger.error(`Error sending payment reminder:`, err)
            stats.errors++
          }
        }

        // === PARENT PAYMENT NOTIFICATIONS ===
        const parentDocIds = student.parentIds || []
        // Resolve parent doc IDs to Auth user IDs
        const parentUserIds = await resolveParentUserIds(parentDocIds)

        for (const userId of parentUserIds) {
          const reminderKey = `${studentDoc.id}-${templateKey}`
          if (await wasReminderSentRecently(userId, 'payment_reminder', reminderKey)) {
            continue
          }

          try {
            await createNotification({
              userId,
              type: 'payment_reminder',
              title:
                daysUntilDue === 1 ? 'Плащане утре!' : `Предстои плащане след ${daysUntilDue} дни`,
              body: `${student.name} - ${student.fee || 0} лв.`,
              priority: daysUntilDue <= 1 ? 'high' : 'medium',
              referenceType: 'student',
              referenceId: studentDoc.id,
              reminderKey,
            })
            stats.payments++
          } catch (err) {
            functions.logger.error(`Error sending parent payment reminder:`, err)
            stats.errors++
          }
        }
        // === END PARENT PAYMENT NOTIFICATIONS ===
      }

      // ========================================
      // 2b. OVERDUE PAYMENT NOTIFICATIONS (for parents)
      // ========================================
      // Check which overdue intervals are enabled
      const overdue1dEnabled = isTemplateEnabled(disabledTemplates, 'payment_overdue_1day')
      const overdue3dEnabled = isTemplateEnabled(disabledTemplates, 'payment_overdue_3days')
      const overdue7dEnabled = isTemplateEnabled(disabledTemplates, 'payment_overdue_7days')

      if (!overdue1dEnabled && !overdue3dEnabled && !overdue7dEnabled) {
        functions.logger.info('All overdue payment templates are disabled')
      } else {
        // Query students with overdue payments (dueDate < today)
        const overdueSnapshot = await admin
          .firestore()
          .collection('students')
          .where('isDeleted', '!=', true)
          .where('dueDate', '<', admin.firestore.Timestamp.fromDate(now))
          .get()

        for (const studentDoc of overdueSnapshot.docs) {
          const student = studentDoc.data()
          const dueDate = student.dueDate?.toDate?.() || new Date(student.dueDate)

          // Calculate days overdue
          const daysOverdue = Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))

          // Determine which template key to check based on days overdue
          let templateKey = ''
          let shouldSend = false

          if (daysOverdue === 1 && overdue1dEnabled) {
            templateKey = 'payment_overdue_1day'
            shouldSend = true
          } else if (daysOverdue === 3 && overdue3dEnabled) {
            templateKey = 'payment_overdue_3days'
            shouldSend = true
          } else if (daysOverdue === 7 && overdue7dEnabled) {
            templateKey = 'payment_overdue_7days'
            shouldSend = true
          }

          if (!shouldSend) continue

          // Check if this student has already paid this month
          const thisMonth = now.getMonth()
          const thisYear = now.getFullYear()
          const paymentsSnapshot = await admin
            .firestore()
            .collection('payments')
            .where('studentId', '==', studentDoc.id)
            .get()

          const thisMonthPayments = paymentsSnapshot.docs
            .filter((p) => {
              const paymentDate = p.data().date?.toDate?.() || new Date(p.data().date)
              return paymentDate.getMonth() === thisMonth && paymentDate.getFullYear() === thisYear
            })
            .reduce((sum, p) => sum + (p.data().amount || 0), 0)

          // Skip if already paid
          if (thisMonthPayments >= (student.fee || 0)) continue

          // Notify parents
          const parentDocIds = student.parentIds || []
          // Resolve parent doc IDs to Auth user IDs
          const parentUserIds = await resolveParentUserIds(parentDocIds)

          for (const userId of parentUserIds) {
            const reminderKey = `${studentDoc.id}-${templateKey}`
            if (await wasReminderSentRecently(userId, 'payment_overdue', reminderKey)) {
              continue
            }

            try {
              // Use template system for customizable text and channels
              const variant = templateKey.replace('payment_overdue_', '')
              const rendered = await renderNotificationFromTemplate(
                'payment_overdue',
                variant,
                {
                  studentName: student.name || 'Ученик',
                  amount: student.fee || 0,
                  daysOverdue,
                },
                {
                  title:
                    daysOverdue === 1 ? 'Просрочено плащане!' : `Просрочено с ${daysOverdue} дни`,
                  body: `${student.name} - ${student.fee || 0} лв.`,
                }
              )

              await createNotification({
                userId,
                type: 'payment_overdue',
                title: rendered.title,
                body: rendered.body,
                priority: rendered.priority,
                referenceType: 'student',
                referenceId: studentDoc.id,
                reminderKey,
                channels: rendered.channels,
              })
              stats.payments++
            } catch (err) {
              functions.logger.error(`Error sending overdue payment notification:`, err)
              stats.errors++
            }
          }
        }
      }

      // ========================================
      // 3. HOMEWORK REMINDERS (2 days before due)
      // ========================================
      const homeworkSnapshot = await admin
        .firestore()
        .collection('homework')
        .where('status', '==', 'active')
        .where('dueDate', '>=', admin.firestore.Timestamp.fromDate(twoDaysFromNow))
        .where('dueDate', '<=', admin.firestore.Timestamp.fromDate(threeDaysFromNow))
        .get()

      for (const hwDoc of homeworkSnapshot.docs) {
        const homework = hwDoc.data()
        const dueDate = homework.dueDate?.toDate?.() || new Date(homework.dueDate)
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

        // Notify the assigned teacher or all admins
        const teacherId = homework.teacherId || homework.createdBy

        if (teacherId) {
          if (await wasReminderSentRecently(teacherId, 'homework', hwDoc.id)) {
            continue
          }

          try {
            await createNotification({
              userId: teacherId,
              type: 'homework',
              title: `Домашно до ${daysUntilDue} дни`,
              body: `${homework.title} - ${homework.studentName || 'Ученик'}`,
              priority: 'medium',
              referenceType: 'homework',
              referenceId: hwDoc.id,
            })
            stats.homework++
          } catch (err) {
            functions.logger.error(`Error sending homework reminder:`, err)
            stats.errors++
          }
        }
      }

      functions.logger.info('Reminders processed', stats)
      return stats
    } catch (error) {
      functions.logger.error('Error processing reminders:', error)
      throw error
    }
  })

// ============================================================================
// CALLABLE FUNCTION - Trigger Reminders Manually (Admin Only)
// ============================================================================

/**
 * Callable function to manually trigger reminder processing
 * For testing purposes - admin only
 */
export const triggerRemindersManually = functions
  .region('europe-west1')
  .https.onCall(async (data, context) => {
    // Check authentication
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated')
    }

    // 🔒 SECURITY: Rate limit admin operations
    await checkRateLimit(context, 'triggerRemindersManually', 'admin')

    // Check if caller is admin - first check claims, then fallback to Firestore
    const callerToken = context.auth.token
    let isAdmin = callerToken?.role === 'admin'

    // Fallback: check Firestore if claims are not set
    if (!isAdmin) {
      const userDoc = await admin.firestore().collection('users').doc(context.auth.uid).get()
      const userData = userDoc.data()
      isAdmin = userData?.role === 'admin'
      functions.logger.info(
        `Admin check fallback for ${context.auth.uid}: Firestore role = ${userData?.role}`
      )
    }

    if (!isAdmin) {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Only admins can trigger reminders manually'
      )
    }

    const now = new Date()
    const stats = { lessons: 0, payments: 0, homework: 0, errors: 0 }

    functions.logger.info('Manual reminder trigger by:', context.auth.uid)

    try {
      // Same logic as processReminders but simplified for testing
      const currentDay = now.getDay()
      const currentHour = now.getHours()
      const currentMinute = now.getMinutes()
      const targetHour = currentMinute >= 30 ? currentHour + 1 : currentHour

      // 1. LESSON REMINDERS
      const groupsSnapshot = await admin
        .firestore()
        .collection('groups')
        .where('status', '==', 'active')
        .get()

      for (const groupDoc of groupsSnapshot.docs) {
        const group = groupDoc.data()
        const schedule = group.schedule || []

        for (const slot of schedule) {
          const slotDay = slot.day || slot.dayOfWeek
          if (slotDay !== currentDay && slotDay !== getDayName(currentDay)) continue

          const slotTime = slot.time || slot.startTime
          if (!slotTime) continue

          const [slotHour] = slotTime.split(':').map(Number)
          if (slotHour !== targetHour) continue

          const teacherId = group.teacherId
          if (!teacherId) continue

          const reminderKey = `${groupDoc.id}-${currentDay}-${slotTime}`
          if (await wasReminderSentRecently(teacherId, 'lesson', reminderKey)) {
            continue
          }

          try {
            await createNotification({
              userId: teacherId,
              type: 'lesson',
              title: `Урок след 1 час`,
              body: `${group.name} в ${slotTime}`,
              priority: 'medium',
              referenceType: 'group',
              referenceId: groupDoc.id,
              reminderKey,
            })
            stats.lessons++
          } catch (err) {
            stats.errors++
          }
        }
      }

      // 2. PAYMENT REMINDERS
      const threeDaysFromNow = new Date()
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3)
      threeDaysFromNow.setHours(23, 59, 59, 999)

      const twoDaysFromNow = new Date()
      twoDaysFromNow.setDate(twoDaysFromNow.getDate() + 2)
      twoDaysFromNow.setHours(0, 0, 0, 0)

      functions.logger.info('Payment reminder date range:', {
        twoDaysFromNow: twoDaysFromNow.toISOString(),
        threeDaysFromNow: threeDaysFromNow.toISOString(),
      })

      // Query students with dueDate in range
      const studentsSnapshot = await admin
        .firestore()
        .collection('students')
        .where('dueDate', '>=', admin.firestore.Timestamp.fromDate(twoDaysFromNow))
        .where('dueDate', '<=', admin.firestore.Timestamp.fromDate(threeDaysFromNow))
        .get()

      functions.logger.info(`Found ${studentsSnapshot.size} students with dueDate in range`)

      for (const studentDoc of studentsSnapshot.docs) {
        const student = studentDoc.data()

        // Skip deleted students (client-side filter since isDeleted might be undefined)
        if (student.isDeleted === true) continue

        const dueDate = student.dueDate?.toDate?.() || new Date(student.dueDate)
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

        const usersSnapshot = await admin
          .firestore()
          .collection('users')
          .where('role', 'in', ['admin', 'teacher'])
          .where('isActive', '==', true)
          .get()

        for (const userDoc of usersSnapshot.docs) {
          const userId = userDoc.id

          if (await wasReminderSentRecently(userId, 'payment_reminder', studentDoc.id)) {
            continue
          }

          try {
            await createNotification({
              userId,
              type: 'payment_reminder',
              title: `Плащане след ${daysUntilDue} дни`,
              body: `${student.name} - ${student.fee || 0} лв.`,
              priority: daysUntilDue <= 1 ? 'high' : 'medium',
              referenceType: 'student',
              referenceId: studentDoc.id,
            })
            stats.payments++
          } catch (err) {
            stats.errors++
          }
        }
      }

      // 3. HOMEWORK REMINDERS
      const homeworkSnapshot = await admin
        .firestore()
        .collection('homework')
        .where('status', '==', 'active')
        .where('dueDate', '>=', admin.firestore.Timestamp.fromDate(twoDaysFromNow))
        .where('dueDate', '<=', admin.firestore.Timestamp.fromDate(threeDaysFromNow))
        .get()

      for (const hwDoc of homeworkSnapshot.docs) {
        const homework = hwDoc.data()
        const dueDate = homework.dueDate?.toDate?.() || new Date(homework.dueDate)
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

        const teacherId = homework.teacherId || homework.createdBy

        if (teacherId) {
          if (await wasReminderSentRecently(teacherId, 'homework', hwDoc.id)) {
            continue
          }

          try {
            await createNotification({
              userId: teacherId,
              type: 'homework',
              title: `Домашно до ${daysUntilDue} дни`,
              body: `${homework.title} - ${homework.studentName || 'Ученик'}`,
              priority: 'medium',
              referenceType: 'homework',
              referenceId: hwDoc.id,
            })
            stats.homework++
          } catch (err) {
            stats.errors++
          }
        }
      }

      functions.logger.info('Manual reminders processed', stats)

      return {
        success: true,
        message: `Напомняния обработени: ${stats.lessons} урока, ${stats.payments} плащания, ${stats.homework} домашни`,
        stats,
      }
    } catch (error) {
      functions.logger.error('Error in manual reminder trigger:', error)
      throw new functions.https.HttpsError(
        'internal',
        `Failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================================================
// INVENTORY LOW STOCK TRIGGER
// ============================================================================

/**
 * Cloud Function triggered when inventory item is updated
 * Sends notification to admins when stock falls below minimum
 */
export const onInventoryUpdate = functions
  .region('europe-west1')
  .firestore.document('inventory/{itemId}')
  .onUpdate(async (change, context) => {
    const itemId = context.params.itemId
    const before = change.before.data()
    const after = change.after.data()

    // Only trigger if currentStock changed
    if (before.currentStock === after.currentStock) {
      return null
    }

    // Check if stock is now below minimum
    const currentStock = after.currentStock || 0
    const minimumStock = after.minimumStock || 0

    // Only notify if:
    // 1. Current stock is at or below minimum
    // 2. Stock was above minimum before (to avoid repeated notifications)
    const wasAboveMinimum = (before.currentStock || 0) > minimumStock
    const isAtOrBelowMinimum = currentStock <= minimumStock

    if (!isAtOrBelowMinimum || !wasAboveMinimum) {
      return null
    }

    functions.logger.info(`Low stock alert: ${after.name} (${currentStock}/${minimumStock})`)

    try {
      // Check if inventory alerts are enabled in system config
      const configDoc = await admin
        .firestore()
        .collection('system_config')
        .doc('notifications')
        .get()

      if (configDoc.exists) {
        const config = configDoc.data()
        if (config?.inventoryAlertEnabled === false) {
          functions.logger.info('Inventory alerts disabled in system config')
          return null
        }
      }

      // Get all active admins
      const adminsSnapshot = await admin
        .firestore()
        .collection('users')
        .where('role', '==', 'admin')
        .where('isActive', '==', true)
        .get()

      const notifications: Promise<string>[] = []

      for (const adminDoc of adminsSnapshot.docs) {
        const adminId = adminDoc.id

        // Check if already notified recently
        if (await wasReminderSentRecently(adminId, 'inventory_low', itemId)) {
          continue
        }

        notifications.push(
          createNotification({
            userId: adminId,
            type: 'inventory_low',
            title: 'Ниска наличност',
            body: `${after.name}: ${currentStock} бр. (минимум: ${minimumStock})`,
            priority: currentStock === 0 ? 'critical' : 'high',
            referenceType: 'inventory',
            referenceId: itemId,
          })
        )
      }

      const results = await Promise.all(notifications)
      functions.logger.info(`Low stock notifications sent: ${results.length}`)

      return { sent: results.length }
    } catch (error) {
      functions.logger.error(`Error sending low stock alert for ${itemId}:`, error)
      return null
    }
  })

/**
 * Cloud Function triggered when inventory item is created with low stock
 */
export const onInventoryCreate = functions
  .region('europe-west1')
  .firestore.document('inventory/{itemId}')
  .onCreate(async (snap, context) => {
    const itemId = context.params.itemId
    const item = snap.data()

    const currentStock = item.currentStock || 0
    const minimumStock = item.minimumStock || 0

    // Only notify if created with stock at or below minimum
    if (currentStock > minimumStock) {
      return null
    }

    functions.logger.info(`New item with low stock: ${item.name} (${currentStock}/${minimumStock})`)

    try {
      // Check system config
      const configDoc = await admin
        .firestore()
        .collection('system_config')
        .doc('notifications')
        .get()

      if (configDoc.exists) {
        const config = configDoc.data()
        if (config?.inventoryAlertEnabled === false) {
          return null
        }
      }

      // Get all active admins
      const adminsSnapshot = await admin
        .firestore()
        .collection('users')
        .where('role', '==', 'admin')
        .where('isActive', '==', true)
        .get()

      const notifications: Promise<string>[] = []

      for (const adminDoc of adminsSnapshot.docs) {
        notifications.push(
          createNotification({
            userId: adminDoc.id,
            type: 'inventory_low',
            title: 'Нов артикул с ниска наличност',
            body: `${item.name}: ${currentStock} бр. (минимум: ${minimumStock})`,
            priority: currentStock === 0 ? 'critical' : 'high',
            referenceType: 'inventory',
            referenceId: itemId,
          })
        )
      }

      await Promise.all(notifications)
      functions.logger.info(`Low stock notifications for new item: ${notifications.length}`)

      return { sent: notifications.length }
    } catch (error) {
      functions.logger.error(`Error sending low stock alert for new item ${itemId}:`, error)
      return null
    }
  })

// ============================================================================
// EVENT RESCHEDULE TRIGGER
// ============================================================================

/**
 * Cloud Function triggered when an event is updated
 * Handles rescheduling: cancels old reminders, creates new ones, notifies users
 */
export const onEventUpdate = functions
  .region('europe-west1')
  .firestore.document('events/{eventId}')
  .onUpdate(async (change, context) => {
    const eventId = context.params.eventId
    const before = change.before.data()
    const after = change.after.data()

    // Check if startTime changed
    const beforeStartTime = before.startTime?.toDate?.()?.getTime() || before.startTime
    const afterStartTime = after.startTime?.toDate?.()?.getTime() || after.startTime

    if (beforeStartTime === afterStartTime) {
      // No time change, nothing to do
      return null
    }

    functions.logger.info(
      `Event ${eventId} rescheduled from ${beforeStartTime} to ${afterStartTime}`
    )

    try {
      const db = admin.firestore()
      const batch = db.batch()

      // 1. Cancel all pending scheduled reminders for this event
      const pendingReminders = await db
        .collection('scheduledReminders')
        .where('referenceType', '==', 'event')
        .where('referenceId', '==', eventId)
        .where('status', '==', 'pending')
        .get()

      let cancelledCount = 0
      for (const reminderDoc of pendingReminders.docs) {
        batch.update(reminderDoc.ref, {
          status: 'cancelled',
          cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
          cancelReason: 'event_rescheduled',
          originalTargetTime: reminderDoc.data().targetTime,
        })
        cancelledCount++
      }

      functions.logger.info(`Cancelled ${cancelledCount} pending reminders for event ${eventId}`)

      // Commit cancellations
      if (cancelledCount > 0) {
        await batch.commit()
      }

      // 2. Get users who should receive notifications about this event
      // For events, typically all users assigned to the event or group
      const eventGroupId = after.groupId
      const assignedUsers: string[] = after.assignedTo || []

      // If event has a group, get teachers assigned to that group
      let usersToNotify: string[] = [...assignedUsers]

      if (eventGroupId) {
        const groupDoc = await db.collection('groups').doc(eventGroupId).get()
        if (groupDoc.exists) {
          const groupData = groupDoc.data()
          const groupTeachers = groupData?.teachers || []
          usersToNotify = [...new Set([...usersToNotify, ...groupTeachers])]
        }
      }

      // Also notify admins
      const adminsSnapshot = await db
        .collection('users')
        .where('role', '==', 'admin')
        .where('isActive', '==', true)
        .get()

      const adminIds = adminsSnapshot.docs.map((d) => d.id)
      usersToNotify = [...new Set([...usersToNotify, ...adminIds])]

      functions.logger.info(`Users to notify about reschedule: ${usersToNotify.length}`)

      // 3. Send "Event rescheduled" notification to all relevant users
      const eventTitle = after.title || after.name || 'Събитие'
      const newDate = after.startTime?.toDate?.() || new Date(afterStartTime)
      const formattedDate = newDate.toLocaleDateString('bg-BG', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })

      const notifications: Promise<string>[] = []

      for (const userId of usersToNotify) {
        // Check if already notified recently about this reschedule
        if (await wasReminderSentRecently(userId, 'event_rescheduled', eventId, 1)) {
          continue
        }

        notifications.push(
          createNotification({
            userId,
            type: 'event_rescheduled',
            title: 'Събитие преместено',
            body: `"${eventTitle}" е преместено на ${formattedDate}`,
            priority: 'high',
            referenceType: 'event',
            referenceId: eventId,
          })
        )
      }

      const notificationResults = await Promise.all(notifications)
      functions.logger.info(`Reschedule notifications sent: ${notificationResults.length}`)

      // 4. Create new scheduled reminders for the new time
      // Get system config for default reminder intervals
      const configDoc = await db.collection('system_config').doc('notifications').get()
      const defaultReminders = configDoc.exists
        ? configDoc.data()?.defaults?.eventReminders || [1440, 60]
        : [1440, 60] // 1 day and 1 hour before

      let newRemindersCount = 0
      const newTargetTime = admin.firestore.Timestamp.fromDate(newDate)

      for (const userId of usersToNotify) {
        // Get user's preferences
        const userSettingsDoc = await db.collection('userNotificationSettings').doc(userId).get()
        const userPrefs = userSettingsDoc.exists ? userSettingsDoc.data() : null
        const reminderMinutes = userPrefs?.preferences?.events?.reminderMinutes || defaultReminders

        // Only create reminders if events are enabled for this user
        if (userPrefs?.preferences?.events?.enabled === false) {
          continue
        }

        for (const minutesBefore of reminderMinutes) {
          const reminderTime = new Date(newDate.getTime() - minutesBefore * 60 * 1000)

          // Only create if reminder time is in the future
          if (reminderTime > new Date()) {
            await db.collection('scheduledReminders').add({
              type: 'event',
              userId,
              userRole: 'teacher', // Will be updated based on actual user role if needed
              referenceType: 'event',
              referenceId: eventId,
              referenceTitle: eventTitle,
              targetTime: newTargetTime,
              reminderTime: admin.firestore.Timestamp.fromDate(reminderTime),
              intervalMinutes: minutesBefore,
              status: 'pending',
              createdAt: admin.firestore.FieldValue.serverTimestamp(),
            })
            newRemindersCount++
          }
        }
      }

      functions.logger.info(
        `Created ${newRemindersCount} new reminders for rescheduled event ${eventId}`
      )

      return {
        cancelled: cancelledCount,
        notified: notificationResults.length,
        newReminders: newRemindersCount,
      }
    } catch (error) {
      functions.logger.error(`Error handling event reschedule for ${eventId}:`, error)
      return null
    }
  })

// ============================================================================
// EMAIL DIGEST FUNCTIONS
// ============================================================================

/**
 * Interface for digest configuration
 */
interface DigestConfig {
  enabled: boolean
  hour: number
  dayOfWeek?: number
  types: string[]
}

/**
 * Get upcoming items for digest email
 */
async function getUpcomingItems(
  types: string[],
  daysAhead: number = 7
): Promise<{
  lessons: any[]
  payments: any[]
  homework: any[]
  events: any[]
}> {
  const db = admin.firestore()
  const now = new Date()
  const endDate = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000)

  const result = {
    lessons: [] as any[],
    payments: [] as any[],
    homework: [] as any[],
    events: [] as any[],
  }

  try {
    // Get lessons (from groups schedule) - today and tomorrow
    if (types.includes('lesson')) {
      const groupsSnapshot = await db.collection('groups').where('status', '==', 'active').get()

      // Bulgarian day names matching the Group.schedule.dayOfWeek values
      const dayNamesBG = [
        'Неделя',
        'Понеделник',
        'Вторник',
        'Сряда',
        'Четвъртък',
        'Петък',
        'Събота',
      ]

      for (const groupDoc of groupsSnapshot.docs) {
        const group = groupDoc.data()
        const schedule = group.schedule || []

        // Check if group has lessons today or in next few days
        for (let i = 0; i < 3; i++) {
          const checkDate = new Date(now.getTime() + i * 24 * 60 * 60 * 1000)
          const dayNameBG = dayNamesBG[checkDate.getDay()]
          const daySchedule = schedule.find((s: any) => s.dayOfWeek === dayNameBG)

          if (daySchedule) {
            result.lessons.push({
              groupName: group.name,
              day: dayNameBG,
              date: checkDate.toLocaleDateString('bg-BG', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }),
              time: daySchedule.startTime || 'Не е зададено',
              room: daySchedule.location || '',
            })
          }
        }
      }
    }

    // Get upcoming payment deadlines
    if (types.includes('payment_reminder')) {
      const studentsSnapshot = await db.collection('students').where('isDeleted', '!=', true).get()

      for (const studentDoc of studentsSnapshot.docs) {
        const student = studentDoc.data()
        if (student.dueDate) {
          const dueDate = student.dueDate.toDate
            ? student.dueDate.toDate()
            : new Date(student.dueDate)
          if (dueDate >= now && dueDate <= endDate) {
            result.payments.push({
              studentName: student.name,
              dueDate: dueDate.toLocaleDateString('bg-BG', { day: 'numeric', month: 'long' }),
              amount: student.monthlyFee || 0,
            })
          }
        }
      }
    }

    // Get homework deadlines
    if (types.includes('homework')) {
      const homeworkSnapshot = await db
        .collection('homework')
        .where('deadline', '>=', admin.firestore.Timestamp.fromDate(now))
        .where('deadline', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .get()

      for (const homeworkDoc of homeworkSnapshot.docs) {
        const homework = homeworkDoc.data()
        const deadline = homework.deadline.toDate()
        result.homework.push({
          title: homework.title,
          groupName: homework.groupName || 'Група',
          deadline: deadline.toLocaleDateString('bg-BG', { day: 'numeric', month: 'long' }),
        })
      }
    }

    // Get upcoming events
    if (types.includes('event')) {
      const eventsSnapshot = await db
        .collection('events')
        .where('startTime', '>=', admin.firestore.Timestamp.fromDate(now))
        .where('startTime', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .get()

      for (const eventDoc of eventsSnapshot.docs) {
        const event = eventDoc.data()
        const startTime = event.startTime.toDate()
        result.events.push({
          title: event.title || event.name,
          date: startTime.toLocaleDateString('bg-BG', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          time: startTime.toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' }),
        })
      }
    }
  } catch (error) {
    functions.logger.error('Error getting upcoming items for digest:', error)
  }

  return result
}

/**
 * Generate HTML for digest email
 */
function generateDigestHtml(
  items: {
    lessons: any[]
    payments: any[]
    homework: any[]
    events: any[]
  },
  isWeekly: boolean
): string {
  const title = isWeekly ? 'Седмичен преглед' : 'Дневен преглед'

  let sectionsHtml = ''

  // Lessons section
  if (items.lessons.length > 0) {
    sectionsHtml += `
      <div style="margin-bottom: 24px;">
        <h3 style="color: #374151; font-size: 16px; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 2px solid #3b82f6;">
          📚 Предстоящи уроци (${items.lessons.length})
        </h3>
        <ul style="margin: 0; padding-left: 20px;">
          ${items.lessons
            .map(
              (l) => `
            <li style="color: #4b5563; margin-bottom: 8px;">
              <strong>${l.groupName}</strong> - ${l.date}, ${l.time}
              ${l.room ? `(Зала: ${l.room})` : ''}
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `
  }

  // Payments section
  if (items.payments.length > 0) {
    sectionsHtml += `
      <div style="margin-bottom: 24px;">
        <h3 style="color: #374151; font-size: 16px; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 2px solid #f59e0b;">
          💳 Предстоящи плащания (${items.payments.length})
        </h3>
        <ul style="margin: 0; padding-left: 20px;">
          ${items.payments
            .map(
              (p) => `
            <li style="color: #4b5563; margin-bottom: 8px;">
              <strong>${p.studentName}</strong> - до ${p.dueDate}
              ${p.amount ? `(${p.amount} лв.)` : ''}
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `
  }

  // Homework section
  if (items.homework.length > 0) {
    sectionsHtml += `
      <div style="margin-bottom: 24px;">
        <h3 style="color: #374151; font-size: 16px; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 2px solid #ef4444;">
          📝 Крайни срокове за домашни (${items.homework.length})
        </h3>
        <ul style="margin: 0; padding-left: 20px;">
          ${items.homework
            .map(
              (h) => `
            <li style="color: #4b5563; margin-bottom: 8px;">
              <strong>${h.title}</strong> (${h.groupName}) - до ${h.deadline}
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `
  }

  // Events section
  if (items.events.length > 0) {
    sectionsHtml += `
      <div style="margin-bottom: 24px;">
        <h3 style="color: #374151; font-size: 16px; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 2px solid #10b981;">
          🎉 Предстоящи събития (${items.events.length})
        </h3>
        <ul style="margin: 0; padding-left: 20px;">
          ${items.events
            .map(
              (e) => `
            <li style="color: #4b5563; margin-bottom: 8px;">
              <strong>${e.title}</strong> - ${e.date}, ${e.time}
            </li>
          `
            )
            .join('')}
        </ul>
      </div>
    `
  }

  // Empty state
  if (!sectionsHtml) {
    sectionsHtml = `
      <p style="color: #6b7280; text-align: center; padding: 20px;">
        Няма предстоящи събития за този период.
      </p>
    `
  }

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 24px; border-radius: 8px 8px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px;">📋 ${title}</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0 0; font-size: 14px;">
          Учебен център Светлинки - ${new Date().toLocaleDateString('bg-BG', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>
      <div style="background: #f9fafb; padding: 24px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none;">
        ${sectionsHtml}
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
        <p style="color: #9ca3af; font-size: 12px; margin: 0; text-align: center;">
          Това е автоматичен имейл от Светлинки.<br />
          За да промените настройките, влезте в системата.
        </p>
      </div>
    </div>
  `
}

/**
 * Send digest to all users with email enabled
 */
async function sendDigestToUsers(isWeekly: boolean, types: string[]): Promise<number> {
  const db = admin.firestore()
  let sentCount = 0

  try {
    // Get all users with email channel enabled
    const usersSnapshot = await db.collection('users').where('isActive', '==', true).get()

    // Get upcoming items
    const daysAhead = isWeekly ? 7 : 3
    const items = await getUpcomingItems(types, daysAhead)

    // Check if there's anything to report
    const hasContent =
      items.lessons.length > 0 ||
      items.payments.length > 0 ||
      items.homework.length > 0 ||
      items.events.length > 0

    if (!hasContent) {
      functions.logger.info('No items for digest, skipping send')
      return 0
    }

    // Generate email content
    const html = generateDigestHtml(items, isWeekly)
    const subject = isWeekly
      ? `Светлинки: Седмичен преглед - ${new Date().toLocaleDateString('bg-BG')}`
      : `Светлинки: Дневен преглед - ${new Date().toLocaleDateString('bg-BG')}`

    // Send to each user with email enabled
    for (const userDoc of usersSnapshot.docs) {
      const user = userDoc.data()
      const userId = userDoc.id

      // Check if user has email enabled
      const settingsDoc = await db.collection('userNotificationSettings').doc(userId).get()
      const settings = settingsDoc.exists ? settingsDoc.data() : null

      if (settings?.channels?.email === false) {
        continue
      }

      if (!user.email) {
        continue
      }

      // Send email
      await sendEmailNotification({
        to: user.email,
        subject,
        body: `${isWeekly ? 'Седмичен' : 'Дневен'} преглед от Светлинки`,
        html,
      })

      sentCount++
    }

    functions.logger.info(`Digest sent to ${sentCount} users`)
  } catch (error) {
    functions.logger.error('Error sending digest:', error)
  }

  return sentCount
}

/**
 * Scheduled function to send daily digest
 * Runs every hour and checks if it's time to send
 */
export const sendDailyDigest = functions
  .region('europe-west1')
  .pubsub.schedule('0 * * * *') // Every hour at minute 0
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const db = admin.firestore()

    try {
      // Get digest config
      const configDoc = await db.collection('system_config').doc('notifications').get()
      const config = configDoc.exists ? configDoc.data() : null
      const dailyDigest = config?.dailyDigest as DigestConfig | undefined

      if (!dailyDigest?.enabled) {
        functions.logger.info('Daily digest is disabled')
        return null
      }

      // Check if it's the right hour
      const now = new Date()
      const sofiaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Sofia' }))
      const currentHour = sofiaTime.getHours()

      if (currentHour !== dailyDigest.hour) {
        functions.logger.info(
          `Not time for daily digest (current: ${currentHour}, configured: ${dailyDigest.hour})`
        )
        return null
      }

      functions.logger.info('Sending daily digest...')
      const sentCount = await sendDigestToUsers(false, dailyDigest.types || [])

      return { sent: sentCount }
    } catch (error) {
      functions.logger.error('Error in sendDailyDigest:', error)
      return null
    }
  })

/**
 * Scheduled function to send weekly digest
 * Runs every hour and checks if it's the right day/time
 */
export const sendWeeklyDigest = functions
  .region('europe-west1')
  .pubsub.schedule('0 * * * *') // Every hour at minute 0
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const db = admin.firestore()

    try {
      // Get digest config
      const configDoc = await db.collection('system_config').doc('notifications').get()
      const config = configDoc.exists ? configDoc.data() : null
      const weeklyDigest = config?.weeklyDigest as DigestConfig | undefined

      if (!weeklyDigest?.enabled) {
        functions.logger.info('Weekly digest is disabled')
        return null
      }

      // Check if it's the right day and hour
      const now = new Date()
      const sofiaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Sofia' }))
      const currentDay = sofiaTime.getDay() // 0 = Sunday
      const currentHour = sofiaTime.getHours()

      if (currentDay !== weeklyDigest.dayOfWeek || currentHour !== weeklyDigest.hour) {
        functions.logger.info(
          `Not time for weekly digest (current: day ${currentDay} hour ${currentHour}, configured: day ${weeklyDigest.dayOfWeek} hour ${weeklyDigest.hour})`
        )
        return null
      }

      functions.logger.info('Sending weekly digest...')
      const sentCount = await sendDigestToUsers(true, weeklyDigest.types || [])

      return { sent: sentCount }
    } catch (error) {
      functions.logger.error('Error in sendWeeklyDigest:', error)
      return null
    }
  })

// ============================================================================
// DAILY HOMEWORK SUMMARY FOR TEACHERS
// ============================================================================

/**
 * Scheduled function to send daily homework summary to teachers
 * Runs once daily and summarizes all homework logged by parents in the past 24 hours
 */
export const processDailyHomeworkSummary = functions
  .region('europe-west1')
  .pubsub.schedule('0 8 * * *') // Every day at 8:00 AM Sofia time
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const db = admin.firestore()
    const now = new Date()
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    functions.logger.info('Processing daily homework summary...', {
      from: yesterday.toISOString(),
      to: now.toISOString(),
    })

    try {
      // Query token transactions from past 24 hours with type 'homework'
      const transactionsSnapshot = await db
        .collection('tokenTransactions')
        .where('type', '==', 'homework')
        .where('createdAt', '>=', admin.firestore.Timestamp.fromDate(yesterday))
        .get()

      if (transactionsSnapshot.empty) {
        functions.logger.info('No homework logged in past 24 hours')
        return { sent: 0, students: 0 }
      }

      // Group transactions by studentId
      const studentHomework: Record<
        string,
        {
          studentId: string
          studentName: string
          count: number
          totalTokens: number
        }
      > = {}

      for (const doc of transactionsSnapshot.docs) {
        const tx = doc.data()
        const studentId = tx.studentId

        if (!studentHomework[studentId]) {
          studentHomework[studentId] = {
            studentId,
            studentName: tx.studentName || 'Ученик',
            count: 0,
            totalTokens: 0,
          }
        }

        studentHomework[studentId].count++
        studentHomework[studentId].totalTokens += tx.amount || 0
      }

      const studentIds = Object.keys(studentHomework)
      functions.logger.info(`Found ${studentIds.length} students with homework logged`)

      // Get all teachers and admins
      const usersSnapshot = await db
        .collection('users')
        .where('role', 'in', ['admin', 'teacher'])
        .where('isActive', '==', true)
        .get()

      let sentCount = 0

      // Send individual notification per student to each teacher
      for (const userDoc of usersSnapshot.docs) {
        const userId = userDoc.id

        for (const studentId of studentIds) {
          const student = studentHomework[studentId]

          // Check if already sent (avoid duplicates)
          const alreadySent = await wasReminderSentRecently(
            userId,
            'homework_logged_daily',
            `${studentId}-${now.toISOString().split('T')[0]}`,
            24
          )

          if (alreadySent) {
            continue
          }

          try {
            await createNotification({
              userId,
              type: 'homework_logged_daily',
              title: `${student.studentName} приключи с домашното`,
              body: `Отбелязано домашно: ${student.count} пъти (+${student.totalTokens} токена)`,
              priority: 'low',
              referenceType: 'student',
              referenceId: studentId,
              reminderKey: `${studentId}-${now.toISOString().split('T')[0]}`,
            })
            sentCount++
          } catch (err) {
            functions.logger.error(`Error sending homework summary notification:`, err)
          }
        }
      }

      functions.logger.info(
        `Daily homework summary: sent ${sentCount} notifications for ${studentIds.length} students`
      )

      return { sent: sentCount, students: studentIds.length }
    } catch (error) {
      functions.logger.error('Error processing daily homework summary:', error)
      return null
    }
  })

// ============================================================================
// 🔒 SECURITY: SCHEDULED CLEANUP - Rate Limit Entries
// ============================================================================

/**
 * Scheduled function to clean up old rate limit entries
 * Prevents unbounded growth of _rateLimits collection
 * Runs daily at 3 AM Sofia time (low traffic period)
 */
export const cleanupOldRateLimits = functions
  .region('europe-west1')
  .pubsub.schedule('0 3 * * *')
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    try {
      const deletedCount = await cleanupRateLimits()
      functions.logger.info(`Rate limit cleanup completed: ${deletedCount} entries deleted`)
      return { deleted: deletedCount }
    } catch (error) {
      functions.logger.error('Error during rate limit cleanup:', error)
      return null
    }
  })

// ============================================================================
// CALLABLE FUNCTION - Send Manual Email (Admin Only)
// ============================================================================

/**
 * Request structure for sendManualEmail
 */
interface SendManualEmailRequest {
  recipientType: 'users' | 'group' | 'role' | 'manual'
  recipients: {
    userIds?: string[]
    groupId?: string
    role?: 'parent' | 'teacher' | 'all'
    emails?: string[]
  }
  email: {
    subject: string
    body: string
    templateKey?: string
  }
}

/**
 * Callable Cloud Function to send manual emails
 * Admin-only function for sending emails to users
 *
 * @security Only admins can send manual emails. Rate limited.
 */
export const sendManualEmail = functions
  .region('europe-west1')
  .https.onCall(async (data: SendManualEmailRequest, context) => {
    // Check authentication
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated')
    }

    // 🔒 SECURITY: Rate limit admin operations
    await checkRateLimit(context, 'sendManualEmail', 'sensitive')

    // Check if caller is admin
    const callerToken = context.auth.token
    if (callerToken?.role !== 'admin') {
      throw new functions.https.HttpsError(
        'permission-denied',
        'Само администратори могат да изпращат ръчни имейли'
      )
    }

    // Validate request
    if (!data.recipientType || !data.email?.subject || !data.email?.body) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Missing required fields: recipientType, email.subject, email.body'
      )
    }

    try {
      // Collect recipient emails
      let recipientEmails: string[] = []

      switch (data.recipientType) {
        case 'users': {
          if (!data.recipients.userIds?.length) {
            throw new functions.https.HttpsError('invalid-argument', 'No users selected')
          }
          const usersSnap = await admin
            .firestore()
            .collection('users')
            .where(admin.firestore.FieldPath.documentId(), 'in', data.recipients.userIds)
            .get()
          recipientEmails = usersSnap.docs.map((doc) => doc.data().email as string).filter(Boolean)
          break
        }

        case 'group': {
          if (!data.recipients.groupId) {
            throw new functions.https.HttpsError('invalid-argument', 'No group selected')
          }
          // Get students in group
          const studentsSnap = await admin
            .firestore()
            .collection('students')
            .where('groups', 'array-contains', data.recipients.groupId)
            .where('isDeleted', '!=', true)
            .get()
          const studentIds = studentsSnap.docs.map((doc) => doc.id)

          if (studentIds.length === 0) {
            throw new functions.https.HttpsError('not-found', 'No students in group')
          }

          // Get parents of these students
          const parentsSnap = await admin
            .firestore()
            .collection('users')
            .where('role', '==', 'parent')
            .get()
          recipientEmails = parentsSnap.docs
            .filter((doc) => {
              const parentStudentIds = (doc.data().studentIds as string[]) || []
              return parentStudentIds.some((sid) => studentIds.includes(sid))
            })
            .map((doc) => doc.data().email as string)
            .filter(Boolean)
          break
        }

        case 'role': {
          const role = data.recipients.role
          if (!role) {
            throw new functions.https.HttpsError('invalid-argument', 'No role selected')
          }

          let query = admin.firestore().collection('users') as FirebaseFirestore.Query
          if (role !== 'all') {
            query = query.where('role', '==', role)
          } else {
            query = query.where('role', 'in', ['parent', 'teacher'])
          }

          const usersSnap = await query.get()
          recipientEmails = usersSnap.docs.map((doc) => doc.data().email as string).filter(Boolean)
          break
        }

        case 'manual': {
          if (!data.recipients.emails?.length) {
            throw new functions.https.HttpsError('invalid-argument', 'No emails provided')
          }
          recipientEmails = data.recipients.emails
          break
        }

        default:
          throw new functions.https.HttpsError('invalid-argument', 'Invalid recipient type')
      }

      // Remove duplicates
      recipientEmails = [...new Set(recipientEmails)]

      if (recipientEmails.length === 0) {
        throw new functions.https.HttpsError('not-found', 'No valid recipient emails found')
      }

      // Create email documents in 'mail' collection (for Firebase Extension or manual processing)
      const batch = admin.firestore().batch()
      const mailCollection = admin.firestore().collection('mail')

      for (const email of recipientEmails) {
        const docRef = mailCollection.doc()
        batch.set(docRef, {
          to: email,
          message: {
            subject: data.email.subject,
            text: data.email.body,
            html: escapeHtml(data.email.body).replace(/\n/g, '<br>'),
          },
          templateKey: data.email.templateKey || null,
          sentBy: context.auth.uid,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        })
      }

      await batch.commit()

      functions.logger.info(
        `Manual email sent by ${context.auth.uid} to ${recipientEmails.length} recipients`
      )

      return {
        success: true,
        recipientCount: recipientEmails.length,
        message: `Имейлът беше изпратен до ${recipientEmails.length} получателя`,
      }
    } catch (error) {
      functions.logger.error('Error sending manual email:', error)

      if (error instanceof functions.https.HttpsError) {
        throw error
      }

      throw new functions.https.HttpsError(
        'internal',
        `Грешка при изпращане: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  })

// ============================================
// PASSWORD RESET FUNCTIONS
// ============================================

/**
 * Generate a secure random token for password reset
 */
function generateResetToken(): string {
  const { randomBytes } = require('crypto')
  return randomBytes(32).toString('hex')
}

/**
 * Request Password Reset
 * Creates a reset token and sends email via Trigger Email extension
 * This avoids Firebase's default password reset emails going to spam
 */
export const requestPasswordReset = functions
  .region('europe-west1')
  .https.onCall(async (data, context) => {
    // Rate limit to prevent email bombing
    await checkRateLimit(context, 'requestPasswordReset', 'auth')

    const { email } = data

    if (!email || typeof email !== 'string') {
      throw new functions.https.HttpsError('invalid-argument', 'Email is required')
    }

    const normalizedEmail = email.toLowerCase().trim()

    try {
      // Check if user exists in Firebase Auth
      let userRecord
      try {
        userRecord = await admin.auth().getUserByEmail(normalizedEmail)
      } catch {
        // Don't reveal if email exists or not for security
        functions.logger.info(`Password reset requested for non-existent email: ${normalizedEmail}`)
        return {
          success: true,
          message: 'Ако имейлът съществува в системата, ще получите линк за възстановяване.',
        }
      }

      // Generate reset token
      const resetToken = generateResetToken()
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now

      // Store token in Firestore
      await admin
        .firestore()
        .collection('passwordResetTokens')
        .doc(resetToken)
        .set({
          uid: userRecord.uid,
          email: normalizedEmail,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
          used: false,
        })

      // Build reset link
      const baseUrl = 'https://your-firebase-project.web.app'
      const resetLink = `${baseUrl}/reset-password?token=${resetToken}`

      // Get user's display name
      const userName = userRecord.displayName || normalizedEmail.split('@')[0]

      // Send email via Trigger Email extension
      await admin
        .firestore()
        .collection('mail')
        .add({
          to: normalizedEmail,
          message: {
            subject: 'Светлинки: Възстановяване на парола',
            text: `Здравейте, ${userName}!\n\nПолучихме заявка за възстановяване на паролата за вашия акаунт в Светлинки.\n\nИзползвайте този линк за да зададете нова парола:\n${resetLink}\n\nЛинкът е валиден за 1 час.\n\nАко не сте направили тази заявка, можете да игнорирате този имейл.\n\nС уважение,\nЕкипът на Светлинки`,
            html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8f9fa;">
              <div style="background: linear-gradient(135deg, #FDD649 0%, #E85D26 100%); padding: 30px 20px; border-radius: 12px 12px 0 0; text-align: center;">
                <h1 style="color: #1A254F; margin: 0; font-size: 28px; font-weight: bold;">🔐 Възстановяване на парола</h1>
              </div>
              <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb; border-top: none;">
                <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                  Здравейте, <strong>${escapeHtml(userName)}</strong>!
                </p>
                <p style="color: #374151; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                  Получихме заявка за възстановяване на паролата за вашия акаунт в Светлинки.
                </p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${resetLink}" style="display: inline-block; background: linear-gradient(135deg, #FDD649 0%, #E85D26 100%); color: #1A254F; padding: 16px 32px; text-decoration: none; border-radius: 50px; font-weight: bold; font-size: 16px; box-shadow: 0 4px 15px rgba(253, 214, 73, 0.4);">
                    Задай нова парола
                  </a>
                </div>
                <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 10px 0;">
                  ⏰ Линкът е валиден за <strong>1 час</strong>.
                </p>
                <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
                  Ако не сте направили тази заявка, можете да игнорирате този имейл.
                </p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
                <p style="color: #9ca3af; font-size: 12px; margin: 0; text-align: center;">
                  С уважение,<br>Екипът на Светлинки 🌟
                </p>
              </div>
            </div>
          `,
          },
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        })

      functions.logger.info(`Password reset email sent to ${normalizedEmail}`)

      return {
        success: true,
        message: 'Ако имейлът съществува в системата, ще получите линк за възстановяване.',
      }
    } catch (error) {
      functions.logger.error('Error in requestPasswordReset:', error)
      throw new functions.https.HttpsError(
        'internal',
        'Грешка при изпращане на имейл за възстановяване'
      )
    }
  })

/**
 * Reset Password with Token
 * Verifies the token and resets the user's password
 */
export const resetPasswordWithToken = functions
  .region('europe-west1')
  .https.onCall(async (data) => {
    const { token, newPassword } = data

    if (!token || typeof token !== 'string') {
      throw new functions.https.HttpsError('invalid-argument', 'Token is required')
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Паролата трябва да е поне 6 символа'
      )
    }

    try {
      // Get token document
      const tokenDoc = await admin.firestore().collection('passwordResetTokens').doc(token).get()

      if (!tokenDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Невалиден или изтекъл линк')
      }

      const tokenData = tokenDoc.data()!

      // Check if token is already used
      if (tokenData.used) {
        throw new functions.https.HttpsError('failed-precondition', 'Този линк вече е използван')
      }

      // Check if token is expired
      const expiresAt = tokenData.expiresAt.toDate()
      if (new Date() > expiresAt) {
        throw new functions.https.HttpsError('failed-precondition', 'Линкът е изтекъл')
      }

      // Update the user's password
      await admin.auth().updateUser(tokenData.uid, {
        password: newPassword,
      })

      // Mark token as used
      await tokenDoc.ref.update({
        used: true,
        usedAt: admin.firestore.FieldValue.serverTimestamp(),
      })

      functions.logger.info(`Password reset successful for user ${tokenData.uid}`)

      return {
        success: true,
        message: 'Паролата е променена успешно!',
      }
    } catch (error) {
      if (error instanceof functions.https.HttpsError) {
        throw error
      }

      functions.logger.error('Error in resetPasswordWithToken:', error)
      throw new functions.https.HttpsError('internal', 'Грешка при възстановяване на паролата')
    }
  })

/**
 * Cleanup expired password reset tokens
 * Runs daily to remove old tokens
 */
export const cleanupExpiredPasswordResetTokens = functions
  .region('europe-west1')
  .pubsub.schedule('0 3 * * *') // Run at 3 AM daily
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const now = admin.firestore.Timestamp.now()

    const expiredTokens = await admin
      .firestore()
      .collection('passwordResetTokens')
      .where('expiresAt', '<', now)
      .get()

    if (expiredTokens.empty) {
      functions.logger.info('No expired password reset tokens to clean up')
      return null
    }

    const batch = admin.firestore().batch()
    expiredTokens.docs.forEach((doc) => {
      batch.delete(doc.ref)
    })

    await batch.commit()
    functions.logger.info(`Cleaned up ${expiredTokens.size} expired password reset tokens`)

    return null
  })

// ============================================================================
// SCHEDULED - Data Retention Cleanup (GDPR чл.5(1)(д))
// ============================================================================

/**
 * Automatically delete old logs per Data Retention Policy:
 * - activity_logs: older than 3 years
 * - system_errors: older than 1 year
 *
 * Runs on the 1st of every month at 4 AM Sofia time.
 * consent_logs are NEVER deleted (GDPR чл.7(1) — доказуемост).
 */
export const dataRetentionCleanup = functions
  .region('europe-west1')
  .pubsub.schedule('0 4 1 * *')
  .timeZone('Europe/Sofia')
  .onRun(async () => {
    const db = admin.firestore()
    const now = new Date()
    let totalDeleted = 0

    // 1. activity_logs older than 3 years
    const threeYearsAgo = new Date(now)
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3)
    const activityCutoff = admin.firestore.Timestamp.fromDate(threeYearsAgo)

    const oldActivityLogs = await db
      .collection('activity_logs')
      .where('timestamp', '<', activityCutoff)
      .limit(500)
      .get()

    if (!oldActivityLogs.empty) {
      const batch = db.batch()
      oldActivityLogs.docs.forEach((doc) => batch.delete(doc.ref))
      await batch.commit()
      totalDeleted += oldActivityLogs.size
      functions.logger.info(`Deleted ${oldActivityLogs.size} activity_logs older than 3 years`)
    }

    // 2. system_errors older than 1 year
    const oneYearAgo = new Date(now)
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
    const errorCutoff = admin.firestore.Timestamp.fromDate(oneYearAgo)

    const oldErrors = await db
      .collection('system_errors')
      .where('timestamp', '<', errorCutoff)
      .limit(500)
      .get()

    if (!oldErrors.empty) {
      const batch = db.batch()
      oldErrors.docs.forEach((doc) => batch.delete(doc.ref))
      await batch.commit()
      totalDeleted += oldErrors.size
      functions.logger.info(`Deleted ${oldErrors.size} system_errors older than 1 year`)
    }

    // 3. GDPR чл.5(1)(д): Hard-delete soft-deleted students older than 90 days
    const ninetyDaysAgo = new Date(now)
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)
    const retentionCutoff = admin.firestore.Timestamp.fromDate(ninetyDaysAgo)

    const expiredStudents = await db
      .collection('students')
      .where('isDeleted', '==', true)
      .where('deletedAt', '<', retentionCutoff)
      .limit(10) // Process in small batches to avoid timeout
      .get()

    let hardDeletedCount = 0
    const hardDeleteErrors: string[] = []

    for (const studentDoc of expiredStudents.docs) {
      try {
        const result = await executeHardDelete(db, studentDoc.id, 'system:dataRetentionCleanup')
        if (result.success) {
          hardDeletedCount++
        } else {
          hardDeleteErrors.push(`${studentDoc.id}: ${result.errors.join(', ')}`)
        }
      } catch (error) {
        hardDeleteErrors.push(
          `${studentDoc.id}: ${error instanceof Error ? error.message : String(error)}`
        )
      }
    }

    if (hardDeletedCount > 0) {
      functions.logger.info(
        `GDPR retention: hard-deleted ${hardDeletedCount} students (soft-deleted > 90 days)`
      )
    }
    if (hardDeleteErrors.length > 0) {
      functions.logger.warn('GDPR retention errors:', hardDeleteErrors)
    }

    totalDeleted += hardDeletedCount
    functions.logger.info(`Data retention cleanup completed: ${totalDeleted} total entries deleted`)
    return null
  })
