/**
 * Migration Script: Convert all BGN values to EUR
 *
 * This script converts all monetary values from BGN to EUR in Firestore.
 * The official fixed exchange rate is used: 1 EUR = 1.95583 BGN
 *
 * WHAT IT DOES:
 * 1. Converts all BGN amounts to EUR (divides by 1.95583)
 * 2. Keeps original BGN values as backup fields (_originalBGN)
 * 3. Marks documents as migrated with timestamp
 *
 * COLLECTIONS MIGRATED:
 * - payments: amount → EUR
 * - students: fee, baseFee → EUR
 * - groups: price → EUR
 * - inventory: purchasePrice, salePrice → EUR
 * - expenses: amount → EUR
 *
 * USAGE:
 * 1. BACKUP YOUR DATABASE FIRST!
 * 2. Set GOOGLE_APPLICATION_CREDENTIALS or use serviceAccountKey.json
 * 3. Run: npx ts-node scripts/migrate-currency-to-eur.ts
 * 4. Verify the migration in Firebase Console
 *
 * SAFETY:
 * - DRY RUN mode by default (set DRY_RUN = false to execute)
 * - Original BGN values are preserved in _originalBGN fields
 * - Migration is idempotent (won't re-migrate already migrated docs)
 */

import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, Timestamp, WriteBatch } from 'firebase-admin/firestore'

// ============================================================================
// CONFIGURATION
// ============================================================================

/**
 * SET TO false TO ACTUALLY EXECUTE THE MIGRATION
 * When true, only logs what would be changed without modifying data
 */
const DRY_RUN = true // ✅ MIGRATION COMPLETED on 2026-01-04

/**
 * Fixed exchange rate from Bulgarian National Bank
 * 1 EUR = 1.95583 BGN
 */
const BGN_TO_EUR_RATE = 1.95583

/**
 * Maximum batch size for Firestore writes
 */
const BATCH_SIZE = 500

// ============================================================================
// INITIALIZATION
// ============================================================================

try {
  initializeApp({
    credential: cert(require('./serviceAccountKey.json')),
  })
} catch (error) {
  console.log('Using default credentials...')
  initializeApp()
}

const db = getFirestore()

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Convert BGN to EUR with 2 decimal precision
 */
function bgnToEur(bgn: number): number {
  if (typeof bgn !== 'number' || isNaN(bgn)) return 0
  return Math.round((bgn / BGN_TO_EUR_RATE) * 100) / 100
}

/**
 * Check if a document was already migrated
 */
function isAlreadyMigrated(data: any): boolean {
  return data._currencyMigration?.completed === true
}

/**
 * Process a batch of documents
 */
async function processBatch(batch: WriteBatch, count: number): Promise<void> {
  if (count > 0 && !DRY_RUN) {
    await batch.commit()
  }
}

// ============================================================================
// COLLECTION MIGRATIONS
// ============================================================================

interface MigrationResult {
  collection: string
  total: number
  migrated: number
  skipped: number
  errors: number
}

/**
 * Migrate payments collection
 * Fields: amount → EUR
 */
async function migratePayments(): Promise<MigrationResult> {
  console.log('\n📦 Migrating PAYMENTS collection...')
  const result: MigrationResult = {
    collection: 'payments',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('payments').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      // Skip if already migrated
      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      // Skip if already has amountEUR (hybrid state)
      if (data.amountEUR !== undefined && data.amountEUR !== null) {
        console.log(`  ⏭️  ${doc.id}: Already has amountEUR (${data.amountEUR}), skipping`)
        result.skipped++
        continue
      }

      const originalBGN = data.amount || 0
      const newEUR = bgnToEur(originalBGN)

      console.log(`  💱 ${doc.id}: ${originalBGN} лв → €${newEUR}`)

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          amount: newEUR,
          _originalBGN: { amount: originalBGN },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

/**
 * Migrate students collection
 * Fields: fee, baseFee → EUR
 */
async function migrateStudents(): Promise<MigrationResult> {
  console.log('\n📦 Migrating STUDENTS collection...')
  const result: MigrationResult = {
    collection: 'students',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('students').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      // Skip if already has EUR fields
      if (data.feeEUR !== undefined) {
        console.log(`  ⏭️  ${doc.id}: Already has feeEUR, skipping`)
        result.skipped++
        continue
      }

      const originalFee = data.fee || 0
      const originalBaseFee = data.baseFee || data.fee || 0
      const newFee = bgnToEur(originalFee)
      const newBaseFee = bgnToEur(originalBaseFee)

      console.log(
        `  💱 ${doc.id} (${data.name}): fee ${originalFee} лв → €${newFee}, baseFee ${originalBaseFee} лв → €${newBaseFee}`
      )

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          fee: newFee,
          baseFee: newBaseFee,
          _originalBGN: { fee: originalFee, baseFee: originalBaseFee },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

/**
 * Migrate groups collection
 * Fields: price → EUR
 */
async function migrateGroups(): Promise<MigrationResult> {
  console.log('\n📦 Migrating GROUPS collection...')
  const result: MigrationResult = {
    collection: 'groups',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('groups').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      if (data.priceEUR !== undefined) {
        console.log(`  ⏭️  ${doc.id}: Already has priceEUR, skipping`)
        result.skipped++
        continue
      }

      const originalPrice = data.price || 0
      const newPrice = bgnToEur(originalPrice)

      console.log(`  💱 ${doc.id} (${data.name}): ${originalPrice} лв → €${newPrice}`)

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          price: newPrice,
          _originalBGN: { price: originalPrice },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

/**
 * Migrate inventory collection
 * Fields: purchasePrice, salePrice → EUR
 */
async function migrateInventory(): Promise<MigrationResult> {
  console.log('\n📦 Migrating INVENTORY collection...')
  const result: MigrationResult = {
    collection: 'inventory',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('inventory').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      const originalPurchasePrice = data.purchasePrice || 0
      const originalSalePrice = data.salePrice || 0
      const newPurchasePrice = bgnToEur(originalPurchasePrice)
      const newSalePrice = bgnToEur(originalSalePrice)

      console.log(
        `  💱 ${doc.id} (${data.name}): purchase ${originalPurchasePrice} лв → €${newPurchasePrice}, sale ${originalSalePrice} лв → €${newSalePrice}`
      )

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          purchasePrice: newPurchasePrice,
          salePrice: newSalePrice,
          _originalBGN: { purchasePrice: originalPurchasePrice, salePrice: originalSalePrice },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

/**
 * Migrate expenses collection
 * Fields: amount → EUR
 */
async function migrateExpenses(): Promise<MigrationResult> {
  console.log('\n📦 Migrating EXPENSES collection...')
  const result: MigrationResult = {
    collection: 'expenses',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('expenses').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      const originalAmount = data.amount || 0
      const newAmount = bgnToEur(originalAmount)

      console.log(
        `  💱 ${doc.id}: ${originalAmount} лв → €${newAmount} (${data.description || 'no description'})`
      )

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          amount: newAmount,
          _originalBGN: { amount: originalAmount },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

/**
 * Migrate discounts collection
 * Fields: amount (for fixed discounts) → EUR
 */
async function migrateDiscounts(): Promise<MigrationResult> {
  console.log('\n📦 Migrating DISCOUNTS collection...')
  const result: MigrationResult = {
    collection: 'discounts',
    total: 0,
    migrated: 0,
    skipped: 0,
    errors: 0,
  }

  try {
    const snapshot = await db.collection('discounts').get()
    result.total = snapshot.size

    let batch = db.batch()
    let batchCount = 0

    for (const doc of snapshot.docs) {
      const data = doc.data()

      if (isAlreadyMigrated(data)) {
        result.skipped++
        continue
      }

      // Only migrate fixed amount discounts (not percentage)
      if (data.type === 'percentage' || !data.amount) {
        console.log(`  ⏭️  ${doc.id}: Percentage discount or no amount, skipping`)
        result.skipped++
        continue
      }

      const originalAmount = data.amount || 0
      const newAmount = bgnToEur(originalAmount)

      console.log(`  💱 ${doc.id} (${data.name}): ${originalAmount} лв → €${newAmount}`)

      if (!DRY_RUN) {
        batch.update(doc.ref, {
          amount: newAmount,
          _originalBGN: { amount: originalAmount },
          _currencyMigration: {
            completed: true,
            migratedAt: Timestamp.now(),
            rate: BGN_TO_EUR_RATE,
          },
        })
        batchCount++

        if (batchCount >= BATCH_SIZE) {
          await processBatch(batch, batchCount)
          batch = db.batch()
          batchCount = 0
        }
      }

      result.migrated++
    }

    await processBatch(batch, batchCount)
  } catch (error) {
    console.error('  ❌ Error:', error)
    result.errors++
  }

  return result
}

// ============================================================================
// MAIN MIGRATION
// ============================================================================

async function runMigration() {
  console.log('╔══════════════════════════════════════════════════════════════╗')
  console.log('║      CURRENCY MIGRATION: BGN → EUR                           ║')
  console.log('╠══════════════════════════════════════════════════════════════╣')
  console.log(
    `║  Mode: ${DRY_RUN ? '🔍 DRY RUN (no changes will be made)' : '⚡ LIVE (changes will be applied!)'}        ║`
  )
  console.log(`║  Rate: 1 EUR = ${BGN_TO_EUR_RATE} BGN                            ║`)
  console.log('╚══════════════════════════════════════════════════════════════╝')

  if (DRY_RUN) {
    console.log('\n⚠️  DRY RUN MODE - No data will be modified!')
    console.log('    Set DRY_RUN = false in the script to execute migration.\n')
  } else {
    console.log('\n🚨 LIVE MODE - Data will be modified!')
    console.log('   Make sure you have a backup before proceeding!\n')
  }

  const results: MigrationResult[] = []

  // Run all migrations
  results.push(await migratePayments())
  results.push(await migrateStudents())
  results.push(await migrateGroups())
  results.push(await migrateInventory())
  results.push(await migrateExpenses())
  results.push(await migrateDiscounts())

  // Print summary
  console.log('\n╔══════════════════════════════════════════════════════════════╗')
  console.log('║                    MIGRATION SUMMARY                          ║')
  console.log('╠══════════════════════════════════════════════════════════════╣')

  let totalMigrated = 0
  let totalSkipped = 0
  let totalErrors = 0

  for (const r of results) {
    console.log(
      `║  ${r.collection.padEnd(12)} | Total: ${String(r.total).padStart(4)} | Migrated: ${String(r.migrated).padStart(4)} | Skipped: ${String(r.skipped).padStart(4)} ║`
    )
    totalMigrated += r.migrated
    totalSkipped += r.skipped
    totalErrors += r.errors
  }

  console.log('╠══════════════════════════════════════════════════════════════╣')
  console.log(
    `║  TOTALS      | Migrated: ${String(totalMigrated).padStart(4)} | Skipped: ${String(totalSkipped).padStart(4)} | Errors: ${String(totalErrors).padStart(4)} ║`
  )
  console.log('╚══════════════════════════════════════════════════════════════╝')

  if (DRY_RUN) {
    console.log('\n✅ Dry run completed. Review the changes above.')
    console.log('   To execute the migration, set DRY_RUN = false and run again.')
  } else {
    console.log('\n✅ Migration completed!')
    console.log('\n📝 Next steps:')
    console.log('   1. Verify the data in Firebase Console')
    console.log('   2. Update the app code to work with EUR as primary currency')
    console.log('   3. Remove the dual-currency field logic (amountEUR, priceEUR, etc.)')
    console.log('   4. Test thoroughly before deploying')
  }
}

// Run migration
runMigration()
  .then(() => {
    console.log('\n✨ Done!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n💥 Migration failed:', error)
    process.exit(1)
  })
