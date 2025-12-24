import { test, expect } from '@playwright/test'

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('should display login page', async ({ page }) => {
    await expect(page).toHaveTitle(/Светлинки CRM/)

    // Should show login form
    await expect(page.getByTestId('login-email-input')).toBeVisible()
    await expect(page.getByTestId('login-password-input')).toBeVisible()
    await expect(page.getByTestId('login-submit-button')).toBeVisible()
  })

  test('should show error for invalid credentials', async ({ page }) => {
    await page.getByTestId('login-email-input').fill('invalid@test.com')
    await page.getByTestId('login-password-input').fill('wrongpassword')

    await page.getByTestId('login-submit-button').click()

    // Should show error message
    await expect(page.getByText(/Грешен email или парола/i)).toBeVisible()
  })

  test('should login successfully with valid credentials', async ({ page }) => {
    // Fill login form
    await page.getByTestId('login-email-input').fill('admin@test.com')
    await page.getByTestId('login-password-input').fill('testpassword123')

    await page.getByTestId('login-submit-button').click()

    // Should redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/i)

    // Should show user menu
    await expect(page.getByText(/Dashboard/i)).toBeVisible()
  })

  test('should logout successfully', async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.getByTestId('login-email-input').fill('admin@test.com')
    await page.getByTestId('login-password-input').fill('testpassword123')
    await page.getByTestId('login-submit-button').click()

    await page.waitForURL(/\/dashboard/)

    // Logout
    await page.getByRole('button', { name: /Изход/i }).click()

    // Should redirect to login
    await expect(page).toHaveURL(/\/login/)
  })

  test('should redirect to login when accessing protected route without auth', async ({ page }) => {
    await page.goto('/students')

    // Should redirect to login
    await expect(page).toHaveURL(/\/login/)
  })

  test('should remember me functionality', async ({ page }) => {
    await page.getByTestId('login-email-input').fill('admin@test.com')
    await page.getByTestId('login-password-input').fill('testpassword123')

    // Check "Remember me"
    await page.getByLabel(/Запомни ме/i).check()

    await page.getByTestId('login-submit-button').click()

    await page.waitForURL(/\/dashboard/)

    // Refresh page
    await page.reload()

    // Should still be logged in
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('should show validation errors for empty fields', async ({ page }) => {
    await page.getByTestId('login-submit-button').click()

    // Should show validation messages
    await expect(page.getByText(/Email е задължителен/i)).toBeVisible()
    await expect(page.getByText(/Парола е задължителна/i)).toBeVisible()
  })

  test('should show validation error for invalid email format', async ({ page }) => {
    await page.getByTestId('login-email-input').fill('not-an-email')
    await page.getByTestId('login-password-input').fill('password123')

    await page.getByTestId('login-submit-button').click()

    await expect(page.getByText(/Невалиден email/i)).toBeVisible()
  })

  test('should navigate to forgot password page', async ({ page }) => {
    await page.getByRole('link', { name: /Забравена парола/i }).click()

    await expect(page).toHaveURL(/\/forgot-password/)
    await expect(page.getByText(/Възстанови парола/i)).toBeVisible()
  })

  test('should navigate to register page for parents', async ({ page }) => {
    await page.getByRole('link', { name: /Регистрация за родители/i }).click()

    await expect(page).toHaveURL(/\/parent-register/)
    await expect(page.getByText(/Регистрация/i)).toBeVisible()
  })
})

test.describe('Admin Login', () => {
  test('should access admin panel with admin credentials', async ({ page }) => {
    await page.goto('/admin-login')

    await page.getByTestId('login-email-input').fill('admin@test.com')
    await page.getByTestId('login-password-input').fill('adminpassword')

    await page.getByTestId('login-submit-button').click()

    await expect(page).toHaveURL(/\/admin/)
    await expect(page.getByText(/Admin Panel/i)).toBeVisible()
  })

  test('should deny access to non-admin users', async ({ page }) => {
    await page.goto('/admin-login')

    await page.getByTestId('login-email-input').fill('teacher@test.com')
    await page.getByTestId('login-password-input').fill('teacherpassword')

    await page.getByTestId('login-submit-button').click()

    await expect(page.getByText(/Нямате права/i)).toBeVisible()
  })
})

test.describe('Teacher Login', () => {
  test('should access teacher pages with teacher credentials', async ({ page }) => {
    await page.goto('/teacher-login')

    await page.getByTestId('login-email-input').fill('teacher@test.com')
    await page.getByTestId('login-password-input').fill('teacherpassword')

    await page.getByTestId('login-submit-button').click()

    await expect(page).toHaveURL(/\/dashboard/)

    // Teachers should NOT see admin menu
    await expect(page.getByRole('link', { name: /Admin Panel/i })).not.toBeVisible()
  })
})

test.describe('Parent Login', () => {
  test('should access parent portal with parent credentials', async ({ page }) => {
    await page.goto('/parent-login')

    await page.getByTestId('login-email-input').fill('parent@test.com')
    await page.getByTestId('login-password-input').fill('parentpassword')

    await page.getByTestId('login-submit-button').click()

    await expect(page).toHaveURL(/\/parent-dashboard/)
    await expect(page.getByText(/Моите деца/i)).toBeVisible()
  })

  test('parent should only see their own children', async ({ page }) => {
    await page.goto('/parent-login')

    await page.getByTestId('login-email-input').fill('parent@test.com')
    await page.getByTestId('login-password-input').fill('parentpassword')

    await page.getByTestId('login-submit-button').click()

    await page.waitForURL(/\/parent-dashboard/)

    // Navigate to children page
    await page.getByRole('link', { name: /Моите деца/i }).click()

    // Should only see linked children
    const children = page.locator('[data-testid="child-card"]')
    await expect(children).toHaveCount(1) // Assuming parent has 1 child
  })
})
