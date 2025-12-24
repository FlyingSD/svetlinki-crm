/**
 * Smoke Tests
 * Basic tests to verify the app loads and navigates correctly
 */

import { test, expect } from '@playwright/test'

// Helper to wait for auth loading to complete
async function waitForAuthLoading(page: import('@playwright/test').Page) {
  // Wait for the loading spinner to disappear (auth state resolved)
  await expect(page.getByText('Зареждане...')).toBeHidden({ timeout: 15000 })
}

test.describe('Smoke Tests', () => {
  test('landing page should load with login options', async ({ page }) => {
    await page.goto('/')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Should show the landing page title
    await expect(page.getByText('Добре дошли в Светлинки CRM')).toBeVisible()

    // Should show both login options
    await expect(page.getByTestId('parent-login-button')).toBeVisible()
    await expect(page.getByTestId('teacher-login-button')).toBeVisible()
  })

  test('teacher login page should load with form', async ({ page }) => {
    await page.goto('/login/teacher')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Should show the teacher login header
    await expect(page.getByText('Вход за Учител')).toBeVisible()

    // Should show login form elements
    await expect(page.getByTestId('login-email-input')).toBeVisible()
    await expect(page.getByTestId('login-password-input')).toBeVisible()
    await expect(page.getByTestId('login-submit-button')).toBeVisible()
  })

  test('admin login page should load at /sys', async ({ page }) => {
    await page.goto('/sys')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Should show the admin login header
    await expect(page.getByText('Admin Access')).toBeVisible()

    // Should show login form elements
    await expect(page.getByTestId('login-email-input')).toBeVisible()
    await expect(page.getByTestId('login-password-input')).toBeVisible()
    await expect(page.getByTestId('login-submit-button')).toBeVisible()
  })

  test('should navigate from landing to teacher login', async ({ page }) => {
    await page.goto('/')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Click teacher login button
    await page.getByTestId('teacher-login-button').click()

    // Should navigate to teacher login
    await expect(page).toHaveURL(/\/login\/teacher/)
    await expect(page.getByTestId('login-email-input')).toBeVisible()
  })

  test('should navigate from landing to parent login', async ({ page }) => {
    await page.goto('/')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Click parent login button
    await page.getByTestId('parent-login-button').click()

    // Should navigate to parent login
    await expect(page).toHaveURL(/\/login\/parent/)
  })

  test('protected routes should redirect to landing when not logged in', async ({ page }) => {
    await page.goto('/dashboard')

    // Wait for auth loading to complete
    await waitForAuthLoading(page)

    // Should redirect to landing page
    await expect(page).toHaveURL('/')
    await expect(page.getByText('Добре дошли в Светлинки CRM')).toBeVisible()
  })
})
