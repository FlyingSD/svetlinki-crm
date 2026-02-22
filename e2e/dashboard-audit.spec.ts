import { test, expect } from '@playwright/test'

test.describe('Dashboard Audit', () => {
  test.beforeEach(async ({ page }) => {
    // Login via /sys admin entry
    await page.goto('https://your-firebase-project.web.app/sys')
    await page.waitForLoadState('domcontentloaded')

    // Wait for login form to appear
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })

    // Fill login form using data-testid selectors
    await page.fill('[data-testid="login-email-input"]', process.env.E2E_ADMIN_EMAIL || '')
    await page.fill('[data-testid="login-password-input"]', process.env.E2E_ADMIN_PASSWORD || '')
    await page.click('[data-testid="login-submit-button"]')

    // Wait for redirect to dashboard
    await page.waitForURL('**/dashboard', { timeout: 20000 })
    await page.waitForLoadState('domcontentloaded')
    // Extra wait for Firebase data to load
    await page.waitForTimeout(2000)
  })

  test('Audit Dashboard Features', async ({ page }) => {
    // Take screenshot of dashboard
    await page.screenshot({ path: 'e2e/screenshots/dashboard.png', fullPage: true })

    // Log visible elements
    const stats = await page.locator('.card').count()
    console.log(`Found ${stats} cards on dashboard`)

    // Check Quick Actions
    const quickActions = await page.locator('button:has-text("Добави")').count()
    console.log(`Found ${quickActions} quick action buttons`)

    // Check overdue payments section
    const overdueSection = await page.locator('text=Просрочени плащания').isVisible()
    console.log(`Overdue payments section visible: ${overdueSection}`)

    // Check activity feed
    const activityFeed = await page.locator('text=Последна активност').isVisible()
    console.log(`Activity feed visible: ${activityFeed}`)

    // Navigate to Students
    await page.click('a[href="/students"]')
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: 'e2e/screenshots/students.png', fullPage: true })

    const studentCount = await page.locator('table tbody tr').count()
    console.log(`Found ${studentCount} students`)

    // Navigate to Payments
    await page.click('a[href="/payments"]')
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: 'e2e/screenshots/payments.png', fullPage: true })

    const paymentCount = await page.locator('table tbody tr').count()
    console.log(`Found ${paymentCount} payments`)

    // Navigate to Admin Panel
    await page.click('a[href="/admin"]')
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: 'e2e/screenshots/admin.png', fullPage: true })

    console.log('Admin panel loaded successfully')
  })
})
