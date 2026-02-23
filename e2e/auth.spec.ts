import { test as base, expect } from '@playwright/test'
import { test, ACCOUNTS } from './fixtures/auth.fixture'

/**
 * Slow-type helper for React controlled inputs
 */
async function slowType(page: import('@playwright/test').Page, selector: string, text: string) {
  const locator = page.locator(selector)
  await locator.click()
  await locator.clear()
  await page.waitForTimeout(100)
  await locator.pressSequentially(text, { delay: 30 })
  await page.waitForTimeout(200)
}

// ---------------------------------------------------------------------------
// Admin Login (/sys)
// ---------------------------------------------------------------------------

test.describe('Admin Login (/sys)', () => {
  test.describe.configure({ mode: 'serial' })

  test('показва заглавие "Администрация"', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/sys')
    await page.waitForLoadState('domcontentloaded')
    await expect(page.getByText('Администрация')).toBeVisible()
    await expect(page.getByText('Само за оторизиран персонал')).toBeVisible()
  })

  test('празни полета → показва "Моля, попълнете всички полета"', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/sys')
    await page.waitForSelector('[data-testid="login-submit-button"]', { timeout: 15000 })
    await page.waitForTimeout(500)

    await page.click('[data-testid="login-submit-button"]')

    await expect(page.getByText('Моля, попълнете всички полета')).toBeVisible({ timeout: 10000 })
  })

  test('грешни данни → показва съобщение за грешка', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/sys')
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.waitForTimeout(500)

    await slowType(page, '[data-testid="login-email-input"]', 'wrong@example.com')
    await slowType(page, '[data-testid="login-password-input"]', 'WrongPassword123!')
    await page.waitForTimeout(300)
    await page.click('[data-testid="login-submit-button"]')

    // Firebase error toast (react-hot-toast, position: bottom-center)
    const errorMessage = page.getByText(
      /Потребителят не е намерен|Грешна парола|Невалиден имейл адрес|Грешка при влизане/
    )
    await expect(errorMessage).toBeVisible({ timeout: 20000 })
  })

  test('успешен вход → пренасочва към /dashboard', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/sys')
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.waitForTimeout(500)

    await slowType(page, '[data-testid="login-email-input"]', ACCOUNTS.admin.email)
    await slowType(page, '[data-testid="login-password-input"]', ACCOUNTS.admin.password)

    await expect(page.getByTestId('login-submit-button')).toHaveText('Вход')
    await page.waitForTimeout(300)
    await page.click('[data-testid="login-submit-button"]')

    await page.waitForURL('**/dashboard', { timeout: 30000 })
    await expect(page).toHaveURL(/\/dashboard/)
  })
})

// ---------------------------------------------------------------------------
// Teacher Login (/login/teacher)
// ---------------------------------------------------------------------------

test.describe('Teacher Login (/login/teacher)', () => {
  test.describe.configure({ mode: 'serial' })

  test('показва заглавие "Вход за Учител"', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/login/teacher')
    await page.waitForLoadState('domcontentloaded')
    await expect(page.getByText('Вход за Учител')).toBeVisible()
  })

  test('грешни данни → показва съобщение за грешка', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/login/teacher')
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.waitForTimeout(500)

    await slowType(page, '[data-testid="login-email-input"]', 'nope@example.com')
    await slowType(page, '[data-testid="login-password-input"]', 'WrongPass999!')
    await page.waitForTimeout(300)
    await page.click('[data-testid="login-submit-button"]')

    const errorMessage = page.getByText(
      /Потребителят не е намерен|Грешна парола|Невалиден имейл адрес|Грешка при влизане/
    )
    await expect(errorMessage).toBeVisible({ timeout: 20000 })
  })

  test('успешен вход → пренасочва към /dashboard', async ({ page }) => {
    test.setTimeout(60000)
    await page.goto('/login/teacher')
    await page.waitForSelector('[data-testid="login-email-input"]', { timeout: 15000 })
    await page.waitForTimeout(500)

    await slowType(page, '[data-testid="login-email-input"]', ACCOUNTS.teacher.email)
    await slowType(page, '[data-testid="login-password-input"]', ACCOUNTS.teacher.password)
    await page.waitForTimeout(300)
    await page.click('[data-testid="login-submit-button"]')

    await page.waitForURL('**/dashboard', { timeout: 30000 })
    await expect(page).toHaveURL(/\/dashboard/)
  })
})

// ---------------------------------------------------------------------------
// Protected Routes (неаутентикиран достъп)
// ---------------------------------------------------------------------------

base.describe('Protected Routes', () => {
  base.test('неаутентикиран достъп до /students → пренасочва', async ({ page }) => {
    await page.goto('/students')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(2000)
    await expect(page).not.toHaveURL(/\/students/)
  })

  base.test('неаутентикиран достъп до /dashboard → пренасочва', async ({ page }) => {
    await page.goto('/dashboard')
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(2000)
    await expect(page).not.toHaveURL(/\/dashboard/)
  })
})

// ---------------------------------------------------------------------------
// Logout Flow
// ---------------------------------------------------------------------------

test.describe('Logout Flow', () => {
  test('вход като admin → клик "Изход" → пренасочва от /dashboard', async ({ adminPage }) => {
    test.setTimeout(90000)
    await expect(adminPage).toHaveURL(/\/dashboard/)

    await adminPage.click('button:has-text("Изход")')

    await adminPage.waitForTimeout(3000)
    await expect(adminPage).not.toHaveURL(/\/dashboard/)
  })
})
