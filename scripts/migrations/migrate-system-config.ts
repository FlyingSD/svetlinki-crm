/**
 * Migration Script: System Configuration
 *
 * This script creates the initial system_config document in Firestore
 * with all the hardcoded dropdown values that are currently in the codebase.
 *
 * PURPOSE:
 * - Migrate from hardcoded dropdown values to dynamic Firestore configuration
 * - Ensure backward compatibility by initializing with current values
 * - Enable admins to manage dropdown options through the UI
 *
 * USAGE:
 * 1. Make sure you have Firebase Admin SDK set up
 * 2. Run: npx ts-node scripts/migrate-system-config.ts
 * 3. Verify in Firebase Console that system_config/dropdowns was created
 *
 * IMPORTANT:
 * - Run this script ONCE to initialize the configuration
 * - After running, admins can edit values through Admin Panel > System Config tab
 * - Do NOT re-run unless you want to reset to default values
 */

import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

// Initialize Firebase Admin
// NOTE: You need to set GOOGLE_APPLICATION_CREDENTIALS environment variable
// or provide serviceAccountKey.json in the root directory
try {
  initializeApp({
    credential: cert(require('../serviceAccountKey.json')),
  })
} catch (error) {
  console.log('Using default credentials...')
  initializeApp()
}

const db = getFirestore()

// Default system configuration values (copied from current codebase)
const DEFAULT_SYSTEM_CONFIG = {
  paymentMethods: ['Кеш', 'ПОС', 'Банков път', 'Фактура'],
  paymentArticles: ['', 'Абакус', 'Учебна тетрадка', 'Други'],
  expenseCategories: [
    'Наем',
    'Ток',
    'Вода',
    'Интернет',
    'Заплати',
    'Материали',
    'Реклама',
    'Други',
  ],
  eventTypes: ['Урок', 'Събитие', 'Ваканция', 'Друго'],
  inventoryCategories: ['Абакуси', 'Учебници', 'Тетрадки', 'Материали', 'Други'],
  stockReasons: ['Покупка от доставчик', 'Продажба на ученик', 'Брак', 'Инвентаризация', 'Друго'],
  studyTypes: ['Групово', 'Индивидуално'],
  relationshipTypes: ['Майка', 'Баща', 'Настойник', 'Друго'],
}

async function migrateSystemConfig() {
  try {
    console.log('🚀 Starting system configuration migration...')

    const docRef = db.collection('system_config').doc('dropdowns')

    // Check if document already exists
    const docSnap = await docRef.get()

    if (docSnap.exists) {
      console.log('⚠️  WARNING: system_config/dropdowns already exists!')
      console.log('Current data:', docSnap.data())
      console.log('\nDo you want to overwrite? (This will reset all custom configurations)')
      console.log('To proceed, comment out this check in the script and re-run.')
      return
    }

    // Create the document with default values
    await docRef.set({
      ...DEFAULT_SYSTEM_CONFIG,
      updatedBy: 'migration-script',
      updatedAt: Timestamp.now(),
      createdAt: Timestamp.now(),
    })

    console.log('✅ Successfully created system_config/dropdowns document!')
    console.log('\nInitial configuration:')
    console.log(JSON.stringify(DEFAULT_SYSTEM_CONFIG, null, 2))

    console.log('\n📝 Next steps:')
    console.log('1. Verify in Firebase Console that the document was created')
    console.log('2. Deploy updated Firestore rules (if not already deployed)')
    console.log('3. Test the Admin Panel > System Config tab')
    console.log('4. Gradually migrate components to use useSystemConfig() hook')

    console.log('\n🎉 Migration completed successfully!')
  } catch (error) {
    console.error('❌ Error during migration:', error)
    throw error
  }
}

// Run migration
migrateSystemConfig()
  .then(() => {
    console.log('\n✨ All done!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 Migration failed:', error)
    process.exit(1)
  })
