import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getFunctions } from 'firebase/functions'
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging'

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

// App Check debug token for localhost (dev only — tree-shaken from production builds)
if (import.meta.env.DEV) {
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN
  if (debugToken) {
    ;(self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken
  }
}

// Initialize App Check (protection against API abuse)
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY
if (recaptchaSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  })
}

// Initialize Firebase services
export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
})
export const storage = getStorage(app)
export const functions = getFunctions(app, 'europe-west1')

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({
  prompt: 'select_account',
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
