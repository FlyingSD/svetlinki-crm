/**
 * 🔒 Rate Limiter for Cloud Functions
 *
 * Protects against:
 * - Brute force attacks on login/auth functions
 * - DoS attacks on callable functions
 * - API abuse from malicious actors
 *
 * Uses Firestore to track request counts per IP/user
 */

import * as admin from 'firebase-admin'
import * as functions from 'firebase-functions'

// Rate limit configurations
export const RATE_LIMITS = {
  // Callable functions - general
  default: { maxRequests: 100, windowMs: 60 * 1000 }, // 100 per minute

  // Admin functions - more lenient
  admin: { maxRequests: 200, windowMs: 60 * 1000 }, // 200 per minute

  // Sensitive operations - stricter
  sensitive: { maxRequests: 10, windowMs: 60 * 1000 }, // 10 per minute

  // Auth operations - very strict to prevent brute force
  auth: { maxRequests: 5, windowMs: 60 * 1000 }, // 5 per minute
} as const

export type RateLimitType = keyof typeof RATE_LIMITS

interface RateLimitEntry {
  count: number
  windowStart: number
  blocked?: boolean
  blockedUntil?: number
}

/**
 * Get rate limit key from context
 * Uses UID if authenticated, IP if not
 */
function getRateLimitKey(context: functions.https.CallableContext): string {
  if (context.auth?.uid) {
    return `user:${context.auth.uid}`
  }

  // Get IP from rawRequest
  const ip =
    context.rawRequest?.headers['x-forwarded-for'] ||
    context.rawRequest?.headers['x-real-ip'] ||
    context.rawRequest?.ip ||
    'unknown'

  // Get first IP if there are multiple (proxy chain)
  const cleanIp = Array.isArray(ip) ? ip[0] : ip.split(',')[0].trim()

  return `ip:${cleanIp}`
}

/**
 * Check and update rate limit for a request
 *
 * @param context - Firebase callable context
 * @param functionName - Name of the function being called
 * @param limitType - Type of rate limit to apply
 * @returns true if request is allowed, throws error if rate limited
 */
export async function checkRateLimit(
  context: functions.https.CallableContext,
  functionName: string,
  limitType: RateLimitType = 'default'
): Promise<void> {
  const db = admin.firestore()
  const now = Date.now()
  const limit = RATE_LIMITS[limitType]
  const key = getRateLimitKey(context)
  const docId = `${functionName}:${key}`

  // Use transaction to safely increment counter
  const rateLimitRef = db.collection('_rateLimits').doc(docId)

  try {
    await db.runTransaction(async (transaction) => {
      const doc = await transaction.get(rateLimitRef)
      const data = doc.data() as RateLimitEntry | undefined

      // Check if currently blocked
      if (data?.blocked && data.blockedUntil && data.blockedUntil > now) {
        const secondsRemaining = Math.ceil((data.blockedUntil - now) / 1000)
        throw new functions.https.HttpsError(
          'resource-exhausted',
          `Too many requests. Try again in ${secondsRemaining} seconds.`
        )
      }

      // Check if within current window
      if (data && data.windowStart + limit.windowMs > now) {
        // Within window, check count
        if (data.count >= limit.maxRequests) {
          // Rate limited! Block for window duration
          transaction.set(rateLimitRef, {
            count: data.count,
            windowStart: data.windowStart,
            blocked: true,
            blockedUntil: now + limit.windowMs,
            lastRequest: now,
          })

          // Log for monitoring
          functions.logger.warn('Rate limit exceeded', {
            function: functionName,
            key,
            count: data.count,
            limit: limit.maxRequests,
          })

          throw new functions.https.HttpsError(
            'resource-exhausted',
            'Too many requests. Please try again later.'
          )
        }

        // Increment counter
        transaction.update(rateLimitRef, {
          count: data.count + 1,
          lastRequest: now,
          blocked: false,
        })
      } else {
        // New window, reset counter
        transaction.set(rateLimitRef, {
          count: 1,
          windowStart: now,
          lastRequest: now,
          blocked: false,
        })
      }
    })
  } catch (error) {
    // Re-throw HttpsError as-is
    if (error instanceof functions.https.HttpsError) {
      throw error
    }

    // Log other errors but don't block the request
    functions.logger.error('Rate limiter error:', error)
  }
}

/**
 * Clean up old rate limit entries
 * Run this as a scheduled function to prevent unbounded growth
 */
export async function cleanupRateLimits(): Promise<number> {
  const db = admin.firestore()
  const now = Date.now()
  const cutoff = now - 24 * 60 * 60 * 1000 // 24 hours ago

  const snapshot = await db
    .collection('_rateLimits')
    .where('lastRequest', '<', cutoff)
    .limit(500) // Process in batches
    .get()

  if (snapshot.empty) {
    return 0
  }

  const batch = db.batch()
  snapshot.docs.forEach((doc) => {
    batch.delete(doc.ref)
  })

  await batch.commit()

  functions.logger.info(`Cleaned up ${snapshot.size} old rate limit entries`)
  return snapshot.size
}

/**
 * Get rate limit status for monitoring
 */
export async function getRateLimitStatus(
  context: functions.https.CallableContext,
  functionName: string
): Promise<{
  remaining: number
  resetIn: number
  blocked: boolean
}> {
  const db = admin.firestore()
  const now = Date.now()
  const limit = RATE_LIMITS.default
  const key = getRateLimitKey(context)
  const docId = `${functionName}:${key}`

  const doc = await db.collection('_rateLimits').doc(docId).get()
  const data = doc.data() as RateLimitEntry | undefined

  if (!data || data.windowStart + limit.windowMs <= now) {
    return {
      remaining: limit.maxRequests,
      resetIn: 0,
      blocked: false,
    }
  }

  return {
    remaining: Math.max(0, limit.maxRequests - data.count),
    resetIn: Math.max(0, data.windowStart + limit.windowMs - now),
    blocked: data.blocked || false,
  }
}
