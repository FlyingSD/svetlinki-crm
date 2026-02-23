/**
 * CLI Backup Script for Svetlinki CRM
 *
 * Creates a full database backup before making admin panel changes
 *
 * Usage: npm run backup
 */

import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs } from 'firebase/firestore'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Firebase config - loads from .env file
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}

// Validate config
if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error(
    '❌ Firebase config missing! Make sure .env file exists with VITE_FIREBASE_* variables'
  )
  process.exit(1)
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

// Collections to backup (matches useBackup.ts)
const BACKUP_COLLECTIONS = [
  'students',
  'payments',
  'expenses',
  'parents',
  'events',
  'homework',
  'attendance',
  'discounts',
  'inventory',
  'groups',
  'paymentItems',
  'paymentPlans',
  'invoices',
]

/**
 * Export a single collection
 */
async function exportCollection(collectionName) {
  console.log(`📦 Exporting ${collectionName}...`)

  try {
    const collectionRef = collection(db, collectionName)
    const snapshot = await getDocs(collectionRef)

    const data = []
    snapshot.forEach((doc) => {
      data.push({
        id: doc.id,
        ...doc.data(),
      })
    })

    console.log(`   ✅ ${data.length} documents`)
    return data
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`)
    throw error
  }
}

/**
 * Create full backup
 */
async function createBackup() {
  console.log('🚀 Starting full database backup...\n')

  const startTime = Date.now()
  const backupData = {}
  let totalDocuments = 0

  try {
    // Export each collection
    for (const collectionName of BACKUP_COLLECTIONS) {
      const data = await exportCollection(collectionName)
      backupData[collectionName] = data
      totalDocuments += data.length
    }

    // Create metadata
    const metadata = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      createdBy: 'CLI Script',
      createdByName: 'System Admin',
      collections: BACKUP_COLLECTIONS,
      totalDocuments,
      fileSize: 0, // Will be calculated after stringifying
      fileName: `backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
    }

    const fullBackup = {
      metadata,
      data: backupData,
    }

    // Calculate file size
    const jsonString = JSON.stringify(fullBackup, null, 2)
    const fileSize = Buffer.byteLength(jsonString, 'utf8')
    fullBackup.metadata.fileSize = fileSize

    // Create backups directory if it doesn't exist
    const backupsDir = join(dirname(__dirname), 'backups')
    if (!existsSync(backupsDir)) {
      mkdirSync(backupsDir, { recursive: true })
    }

    // Save to file
    const outputPath = join(backupsDir, metadata.fileName)
    writeFileSync(outputPath, jsonString, 'utf8')

    const duration = ((Date.now() - startTime) / 1000).toFixed(2)

    console.log('\n✅ Backup created successfully!')
    console.log(`📄 File: ${outputPath}`)
    console.log(`📊 Collections: ${BACKUP_COLLECTIONS.length}`)
    console.log(`📝 Documents: ${totalDocuments}`)
    console.log(`💾 Size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`)
    console.log(`⏱️  Duration: ${duration}s`)
  } catch (error) {
    console.error('\n❌ Backup failed:', error.message)
    process.exit(1)
  }
}

// Run backup
createBackup().then(() => {
  console.log('\n🎉 Done!')
  process.exit(0)
})
