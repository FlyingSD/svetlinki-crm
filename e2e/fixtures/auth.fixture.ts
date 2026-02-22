import { test as base, Page } from '@playwright/test'

/**
 * Auth Fixture - Firebase authentication за E2E тестове
 *
 * Admin: /sys
 * Teacher: /login/teacher
 * Credentials от environment variables с fallback
 */

export const ACCOUNTS = {
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || '',
    password: process.env.E2E_ADMIN_PASSWORD || '',
    loginUrl: '/sys',
  },
  teacher: {
    email: process.env.E2E_TEACHER_EMAIL || '',
    password: process.env.E2E_TEACHER_PASSWORD || '',
    loginUrl: '/login/teacher',
  },
}

export type Role = keyof typeof ACCOUNTS

/**
 * Slow-type helper for React controlled inputs
 */
async function slowType(page: Page, selector: string, text: string) {
  const locator = page.locator(selector)
  await locator.click()
  await locator.clear()
  await page.waitForTimeout(100)
  await locator.pressSequentially(text, { delay: 30 })
  await page.waitForTimeout(200)
}

/**
 * Login helper — uses data-testid selectors shared by both login pages
 */
export async function loginAs(page: Page, role: Role) {
  const account = ACCOUNTS[role]

  await page.goto(account.loginUrl)
  await page.waitForLoadState('domcontentloaded')
  await page.waitForTimeout(1000)

  // Wait for form to be ready
  await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })

  // Slow type for React controlled inputs
  await slowType(page, '[data-testid="login-email-input"]', account.email)
  await slowType(page, '[data-testid="login-password-input"]', account.password)

  await page.waitForTimeout(300)
  await page.click('[data-testid="login-submit-button"]')

  // Wait for redirect to dashboard
  await page.waitForURL('**/dashboard', { timeout: 30000 })
  await page.waitForLoadState('networkidle')

  // Wait for Firestore userData to load (sidebar switches from parent to actual role)
  // Admin/Teacher sidebar shows "Ученици" link; Parent sidebar does not
  if (role === 'admin' || role === 'teacher') {
    try {
      await page.waitForSelector('a[href="/students"]', { timeout: 30000 })
    } catch {
      // Sidebar may not load in time — continue anyway, individual tests will assert
    }
  }
  await page.waitForTimeout(1000)
}

/**
 * Extended test with auth fixtures
 */
export const test = base.extend<{
  authenticatedPage: Page
  adminPage: Page
  teacherPage: Page
}>({
  authenticatedPage: async ({ page }, use) => {
    await loginAs(page, 'admin')
    await use(page)
  },

  adminPage: async ({ page }, use) => {
    await loginAs(page, 'admin')
    await use(page)
  },

  teacherPage: async ({ page }, use) => {
    await loginAs(page, 'teacher')
    await use(page)
  },
})

export { expect } from '@playwright/test'
