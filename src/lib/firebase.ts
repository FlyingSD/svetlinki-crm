import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getFunctions } from 'firebase/functions'
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging'

// Firebase configuration
const firebaseConfig = {
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'your-firebase-project.firebaseapp.com',
  projectId: 'your-firebase-project',
  storageBucket: 'your-firebase-project.firebasestorage.app',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: '1:YOUR_SENDER_ID:web:f87e811f9349414f69b4da',
}

// Initialize Firebase
export const app = initializeApp(firebaseConfig)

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
  if (messaging) {return messaging}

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
