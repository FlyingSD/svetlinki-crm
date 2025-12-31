import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getFunctions } from 'firebase/functions'
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Initialize Firebase
export const app = initializeApp(firebaseConfig)

// 🔒 SECURITY: Firebase App Check - Protects against bots and abuse
// Requires reCAPTCHA Enterprise setup in Google Cloud Console
// https://console.cloud.google.com/security/recaptcha
const appCheckSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY

if (appCheckSiteKey) {
  try {
    // Enable debug mode in development (allows localhost)
    if (import.meta.env.DEV) {
      // @ts-expect-error - Debug token for development
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = true
    }

    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true, // Auto-refresh tokens before expiry
    })
    console.log('🛡️ Firebase App Check initialized')
  } catch (error) {
    console.warn('⚠️ Firebase App Check initialization failed:', error)
  }
} else {
  console.warn('⚠️ VITE_RECAPTCHA_SITE_KEY not set - App Check disabled')
}

// Initialize Firebase services
export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)
export const functions = getFunctions(app)

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({
  prompt: 'select_account',
})

// Enable offline persistence for Firestore
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    // Multiple tabs open, persistence can only be enabled in one tab at a time.
    console.warn('⚠️ Offline persistence failed: Multiple tabs open')
  } else if (err.code === 'unimplemented') {
    // The current browser doesn't support persistence
    console.warn('⚠️ Offline persistence not supported by this browser')
  }
})

console.log('🔥 Firebase initialized successfully')

// Firebase Cloud Messaging (FCM) - lazy initialization
let messaging: Messaging | null = null

/**
 * Get FCM messaging instance (async due to browser support check)
 * Call this before using FCM features
 */
export async function getMessagingInstance(): Promise<Messaging | null> {
  if (messaging) {
    return messaging
  }

  try {
    const supported = await isSupported()
    if (supported) {
      messaging = getMessaging(app)
      console.log('🔔 FCM initialized successfully')
      return messaging
    } else {
      console.warn('⚠️ FCM not supported in this browser')
      return null
    }
  } catch (error) {
    console.error('❌ FCM initialization failed:', error)
    return null
  }
}

// Export for direct access (use getMessagingInstance() for safe initialization)
export { messaging }
