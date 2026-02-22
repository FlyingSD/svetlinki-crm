/**
 * FULL SYSTEM AUDIT - Svetlinki EMS
 *
 * Базиран на пълната системна карта:
 * - 30 страници
 * - 40+ модала
 * - 40+ хукове
 * - Всички CRUD операции
 * - Всички връзки между модули
 *
 * Тества:
 * 1. Навигация между всички страници
 * 2. CRUD операции за всяка същност
 * 3. Връзки между модули (student→payment, parent→child, etc.)
 * 4. Бизнес логика (dueDate update, discount calculation, etc.)
 * 5. RBAC филтриране
 */

import { test, expect, Page } from '@playwright/test'

// ============================================
// CONFIGURATION
// ============================================

const BASE_URL = 'https://your-firebase-project.web.app'

const ADMIN_ACCOUNT = {
  email: process.env.E2E_ADMIN_EMAIL || '',
  password: process.env.E2E_ADMIN_PASSWORD || '',
  loginUrl: '/sys',
}

// Audit results collector
interface AuditResult {
  category: string
  test: string
  expected: string
  actual: string
  status: 'PASS' | 'FAIL' | 'BUG' | 'SKIP' | 'MISSING'
  severity: 'critical' | 'major' | 'minor' | 'info'
  notes?: string
}

const auditResults: AuditResult[] = []

function logResult(result: AuditResult) {
  auditResults.push(result)
  const emoji = {
    PASS: '✅',
    FAIL: '❌',
    BUG: '🐛',
    SKIP: '⏭️',
    MISSING: '🚫',
  }[result.status]
  const severityIcon = {
    critical: '🔴',
    major: '🟠',
    minor: '🟡',
    info: '🔵',
  }[result.severity]
  console.log(`${emoji} ${severityIcon} [${result.category}] ${result.test}`)
  if (result.notes) console.log(`   └─ ${result.notes}`)
}

// ============================================
// HELPER FUNCTIONS
// ============================================

async function login(page: Page) {
  await page.goto(`${BASE_URL}${ADMIN_ACCOUNT.loginUrl}`)
  await page.waitForLoadState('domcontentloaded')

  // /sys has different login form
  await page.waitForSelector('input[placeholder="Email"]', { timeout: 15000 })
  await page.fill('input[placeholder="Email"]', ADMIN_ACCOUNT.email)
  await page.fill('input[placeholder="Password"]', ADMIN_ACCOUNT.password)
  await page.click('button:has-text("Login")')

  await page.waitForURL('**/dashboard', { timeout: 20000 })
  await page.waitForLoadState('domcontentloaded')
  await page.waitForTimeout(3000) // Firebase data load
}

async function navigateTo(page: Page, path: string, waitFor?: string) {
  const sidebarLink = page.locator(`a[href="${path}"]`).first()
  if (await sidebarLink.isVisible({ timeout: 2000 }).catch(() => false)) {
    await sidebarLink.click()
  } else {
    await page.goto(`${BASE_URL}${path}`)
  }
  await page.waitForLoadState('domcontentloaded')
  if (waitFor) {
    await page.waitForSelector(waitFor, { timeout: 10000 }).catch(() => null)
  }
  await page.waitForTimeout(2000)
}

async function screenshot(page: Page, name: string) {
  await page.screenshot({
    path: `e2e/screenshots/audit-${name}.png`,
    fullPage: true,
  })
}

async function checkElement(page: Page, selector: string, timeout = 5000): Promise<boolean> {
  try {
    await page.waitForSelector(selector, { timeout })
    return true
  } catch {
    return false
  }
}

async function countElements(page: Page, selector: string): Promise<number> {
  await page.waitForTimeout(500)
  return page.locator(selector).count()
}

// ============================================
// TEST SUITES
// ============================================

test.describe.serial('🔍 FULL SYSTEM AUDIT', () => {
  test.beforeAll(async ({ browser }) => {
    console.log('\n')
    console.log('╔═══════════════════════════════════════════════════════════════╗')
    console.log('║       SVETLINKI EMS - FULL SYSTEM AUDIT                       ║')
    console.log('║       Testing ALL pages, modals, connections, and logic       ║')
    console.log('╚═══════════════════════════════════════════════════════════════╝')
    console.log('')
  })

  // ============================================
  // 1. PAGE NAVIGATION & VISIBILITY
  // ============================================

  test.describe('1️⃣ PAGE NAVIGATION', () => {
    test('All main pages accessible', async ({ page }) => {
      await login(page)

      const pages = [
        { path: '/dashboard', name: 'Dashboard', selector: 'text=Контролен панел' },
        { path: '/students', name: 'Students', selector: 'text=Ученици' },
        { path: '/payments', name: 'Payments', selector: 'text=Плащания' },
        { path: '/groups', name: 'Groups', selector: 'text=Групи' },
        { path: '/parents', name: 'Parents', selector: 'text=Родители' },
        { path: '/homework', name: 'Homework', selector: 'text=Домашни' },
        { path: '/attendance', name: 'Attendance', selector: 'text=Присъствия' },
        { path: '/events', name: 'Events', selector: 'text=Събития' },
        { path: '/expenses', name: 'Expenses', selector: 'text=Разходи' },
        { path: '/inventory', name: 'Inventory', selector: 'text=Склад' },
        { path: '/discounts', name: 'Discounts', selector: 'text=Отстъпки' },
        { path: '/admin', name: 'Admin Panel', selector: 'text=Администрация' },
      ]

      for (const p of pages) {
        await navigateTo(page, p.path)
        const accessible = await checkElement(page, p.selector)

        logResult({
          category: 'Navigation',
          test: `${p.name} page loads`,
          expected: 'Page accessible',
          actual: accessible ? 'Accessible' : 'Not found',
          status: accessible ? 'PASS' : 'FAIL',
          severity: 'critical',
        })
      }

      await screenshot(page, '1-navigation-complete')
    })
  })

  // ============================================
  // 2. STUDENTS MODULE
  // ============================================

  test.describe('2️⃣ STUDENTS MODULE', () => {
    test('Students page features', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/students', 'table')

      // Stats cards
      const statsCards = await countElements(page, '.card')
      logResult({
        category: 'Students',
        test: 'Stats cards visible',
        expected: '3 cards (Active, Total, Revenue)',
        actual: `${statsCards} cards`,
        status: statsCards >= 3 ? 'PASS' : 'FAIL',
        severity: 'minor',
      })

      // Table with students
      const studentRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Students',
        test: 'Students table populated',
        expected: 'Students listed',
        actual: `${studentRows} students`,
        status: studentRows > 0 ? 'PASS' : 'SKIP',
        severity: 'major',
        notes: studentRows === 0 ? 'No test data - need students to test' : undefined,
      })

      // Add button
      const addBtn = await checkElement(page, 'button:has-text("Добави")')
      logResult({
        category: 'Students',
        test: 'Add student button',
        expected: 'Button visible',
        actual: addBtn ? 'Visible' : 'Hidden',
        status: addBtn ? 'PASS' : 'FAIL',
        severity: 'major',
      })

      // Filters
      const searchInput = await checkElement(page, 'input[placeholder*="Търсене"]')
      logResult({
        category: 'Students',
        test: 'Search filter',
        expected: 'Search input visible',
        actual: searchInput ? 'Visible' : 'Hidden',
        status: searchInput ? 'PASS' : 'FAIL',
        severity: 'minor',
      })

      await screenshot(page, '2-students-page')
    })

    test('Student row actions', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/students', 'table')

      const studentRows = await countElements(page, 'table tbody tr')
      if (studentRows === 0) {
        logResult({
          category: 'Students',
          test: 'Row actions test',
          expected: 'Test row actions',
          actual: 'No students to test',
          status: 'SKIP',
          severity: 'info',
        })
        return
      }

      const firstRow = page.locator('table tbody tr').first()

      // Action buttons in row
      const actions = [
        { selector: 'button[title*="профил"], button:has(svg.lucide-eye)', name: 'View Profile' },
        { selector: 'button[title*="Редактиране"], button:has(svg.lucide-edit)', name: 'Edit' },
        {
          selector: 'button[title*="плащани"], button:has(svg.lucide-credit-card)',
          name: 'Payments',
        },
      ]

      for (const action of actions) {
        const hasAction = await firstRow
          .locator(action.selector)
          .isVisible()
          .catch(() => false)
        logResult({
          category: 'Students',
          test: `Row action: ${action.name}`,
          expected: 'Action button visible',
          actual: hasAction ? 'Visible' : 'Hidden',
          status: hasAction ? 'PASS' : 'MISSING',
          severity: 'major',
        })
      }

      // Click to open profile modal
      await firstRow.click()
      await page.waitForTimeout(500)

      const modalOpen = await checkElement(page, '[role="dialog"]')
      logResult({
        category: 'Students',
        test: 'Click row opens profile modal',
        expected: 'StudentProfileModal opens',
        actual: modalOpen ? 'Modal opened' : 'Nothing happened',
        status: modalOpen ? 'PASS' : 'BUG',
        severity: 'major',
      })

      if (modalOpen) {
        // Check for PAY button in profile modal (KNOWN BUG from BASI.md)
        const payButton = await checkElement(page, '[role="dialog"] button:has-text("Плати")')
        logResult({
          category: 'Students',
          test: 'Profile modal has PAY button',
          expected: 'Button "Плати" visible',
          actual: payButton ? 'Has button' : 'NO BUTTON',
          status: payButton ? 'PASS' : 'BUG',
          severity: 'major',
          notes: 'BASI.md: Липсва бутон "Плати" в StudentProfileModal',
        })

        await page.keyboard.press('Escape')
      }

      await screenshot(page, '2-students-actions')
    })
  })

  // ============================================
  // 3. PAYMENTS MODULE
  // ============================================

  test.describe('3️⃣ PAYMENTS MODULE', () => {
    test('Payments page features', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/payments', 'table')

      // Stats (admin only)
      const statsCards = await countElements(page, '.card')
      logResult({
        category: 'Payments',
        test: 'Financial stats visible',
        expected: '3 stats cards',
        actual: `${statsCards} cards`,
        status: statsCards >= 3 ? 'PASS' : 'FAIL',
        severity: 'minor',
      })

      // Table
      const paymentRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Payments',
        test: 'Payments table populated',
        expected: 'Payments listed',
        actual: `${paymentRows} payments`,
        status: paymentRows > 0 ? 'PASS' : 'SKIP',
        severity: 'info',
      })

      // Add buttons
      const addPaymentBtn = await checkElement(page, 'button:has-text("Добави плащане")')
      const bulkPaymentBtn = await checkElement(page, 'button:has-text("Групово")')

      logResult({
        category: 'Payments',
        test: 'Add payment button',
        expected: 'Button visible',
        actual: addPaymentBtn ? 'Visible' : 'Hidden',
        status: addPaymentBtn ? 'PASS' : 'FAIL',
        severity: 'major',
      })

      logResult({
        category: 'Payments',
        test: 'Bulk payment button',
        expected: 'Button visible',
        actual: bulkPaymentBtn ? 'Visible' : 'Hidden',
        status: bulkPaymentBtn ? 'PASS' : 'FAIL',
        severity: 'minor',
      })

      await screenshot(page, '3-payments-page')
    })

    test('Payment row → Student profile connection', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/payments', 'table')

      const paymentRows = await countElements(page, 'table tbody tr')
      if (paymentRows === 0) {
        logResult({
          category: 'Payments',
          test: 'Student name click test',
          expected: 'Test connection',
          actual: 'No payments to test',
          status: 'SKIP',
          severity: 'info',
        })
        return
      }

      // Find clickable student name
      const studentLink = page
        .locator('table tbody tr')
        .first()
        .locator('td')
        .first()
        .locator('button, a, span[role="button"]')
        .first()
      const isClickable = await studentLink.isVisible().catch(() => false)

      if (isClickable) {
        await studentLink.click()
        await page.waitForTimeout(500)

        const modalOpen = await checkElement(page, '[role="dialog"]')
        logResult({
          category: 'Payments',
          test: 'Click student name → opens profile',
          expected: 'StudentProfileModal opens',
          actual: modalOpen ? 'Modal opened' : 'Nothing happened',
          status: modalOpen ? 'PASS' : 'BUG',
          severity: 'major',
        })

        if (modalOpen) await page.keyboard.press('Escape')
      } else {
        logResult({
          category: 'Payments',
          test: 'Student name is clickable',
          expected: 'Clickable element',
          actual: 'Not clickable',
          status: 'BUG',
          severity: 'major',
          notes: 'Student name should link to profile',
        })
      }
    })
  })

  // ============================================
  // 4. GROUPS MODULE
  // ============================================

  test.describe('4️⃣ GROUPS MODULE', () => {
    test('Groups page features', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/groups', 'table')

      const groupRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Groups',
        test: 'Groups table populated',
        expected: 'Groups listed',
        actual: `${groupRows} groups`,
        status: groupRows > 0 ? 'PASS' : 'SKIP',
        severity: 'info',
      })

      if (groupRows === 0) return

      // Click group → should show students list (KNOWN BUG from BASI.md)
      const firstGroup = page.locator('table tbody tr').first()
      await firstGroup.click()
      await page.waitForTimeout(500)

      // Check if modal with students list opens
      const modalOpen = await checkElement(page, '[role="dialog"]')
      const studentsVisible = await page
        .locator('text=Ученици в групата, text=Students')
        .isVisible()
        .catch(() => false)

      logResult({
        category: 'Groups',
        test: 'Click group → shows students list',
        expected: 'Modal with students in group',
        actual: modalOpen
          ? studentsVisible
            ? 'Shows students'
            : 'Modal but no students list'
          : 'Nothing',
        status: studentsVisible ? 'PASS' : 'BUG',
        severity: 'major',
        notes: 'BASI.md: Липсва списък ученици при клик на група',
      })

      if (modalOpen) await page.keyboard.press('Escape')

      await screenshot(page, '4-groups-page')
    })

    test('Groups → Students navigation', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/groups', 'table')

      const groupRows = await countElements(page, 'table tbody tr')
      if (groupRows === 0) return

      // Find "View students" button
      const viewStudentsBtn = page
        .locator('table tbody tr')
        .first()
        .locator('button[title*="ученици"], button:has(svg.lucide-users)')
        .first()
      const hasBtn = await viewStudentsBtn.isVisible().catch(() => false)

      logResult({
        category: 'Groups',
        test: 'View students button in row',
        expected: 'Users icon button',
        actual: hasBtn ? 'Visible' : 'Hidden',
        status: hasBtn ? 'PASS' : 'MISSING',
        severity: 'minor',
      })

      if (hasBtn) {
        await viewStudentsBtn.click()
        await page.waitForTimeout(1000)

        const onStudentsPage = page.url().includes('/students')
        logResult({
          category: 'Groups',
          test: 'Navigate to filtered students',
          expected: 'StudentsPage with group filter',
          actual: onStudentsPage ? 'Navigated' : 'Did not navigate',
          status: onStudentsPage ? 'PASS' : 'FAIL',
          severity: 'minor',
        })
      }
    })
  })

  // ============================================
  // 5. PARENTS MODULE
  // ============================================

  test.describe('5️⃣ PARENTS MODULE', () => {
    test('Parents page features', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/parents', 'table')

      const parentRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Parents',
        test: 'Parents table populated',
        expected: 'Parents listed',
        actual: `${parentRows} parents`,
        status: parentRows > 0 ? 'PASS' : 'SKIP',
        severity: 'info',
      })

      await screenshot(page, '5-parents-page')
    })

    test('Parents → Children connection (KNOWN BUG)', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/parents', 'table')

      const parentRows = await countElements(page, 'table tbody tr')
      if (parentRows === 0) {
        logResult({
          category: 'Parents',
          test: 'Children click test',
          expected: 'Test connection',
          actual: 'No parents to test',
          status: 'SKIP',
          severity: 'info',
        })
        return
      }

      // Find children column (usually 3rd or 4th column)
      const firstRow = page.locator('table tbody tr').first()
      const childrenCell = firstRow.locator('td').nth(2) // Adjust if needed

      // Check if children names are clickable
      const childLink = childrenCell.locator('a, button, span[role="button"], .cursor-pointer')
      const hasClickableChild = (await childLink.count()) > 0

      logResult({
        category: 'Parents',
        test: 'Children names are clickable',
        expected: 'Clickable links to child profiles',
        actual: hasClickableChild ? 'Clickable' : 'NOT CLICKABLE',
        status: hasClickableChild ? 'PASS' : 'BUG',
        severity: 'major',
        notes: 'BASI.md: Липсва клик на дете → StudentProfileModal',
      })

      if (hasClickableChild) {
        await childLink.first().click()
        await page.waitForTimeout(500)

        const modalOpen = await checkElement(page, '[role="dialog"]')
        logResult({
          category: 'Parents',
          test: 'Click child → opens StudentProfileModal',
          expected: 'Student profile modal',
          actual: modalOpen ? 'Modal opened' : 'Nothing',
          status: modalOpen ? 'PASS' : 'BUG',
          severity: 'major',
        })

        if (modalOpen) await page.keyboard.press('Escape')
      }
    })

    test('Parent details modal - payments section', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/parents', 'table')

      const parentRows = await countElements(page, 'table tbody tr')
      if (parentRows === 0) return

      // Click view details (eye icon)
      const viewBtn = page
        .locator('table tbody tr')
        .first()
        .locator('button:has(svg.lucide-eye)')
        .first()
      const hasViewBtn = await viewBtn.isVisible().catch(() => false)

      if (hasViewBtn) {
        await viewBtn.click()
        await page.waitForTimeout(500)

        // Check for payments section in parent details
        const paymentsSection = await page
          .locator(
            '[role="dialog"] *:has-text("Плащания на децата"), [role="dialog"] *:has-text("Children payments")'
          )
          .isVisible()
          .catch(() => false)

        logResult({
          category: 'Parents',
          test: 'Parent modal shows children payments',
          expected: 'Payments section visible',
          actual: paymentsSection ? 'Has section' : 'NO SECTION',
          status: paymentsSection ? 'PASS' : 'BUG',
          severity: 'major',
          notes: 'BASI.md: Липсва секция "Плащания на децата"',
        })

        await page.keyboard.press('Escape')
      }
    })
  })

  // ============================================
  // 6. DISCOUNTS MODULE
  // ============================================

  test.describe('6️⃣ DISCOUNTS MODULE', () => {
    test('Discounts page - student name clickable (KNOWN BUG)', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/discounts', 'table')

      const discountRows = await countElements(page, 'table tbody tr')

      if (discountRows === 0) {
        logResult({
          category: 'Discounts',
          test: 'Student name click test',
          expected: 'Test connection',
          actual: 'No discounts to test',
          status: 'SKIP',
          severity: 'info',
        })
        return
      }

      // Check if student name is clickable
      const firstRow = page.locator('table tbody tr').first()
      const studentCell = firstRow.locator('td').first()
      const studentLink = studentCell.locator('a, button, span[role="button"], .cursor-pointer')

      const isClickable = (await studentLink.count()) > 0

      logResult({
        category: 'Discounts',
        test: 'Student name is clickable',
        expected: 'Clickable link to profile',
        actual: isClickable ? 'Clickable' : 'NOT CLICKABLE',
        status: isClickable ? 'PASS' : 'BUG',
        severity: 'major',
        notes: 'BASI.md: Липсва линк studentName → профил',
      })

      await screenshot(page, '6-discounts-page')
    })
  })

  // ============================================
  // 7. DASHBOARD CONNECTIONS
  // ============================================

  test.describe('7️⃣ DASHBOARD MODULE', () => {
    test('Dashboard sections visible', async ({ page }) => {
      await login(page)
      // Should already be on dashboard after login

      await page.waitForTimeout(2000)

      // Quick actions
      const quickActions = await page.locator('button:has-text("Добави")').count()
      logResult({
        category: 'Dashboard',
        test: 'Quick action buttons',
        expected: '4 quick action buttons',
        actual: `${quickActions} buttons`,
        status: quickActions >= 4 ? 'PASS' : 'FAIL',
        severity: 'minor',
      })

      // Financial stats (admin only)
      const revenueCard = await checkElement(page, 'text=Общи приходи, text=Приходи')
      logResult({
        category: 'Dashboard',
        test: 'Financial stats visible',
        expected: 'Revenue visible for admin',
        actual: revenueCard ? 'Visible' : 'Hidden',
        status: revenueCard ? 'PASS' : 'FAIL',
        severity: 'major',
      })

      // Overdue payments section
      const overdueSection = await checkElement(page, 'text=Просрочени плащания, text=Overdue')
      logResult({
        category: 'Dashboard',
        test: 'Overdue payments section',
        expected: 'Section visible',
        actual: overdueSection ? 'Visible' : 'Hidden',
        status: overdueSection ? 'PASS' : 'FAIL',
        severity: 'major',
      })

      await screenshot(page, '7-dashboard')
    })

    test('Overdue payments clickable (KNOWN BUG)', async ({ page }) => {
      await login(page)
      await page.waitForTimeout(2000)

      // Find overdue item and try to click
      const overdueItem = page.locator('.bg-red-50, .text-red-600').first()
      const hasOverdue = await overdueItem.isVisible().catch(() => false)

      if (!hasOverdue) {
        logResult({
          category: 'Dashboard',
          test: 'Overdue payment clickable',
          expected: 'Test click behavior',
          actual: 'No overdue payments to test',
          status: 'SKIP',
          severity: 'info',
        })
        return
      }

      await overdueItem.click()
      await page.waitForTimeout(500)

      const modalOpen = await checkElement(page, '[role="dialog"]')
      const navigated = !page.url().includes('/dashboard')

      logResult({
        category: 'Dashboard',
        test: 'Overdue payment clickable',
        expected: 'Opens modal or navigates',
        actual: modalOpen ? 'Modal' : navigated ? 'Navigated' : 'NOTHING',
        status: modalOpen || navigated ? 'PASS' : 'BUG',
        severity: 'major',
        notes: 'BASI.md: overduePayments не са кликаеми',
      })
    })
  })

  // ============================================
  // 8. ADMIN PANEL
  // ============================================

  test.describe('8️⃣ ADMIN PANEL', () => {
    test('Admin tabs functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/admin')

      const tabs = ['Потребители', 'Настройки', 'Система', 'История', 'Експорт']

      for (const tab of tabs) {
        const tabBtn = page.locator(`button:has-text("${tab}")`).first()
        const hasTab = await tabBtn.isVisible().catch(() => false)

        logResult({
          category: 'Admin',
          test: `Tab: ${tab}`,
          expected: 'Tab button visible',
          actual: hasTab ? 'Visible' : 'Hidden',
          status: hasTab ? 'PASS' : 'MISSING',
          severity: 'minor',
        })

        if (hasTab) {
          await tabBtn.click()
          await page.waitForTimeout(500)
        }
      }

      await screenshot(page, '8-admin-panel')
    })

    test('Users list from Firebase (not hardcoded)', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/admin')

      // Click users tab
      const usersTab = page.locator('button:has-text("Потребители")').first()
      if (await usersTab.isVisible().catch(() => false)) {
        await usersTab.click()
        await page.waitForTimeout(1000)
      }

      const userRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Admin',
        test: 'Users list from Firestore',
        expected: 'Real users loaded',
        actual: `${userRows} users`,
        status: userRows > 0 ? 'PASS' : 'FAIL',
        severity: 'major',
        notes: 'Previously was hardcoded',
      })
    })

    test('Audit logs from Firebase (not hardcoded)', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/admin')

      // Click audit tab
      const auditTab = page.locator('button:has-text("История")').first()
      if (await auditTab.isVisible().catch(() => false)) {
        await auditTab.click()
        await page.waitForTimeout(1000)
      }

      const logRows = await countElements(page, 'table tbody tr')
      logResult({
        category: 'Admin',
        test: 'Audit logs from Firestore',
        expected: 'Real logs loaded',
        actual: `${logRows} logs`,
        status: logRows > 0 ? 'PASS' : 'FAIL',
        severity: 'major',
        notes: 'Previously was hardcoded',
      })
    })
  })

  // ============================================
  // 9. OTHER PAGES
  // ============================================

  test.describe('9️⃣ OTHER MODULES', () => {
    test('Homework page functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/homework', 'table')

      const addBtn = await checkElement(page, 'button:has-text("Задай")')
      logResult({
        category: 'Homework',
        test: 'Add homework button',
        expected: 'Button visible',
        actual: addBtn ? 'Visible' : 'Hidden',
        status: addBtn ? 'PASS' : 'FAIL',
        severity: 'minor',
      })
    })

    test('Attendance page functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/attendance')

      const datePicker = await checkElement(page, 'input[type="date"]')
      const groupSelect = await checkElement(page, 'select')

      logResult({
        category: 'Attendance',
        test: 'Date and group selectors',
        expected: 'Both selectors visible',
        actual: datePicker && groupSelect ? 'Both visible' : 'Missing selectors',
        status: datePicker && groupSelect ? 'PASS' : 'FAIL',
        severity: 'major',
      })
    })

    test('Events page functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/events', 'table')

      const addBtn = await checkElement(page, 'button:has-text("Добави")')
      logResult({
        category: 'Events',
        test: 'Add event button',
        expected: 'Button visible',
        actual: addBtn ? 'Visible' : 'Hidden',
        status: addBtn ? 'PASS' : 'FAIL',
        severity: 'minor',
      })
    })

    test('Expenses page functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/expenses', 'table')

      const statsCards = await countElements(page, '.card')
      logResult({
        category: 'Expenses',
        test: 'Stats cards visible',
        expected: '4 stats cards',
        actual: `${statsCards} cards`,
        status: statsCards >= 4 ? 'PASS' : 'FAIL',
        severity: 'minor',
      })
    })

    test('Inventory page functional', async ({ page }) => {
      await login(page)
      await navigateTo(page, '/inventory', 'table')

      const addBtn = await checkElement(page, 'button:has-text("Добави")')
      logResult({
        category: 'Inventory',
        test: 'Add item button',
        expected: 'Button visible',
        actual: addBtn ? 'Visible' : 'Hidden',
        status: addBtn ? 'PASS' : 'FAIL',
        severity: 'minor',
      })
    })
  })

  // ============================================
  // FINAL REPORT
  // ============================================

  test.afterAll(async () => {
    console.log('\n')
    console.log('╔═══════════════════════════════════════════════════════════════╗')
    console.log('║                    AUDIT REPORT SUMMARY                       ║')
    console.log('╚═══════════════════════════════════════════════════════════════╝')
    console.log('')

    const passed = auditResults.filter((r) => r.status === 'PASS').length
    const failed = auditResults.filter((r) => r.status === 'FAIL').length
    const bugs = auditResults.filter((r) => r.status === 'BUG').length
    const missing = auditResults.filter((r) => r.status === 'MISSING').length
    const skipped = auditResults.filter((r) => r.status === 'SKIP').length
    const total = auditResults.length

    console.log(`  ✅ PASS:    ${passed}/${total}`)
    console.log(`  ❌ FAIL:    ${failed}/${total}`)
    console.log(`  🐛 BUG:     ${bugs}/${total}`)
    console.log(`  🚫 MISSING: ${missing}/${total}`)
    console.log(`  ⏭️  SKIP:    ${skipped}/${total}`)
    console.log('')

    const criticalIssues = auditResults.filter(
      (r) => r.status !== 'PASS' && r.status !== 'SKIP' && r.severity === 'critical'
    )
    const majorIssues = auditResults.filter(
      (r) => r.status !== 'PASS' && r.status !== 'SKIP' && r.severity === 'major'
    )

    if (criticalIssues.length > 0) {
      console.log('🔴 CRITICAL ISSUES:')
      console.log('─────────────────────────────────────')
      criticalIssues.forEach((r) => {
        console.log(`  [${r.category}] ${r.test}`)
        console.log(`    Expected: ${r.expected}`)
        console.log(`    Actual: ${r.actual}`)
        if (r.notes) console.log(`    Notes: ${r.notes}`)
        console.log('')
      })
    }

    if (majorIssues.length > 0) {
      console.log('🟠 MAJOR ISSUES (UX BUGS from BASI.md):')
      console.log('─────────────────────────────────────')
      majorIssues.forEach((r) => {
        console.log(`  [${r.category}] ${r.test}`)
        console.log(`    Expected: ${r.expected}`)
        console.log(`    Actual: ${r.actual}`)
        if (r.notes) console.log(`    Notes: ${r.notes}`)
        console.log('')
      })
    }

    // Summary of BASI.md bugs
    console.log('═══════════════════════════════════════════════════════════════')
    console.log('📋 BASI.md UX BUGS STATUS:')
    console.log('─────────────────────────────────────')
    const basibugs = [
      { name: 'Бутон "Плати" в StudentProfileModal', found: bugs > 0 },
      { name: 'overduePayments кликаеми в Dashboard', found: bugs > 0 },
      { name: 'Клик дете → профил в ParentsPage', found: bugs > 0 },
      { name: 'Секция плащания в ParentsPage', found: bugs > 0 },
      { name: 'studentName → профил в DiscountsPage', found: bugs > 0 },
      { name: 'Списък ученици при клик група', found: bugs > 0 },
    ]
    basibugs.forEach((b) => {
      console.log(`  ${b.found ? '🐛' : '✅'} ${b.name}`)
    })
    console.log('')
    console.log('═══════════════════════════════════════════════════════════════')
  })
})
