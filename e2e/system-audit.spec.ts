/**
 * SYSTEM AUDIT - Пълен тест на Svetlinki EMS
 *
 * Цел: Да тестваме ЛОГИКАТА на системата, не само дали "работи"
 *
 * Сценарии:
 * 1. ADMIN - пълен достъп, създава данни
 * 2. TEACHER - ограничен достъп до своите групи
 * 3. PARENT - вижда само своите деца
 *
 * Критични проверки:
 * - dueDate се обновява след плащане
 * - Връзки между модули работят
 * - RBAC филтрира правилно
 */

import { test, expect, Page } from '@playwright/test'

// ============================================
// TEST CONFIGURATION
// ============================================

const BASE_URL = 'https://your-firebase-project.web.app'

const ACCOUNTS = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || '',
    password: process.env.E2E_ADMIN_PASSWORD || '',
    loginUrl: '/sys',
  },
  // TODO: Добави teacher и parent акаунти
  // teacher: { email: '', password: '', loginUrl: '/teacher-login' },
  // parent: { email: '', password: '', loginUrl: '/login' },
}

// Test results collector
const auditResults: AuditResult[] = []

interface AuditResult {
  category: string
  test: string
  expected: string
  actual: string
  status: 'PASS' | 'FAIL' | 'SKIP' | 'BUG'
  notes?: string
}

function logResult(result: AuditResult) {
  auditResults.push(result)
  const emoji = {
    PASS: '✅',
    FAIL: '❌',
    SKIP: '⏭️',
    BUG: '🐛',
  }[result.status]
  console.log(`${emoji} [${result.category}] ${result.test}: ${result.status}`)
  if (result.notes) console.log(`   Notes: ${result.notes}`)
}

// ============================================
// HELPER FUNCTIONS
// ============================================

async function login(page: Page, role: 'admin' | 'teacher' | 'parent') {
  const account = ACCOUNTS[role]
  if (!account?.email) {
    throw new Error(`No account configured for role: ${role}`)
  }

  await page.goto(`${BASE_URL}${account.loginUrl}`)
  await page.waitForLoadState('domcontentloaded')

  // /sys has different login form than /login
  if (account.loginUrl === '/sys') {
    // Admin Access page uses placeholder-based inputs
    await page.waitForSelector('input[placeholder="Email"]', { timeout: 15000 })
    await page.fill('input[placeholder="Email"]', account.email)
    await page.fill('input[placeholder="Password"]', account.password)
    await page.click('button:has-text("Login")')
  } else {
    // Standard login page uses data-testid
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.fill('[data-testid="login-email-input"]', account.email)
    await page.fill('[data-testid="login-password-input"]', account.password)
    await page.click('[data-testid="login-submit-button"]')
  }

  // Wait for redirect to dashboard
  await page.waitForURL('**/dashboard', { timeout: 20000 })
  await page.waitForLoadState('domcontentloaded')
  // Extra wait for Firebase data to load
  await page.waitForTimeout(3000)
}

async function navigateTo(page: Page, path: string) {
  // Try clicking sidebar link first
  const sidebarLink = page.locator(`a[href="${path}"]`).first()
  if (await sidebarLink.isVisible()) {
    await sidebarLink.click()
  } else {
    await page.goto(`${BASE_URL}${path}`)
  }
  await page.waitForLoadState('domcontentloaded')
  // Wait for Firebase data
  await page.waitForTimeout(2000)
}

async function takeScreenshot(page: Page, name: string) {
  await page.screenshot({
    path: `e2e/screenshots/audit-${name}.png`,
    fullPage: true,
  })
}

// ============================================
// ADMIN TESTS
// ============================================

test.describe('🔐 ADMIN Role Tests', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'admin')
  })

  test('Dashboard - Всички секции видими', async ({ page }) => {
    // Check stats cards
    const statsCards = await page.locator('.card').count()
    logResult({
      category: 'Dashboard',
      test: 'Stats cards visible',
      expected: '4+ cards',
      actual: `${statsCards} cards`,
      status: statsCards >= 4 ? 'PASS' : 'FAIL',
    })

    // Check financial data visible (admin only)
    const revenueVisible = await page.locator('text=Общи приходи').isVisible()
    logResult({
      category: 'Dashboard',
      test: 'Financial data visible for admin',
      expected: 'Revenue visible',
      actual: revenueVisible ? 'Visible' : 'Hidden',
      status: revenueVisible ? 'PASS' : 'FAIL',
    })

    // Check overdue payments section
    const overdueSection = await page.locator('text=Просрочени плащания').isVisible()
    logResult({
      category: 'Dashboard',
      test: 'Overdue payments section',
      expected: 'Section visible',
      actual: overdueSection ? 'Visible' : 'Hidden',
      status: overdueSection ? 'PASS' : 'FAIL',
    })

    // BUG CHECK: Are overdue payments clickable?
    const overdueItems = page.locator('text=Просрочени плащания').locator('..').locator('..')
    const firstOverdue = overdueItems.locator('.bg-red-50').first()
    if (await firstOverdue.isVisible()) {
      // Try to click
      await firstOverdue.click()
      // Check if anything happened (modal, navigation)
      const modalOpened = await page.locator('[role="dialog"]').isVisible()
      const urlChanged = !page.url().includes('/dashboard')

      logResult({
        category: 'Dashboard',
        test: 'Overdue payment clickable',
        expected: 'Opens modal or navigates to student',
        actual: modalOpened ? 'Modal opened' : urlChanged ? 'Navigated' : 'Nothing happened',
        status: modalOpened || urlChanged ? 'PASS' : 'BUG',
        notes: 'BASI.md казва че това е проблем',
      })
    }

    await takeScreenshot(page, 'dashboard-admin')
  })

  test('Students - CRUD операции', async ({ page }) => {
    await navigateTo(page, '/students')

    // Count students
    const studentRows = await page.locator('table tbody tr').count()
    logResult({
      category: 'Students',
      test: 'Students list loads',
      expected: 'Students visible',
      actual: `${studentRows} students`,
      status: studentRows > 0 ? 'PASS' : 'SKIP',
      notes: studentRows === 0 ? 'No test data' : undefined,
    })

    // Check if "Add Student" button exists
    const addButton = page.locator('button:has-text("Добави")').first()
    logResult({
      category: 'Students',
      test: 'Add student button',
      expected: 'Button visible',
      actual: (await addButton.isVisible()) ? 'Visible' : 'Hidden',
      status: (await addButton.isVisible()) ? 'PASS' : 'FAIL',
    })

    // Click on first student row
    if (studentRows > 0) {
      const firstRow = page.locator('table tbody tr').first()
      await firstRow.click()

      // Check if profile modal opens
      await page.waitForTimeout(500)
      const modalOpen = await page.locator('[role="dialog"]').isVisible()

      logResult({
        category: 'Students',
        test: 'Click student opens profile',
        expected: 'Profile modal opens',
        actual: modalOpen ? 'Modal opened' : 'Nothing happened',
        status: modalOpen ? 'PASS' : 'BUG',
      })

      // If modal is open, check for "Pay" button
      if (modalOpen) {
        const payButton = page
          .locator('[role="dialog"]')
          .locator('button:has-text("Плати"), button:has-text("Pay")')
        const hasPayButton = await payButton.isVisible()

        logResult({
          category: 'Students',
          test: 'Profile modal has Pay button',
          expected: 'Pay button visible',
          actual: hasPayButton ? 'Has button' : 'No button',
          status: hasPayButton ? 'PASS' : 'BUG',
          notes: 'BASI.md казва че това липсва',
        })

        // Close modal
        await page.keyboard.press('Escape')
      }
    }

    await takeScreenshot(page, 'students-admin')
  })

  test('Payments - dueDate обновяване', async ({ page }) => {
    await navigateTo(page, '/students')
    await page.waitForTimeout(1000)

    // Get first student's dueDate before payment
    const firstStudentRow = page.locator('table tbody tr').first()
    const dueDateBefore = await firstStudentRow.locator('td').nth(4).textContent() // Adjust column index

    logResult({
      category: 'Payments',
      test: 'Student dueDate before payment',
      expected: 'Date visible',
      actual: dueDateBefore || 'Not found',
      status: dueDateBefore ? 'PASS' : 'SKIP',
    })

    // Navigate to payments
    await navigateTo(page, '/payments')

    // Check if we can create a payment
    const addPaymentBtn = page
      .locator('button:has-text("Добави плащане"), button:has-text("Ново плащане")')
      .first()

    logResult({
      category: 'Payments',
      test: 'Add payment button',
      expected: 'Button visible',
      actual: (await addPaymentBtn.isVisible()) ? 'Visible' : 'Hidden',
      status: (await addPaymentBtn.isVisible()) ? 'PASS' : 'FAIL',
    })

    await takeScreenshot(page, 'payments-admin')

    // NOTE: Full payment test with dueDate verification would require:
    // 1. Create payment for student
    // 2. Check student's dueDate updated
    // This is marked for manual verification
    logResult({
      category: 'Payments',
      test: 'dueDate updates after payment',
      expected: 'dueDate += 1 month',
      actual: 'NEEDS MANUAL TEST',
      status: 'SKIP',
      notes: 'User reports this may not work correctly',
    })
  })

  test('Parents - връзка с деца', async ({ page }) => {
    await navigateTo(page, '/parents')
    await page.waitForTimeout(1000)

    const parentRows = await page.locator('table tbody tr').count()

    logResult({
      category: 'Parents',
      test: 'Parents list loads',
      expected: 'Parents visible',
      actual: `${parentRows} parents`,
      status: parentRows > 0 ? 'PASS' : 'SKIP',
    })

    if (parentRows > 0) {
      // Check if children column shows clickable names
      const firstRow = page.locator('table tbody tr').first()
      const childrenCell = firstRow.locator('td').nth(3) // Adjust index

      // Try to find clickable child links
      const childLinks = childrenCell.locator('a, button, [role="button"]')
      const hasClickableChildren = (await childLinks.count()) > 0

      logResult({
        category: 'Parents',
        test: 'Children names are clickable',
        expected: 'Clickable links to child profiles',
        actual: hasClickableChildren ? 'Clickable' : 'Not clickable',
        status: hasClickableChildren ? 'PASS' : 'BUG',
        notes: 'BASI.md казва че това липсва',
      })

      // Check if there's a payments section/tab
      await firstRow.click()
      await page.waitForTimeout(500)

      const modalOpen = await page.locator('[role="dialog"]').isVisible()
      if (modalOpen) {
        const paymentsTab = page
          .locator('[role="dialog"]')
          .locator('text=Плащания, text=Payments, button:has-text("Плащания")')

        logResult({
          category: 'Parents',
          test: 'Parent modal shows children payments',
          expected: 'Payments section visible',
          actual: (await paymentsTab.isVisible()) ? 'Has section' : 'No section',
          status: (await paymentsTab.isVisible()) ? 'PASS' : 'BUG',
          notes: 'BASI.md казва че това липсва',
        })

        await page.keyboard.press('Escape')
      }
    }

    await takeScreenshot(page, 'parents-admin')
  })

  test('Groups - списък ученици', async ({ page }) => {
    await navigateTo(page, '/groups')
    await page.waitForTimeout(1000)

    const groupCards = await page.locator('.card, table tbody tr').count()

    logResult({
      category: 'Groups',
      test: 'Groups list loads',
      expected: 'Groups visible',
      actual: `${groupCards} groups`,
      status: groupCards > 0 ? 'PASS' : 'SKIP',
    })

    if (groupCards > 0) {
      // Click on first group
      const firstGroup = page.locator('.card, table tbody tr').first()
      await firstGroup.click()
      await page.waitForTimeout(500)

      // Check if students list appears
      const studentsVisible = await page.locator('text=Ученици, text=Students').isVisible()
      const studentListVisible = await page.locator('table tbody tr, .student-list').isVisible()

      logResult({
        category: 'Groups',
        test: 'Click group shows students',
        expected: 'Students list visible',
        actual: studentsVisible || studentListVisible ? 'Shows students' : 'No students shown',
        status: studentsVisible || studentListVisible ? 'PASS' : 'BUG',
        notes: 'BASI.md казва че това липсва',
      })
    }

    await takeScreenshot(page, 'groups-admin')
  })

  test('Discounts - линк към ученик', async ({ page }) => {
    await navigateTo(page, '/discounts')
    await page.waitForTimeout(1000)

    const discountRows = await page.locator('table tbody tr').count()

    if (discountRows > 0) {
      // Check if student name is clickable
      const firstRow = page.locator('table tbody tr').first()
      const studentNameCell = firstRow.locator('td').first()
      const studentLink = studentNameCell.locator('a, button, [role="button"]')

      logResult({
        category: 'Discounts',
        test: 'Student name is clickable',
        expected: 'Clickable link to profile',
        actual: (await studentLink.count()) > 0 ? 'Clickable' : 'Not clickable',
        status: (await studentLink.count()) > 0 ? 'PASS' : 'BUG',
        notes: 'BASI.md казва че това липсва',
      })
    } else {
      logResult({
        category: 'Discounts',
        test: 'Discounts list',
        expected: 'Discounts visible',
        actual: 'No discounts',
        status: 'SKIP',
      })
    }

    await takeScreenshot(page, 'discounts-admin')
  })

  test('Admin Panel - users & audit logs', async ({ page }) => {
    await navigateTo(page, '/admin')
    await page.waitForTimeout(1000)

    // Check users tab
    const usersTab = page
      .locator('button:has-text("Потребители"), button:has-text("Users")')
      .first()
    if (await usersTab.isVisible()) {
      await usersTab.click()
      await page.waitForTimeout(500)

      const userRows = await page.locator('table tbody tr').count()
      logResult({
        category: 'Admin',
        test: 'Users list loads from Firebase',
        expected: 'Real users from Firestore',
        actual: `${userRows} users`,
        status: userRows > 0 ? 'PASS' : 'FAIL',
        notes: 'Преди беше hardcoded',
      })
    }

    // Check audit logs tab
    const auditTab = page.locator('button:has-text("История"), button:has-text("Audit")').first()
    if (await auditTab.isVisible()) {
      await auditTab.click()
      await page.waitForTimeout(500)

      const logRows = await page.locator('table tbody tr').count()
      logResult({
        category: 'Admin',
        test: 'Audit logs load from Firebase',
        expected: 'Real logs from activity_logs collection',
        actual: `${logRows} logs`,
        status: logRows > 0 ? 'PASS' : 'FAIL',
        notes: 'Преди беше hardcoded',
      })
    }

    await takeScreenshot(page, 'admin-panel')
  })
})

// ============================================
// FINAL REPORT
// ============================================

test.afterAll(async () => {
  console.log('\n')
  console.log('═══════════════════════════════════════════════════════')
  console.log('           SYSTEM AUDIT REPORT - SVETLINKI EMS          ')
  console.log('═══════════════════════════════════════════════════════')
  console.log('')

  const passed = auditResults.filter((r) => r.status === 'PASS').length
  const failed = auditResults.filter((r) => r.status === 'FAIL').length
  const bugs = auditResults.filter((r) => r.status === 'BUG').length
  const skipped = auditResults.filter((r) => r.status === 'SKIP').length

  console.log(`✅ PASS: ${passed}`)
  console.log(`❌ FAIL: ${failed}`)
  console.log(`🐛 BUG:  ${bugs}`)
  console.log(`⏭️ SKIP: ${skipped}`)
  console.log('')

  if (bugs > 0) {
    console.log('🐛 BUGS FOUND (логически проблеми):')
    console.log('─────────────────────────────────────')
    auditResults
      .filter((r) => r.status === 'BUG')
      .forEach((r) => {
        console.log(`  [${r.category}] ${r.test}`)
        console.log(`    Expected: ${r.expected}`)
        console.log(`    Actual: ${r.actual}`)
        if (r.notes) console.log(`    Notes: ${r.notes}`)
        console.log('')
      })
  }

  if (failed > 0) {
    console.log('❌ FAILURES (технически проблеми):')
    console.log('────────────────────────────────────')
    auditResults
      .filter((r) => r.status === 'FAIL')
      .forEach((r) => {
        console.log(`  [${r.category}] ${r.test}`)
        console.log(`    Expected: ${r.expected}`)
        console.log(`    Actual: ${r.actual}`)
        console.log('')
      })
  }

  console.log('═══════════════════════════════════════════════════════')
})
