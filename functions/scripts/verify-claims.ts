/**
 * verify-claims.ts — Верификация и синхронизация на Firebase Auth custom claims
 *
 * Проверява дали всички потребители в Firestore имат правилни custom claims в Auth.
 * Ако claims липсват или не съвпадат — сетва ги.
 *
 * Използване:
 *   npx tsx scripts/verify-claims.ts              # dry-run (само проверка)
 *   npx tsx scripts/verify-claims.ts --fix        # сетва липсващи/грешни claims
 */

import * as admin from 'firebase-admin'

// Use Firebase CLI's OAuth refresh token as application default credentials
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  const adcPath = process.env.APPDATA
    ? `${process.env.APPDATA}/firebase/kristiantimnevski_gmail_com_application_default_credentials.json`
    : `${process.env.HOME}/.config/firebase/kristiantimnevski_gmail_com_application_default_credentials.json`
  process.env.GOOGLE_APPLICATION_CREDENTIALS = adcPath
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: 'your-firebase-project',
})

const db = admin.firestore()
const fbAuth = admin.auth()

interface UserDoc {
  email?: string
  role?: string
  assignedGroups?: string[]
  studentIds?: string[]
}

interface ClaimsReport {
  total: number
  ok: number
  mismatched: number
  missing: number
  fixed: number
  errors: string[]
}

async function verifyAndFixClaims(dryRun: boolean): Promise<ClaimsReport> {
  const report: ClaimsReport = {
    total: 0,
    ok: 0,
    mismatched: 0,
    missing: 0,
    fixed: 0,
    errors: [],
  }

  // 1. Зареждаме всички users от Firestore
  const usersSnapshot = await db.collection('users').get()
  report.total = usersSnapshot.size

  console.log(`\n=== Verify Custom Claims ===`)
  console.log(`Режим: ${dryRun ? 'DRY-RUN (само проверка)' : 'FIX (ще сетва claims)'}`)
  console.log(`Намерени потребители: ${report.total}\n`)

  for (const doc of usersSnapshot.docs) {
    const uid = doc.id
    const userData = doc.data() as UserDoc
    const role = userData.role || 'parent'
    const groups = userData.assignedGroups || []
    const studentIds = userData.studentIds || []

    // Очаквани claims
    const expectedClaims: Record<string, unknown> = { role }
    if (groups.length > 0) expectedClaims.groups = groups
    if (studentIds.length > 0) expectedClaims.studentIds = studentIds

    try {
      // Проверяваме Auth user
      const authUser = await fbAuth.getUser(uid)
      const currentClaims = authUser.customClaims || {}

      // Сравняваме
      const claimsMatch =
        currentClaims.role === expectedClaims.role &&
        JSON.stringify(currentClaims.groups || []) ===
          JSON.stringify(expectedClaims.groups || []) &&
        JSON.stringify(currentClaims.studentIds || []) ===
          JSON.stringify(expectedClaims.studentIds || [])

      if (claimsMatch) {
        report.ok++
        continue
      }

      // Claims не съвпадат
      const hasClaims = currentClaims.role != null
      if (hasClaims) {
        report.mismatched++
        console.log(`MISMATCH ${userData.email || uid}:`)
        console.log(`  Auth claims: ${JSON.stringify(currentClaims)}`)
        console.log(`  Expected:    ${JSON.stringify(expectedClaims)}`)
      } else {
        report.missing++
        console.log(
          `MISSING  ${userData.email || uid}: няма claims, очаквани: ${JSON.stringify(expectedClaims)}`
        )
      }

      // Fix ако не е dry-run
      if (!dryRun) {
        await fbAuth.setCustomUserClaims(uid, expectedClaims)
        // Маркираме в Firestore
        await doc.ref.update({
          customClaimsSet: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        report.fixed++
        console.log(`  -> FIXED`)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      // auth/user-not-found = Firestore doc без Auth user
      if (message.includes('user-not-found')) {
        report.errors.push(`${userData.email || uid}: Firestore doc без Auth user`)
        console.log(`ERROR    ${userData.email || uid}: няма Auth user`)
      } else {
        report.errors.push(`${userData.email || uid}: ${message}`)
        console.log(`ERROR    ${userData.email || uid}: ${message}`)
      }
    }
  }

  return report
}

async function main() {
  const dryRun = !process.argv.includes('--fix')

  const report = await verifyAndFixClaims(dryRun)

  console.log(`\n=== Отчет ===`)
  console.log(`Общо потребители: ${report.total}`)
  console.log(`OK (claims съвпадат): ${report.ok}`)
  console.log(`Несъвпадащи claims: ${report.mismatched}`)
  console.log(`Липсващи claims: ${report.missing}`)
  if (!process.argv.includes('--fix')) {
    console.log(`\nЗа да поправите, пуснете: npx tsx scripts/verify-claims.ts --fix`)
  } else {
    console.log(`Поправени: ${report.fixed}`)
  }
  if (report.errors.length > 0) {
    console.log(`\nГрешки (${report.errors.length}):`)
    report.errors.forEach((e) => console.log(`  - ${e}`))
  }
  console.log()

  process.exit(report.errors.length > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
