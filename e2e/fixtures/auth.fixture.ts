import { test as base, Page } from '@playwright/test'

/**
 * Auth Fixture - Firebase authentication за E2E тестове
 *
 * Използва /sys endpoint за admin login
 * Запазва session state за по-бързи тестове
 */

const BASE_URL = 'https://your-firebase-project.web.app'

export const ACCOUNTS = {
  admin: {
    email: 'admin@example.com',
    password: 'REDACTED_PASSWORD',
    loginUrl: '/sys',
  },
  // Add more accounts as needed
  // teacher: {
  //   email: 'teacher@example.com',
  //   password: 'xxx',
  //   loginUrl: '/teacher-login',
  // },
  // parent: {
  //   email: 'parent@example.com',
  //   password: 'xxx',
  //   loginUrl: '/login',
  // },
}

export type Role = keyof typeof ACCOUNTS

/**
 * Login helper function
 */
async function loginAs(page: Page, role: Role) {
  const account = ACCOUNTS[role]

  await page.goto(`${BASE_URL}${account.loginUrl}`)
  await page.waitForLoadState('domcontentloaded')

  if (account.loginUrl === '/sys') {
    // Admin Access page has different selectors
    await page.waitForSelector('input[placeholder="Email"]', { timeout: 15000 })
    await page.fill('input[placeholder="Email"]', account.email)
    await page.fill('input[placeholder="Password"]', account.password)
    await page.click('button:has-text("Login")')
  } else {
    // Standard login uses data-testid
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.fill('[data-testid="login-email-input"]', account.email)
    await page.fill('[data-testid="login-password-input"]', account.password)
    await page.click('[data-testid="login-submit-button"]')
  }

  // Wait for dashboard
  await page.waitForURL('**/dashboard', { timeout: 20000 })
  await page.waitForLoadState('domcontentloaded')
  await page.waitForTimeout(3000) // Firebase data load
}

/**
 * Extended test with auth fixture
 */
export const test = base.extend<{
  authenticatedPage: Page
  adminPage: Page
}>({
  authenticatedPage: async ({ page }, use) => {
    await loginAs(page, 'admin')
    await use(page)
  },

  adminPage: async ({ page }, use) => {
    await loginAs(page, 'admin')
    await use(page)
  },
})

export { expect } from '@playwright/test'

/**
 * Helper to create page objects with authenticated page
 */
export function createPageObjects(page: Page) {
  // Import dynamically to avoid circular deps
  const { StudentsPage } = require('../pages/StudentsPage')
  const { StudentModal } = require('../components/StudentModal')
  const { StudentProfileModal } = require('../components/StudentProfileModal')

  return {
    students: new StudentsPage(page),
    studentModal: new StudentModal(page),
    studentProfile: new StudentProfileModal(page),
  }
}
