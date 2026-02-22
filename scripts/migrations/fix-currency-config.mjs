/**
 * Fix currency configuration in Firestore
 * Run with: node scripts/fix-currency-config.mjs
 */

import { initializeApp } from 'firebase/app'
import { getFirestore, doc, updateDoc } from 'firebase/firestore'

// Firebase config from the project
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "your-firebase-project.firebaseapp.com",
  projectId: "your-firebase-project",
  storageBucket: "your-firebase-project.firebasestorage.app",
  messagingSenderId: "1098635631968",
  appId: "1:1098635631968:web:e29dd6f4e7a95f7c3a5c59"
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

async function fixCurrencyConfig() {
  console.log('Fixing currency configuration...')

  const docRef = doc(db, 'system_config', 'dropdowns')

  await updateDoc(docRef, {
    'currency.primaryCurrency': 'BGN',
    'currency.showBothCurrencies': true,
    'currency.bgnToEurRate': 1.95583, // Fixed rate by Bulgarian National Bank
  })

  console.log('✅ Currency config updated:')
  console.log('   - primaryCurrency: BGN')
  console.log('   - showBothCurrencies: true')
  console.log('   - bgnToEurRate: 1.95583')

  process.exit(0)
}

fixCurrencyConfig().catch((error) => {
  console.error('Error:', error)
  process.exit(1)
})
