import { Page, expect } from '@playwright/test'

/**
 * BasePage - Базов клас за всички E2E page objects
 * Съдържа общи елементи: sidebar, header, modals, toasts
 */
export class BasePage {
  readonly page: Page

  // Sidebar Navigation — реални routes от Layout.tsx
  readonly sidebar = {
    dashboard: () => this.page.locator('a[href="/dashboard"]'),
    students: () => this.page.locator('a[href="/students"]'),
    groups: () => this.page.locator('a[href="/groups"]'),
    homework: () => this.page.locator('a[href="/homework"]'),
    parents: () => this.page.locator('a[href="/parents"]'),
    payments: () => this.page.locator('a[href="/payments"]'),
    expenses: () => this.page.locator('a[href="/expenses"]'),
    inventory: () => this.page.locator('a[href="/inventory"]'),
    attendance: () => this.page.locator('a[href="/attendance"]'),
    events: () => this.page.locator('a[href="/events"]'),
    gameCenter: () => this.page.locator('a[href="/game-center"]'),
    discounts: () => this.page.locator('a[href="/discounts"]'),
    reports: () => this.page.locator('a[href="/reports"]'),
    errors: () => this.page.locator('a[href="/errors"]'),
    // Admin-only links
    adminSettings: () => this.page.locator('a[href="/administrative-settings"]'),
    archive: () => this.page.locator('a[href="/archive"]'),
    // Logout
    logout: () => this.page.locator('button:has-text("Изход")'),
  }

  // Common elements
  readonly toast = {
    success: () => this.page.locator('.toast-success, [role="status"]:has-text("успешно")'),
    error: () => this.page.locator('.toast-error, [role="alert"]'),
  }

  readonly modal = () => this.page.locator('[role="dialog"]')
  readonly modalCloseBtn = () => this.page.locator('[role="dialog"] button:has(svg.lucide-x)')
  readonly confirmDialog = () => this.page.locator('[role="alertdialog"]')

  constructor(page: Page) {
    this.page = page
  }

  // Navigation
  async navigateTo(path: string) {
    await this.page.goto(path)
    await this.page.waitForLoadState('domcontentloaded')
    await this.page.waitForTimeout(1500)
  }

  async clickSidebarLink(name: keyof typeof this.sidebar) {
    await this.sidebar[name]().click()
    await this.page.waitForLoadState('domcontentloaded')
    await this.page.waitForTimeout(1500)
  }

  // Modal helpers
  async isModalOpen(): Promise<boolean> {
    return this.modal().isVisible()
  }

  async closeModal() {
    await this.modalCloseBtn().click()
    await this.page.waitForTimeout(300)
  }

  async pressEscape() {
    await this.page.keyboard.press('Escape')
    await this.page.waitForTimeout(300)
  }

  // Confirm dialog
  async confirmAction() {
    const confirmBtn = this.page.locator(
      'button:has-text("Да"), button:has-text("Потвърди"), button:has-text("OK")'
    )
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click()
      await this.page.waitForTimeout(500)
    }
  }

  async cancelAction() {
    const cancelBtn = this.page.locator(
      'button:has-text("Не"), button:has-text("Отказ"), button:has-text("Cancel")'
    )
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click()
    }
  }

  // Assertions
  async expectToastSuccess() {
    await expect(this.toast.success()).toBeVisible({ timeout: 5000 })
  }

  async expectToastError() {
    await expect(this.toast.error()).toBeVisible({ timeout: 5000 })
  }

  async expectModalOpen() {
    await expect(this.modal()).toBeVisible({ timeout: 5000 })
  }

  async expectModalClosed() {
    await expect(this.modal()).not.toBeVisible({ timeout: 3000 })
  }

  // Role-specific assertions
  async expectAdminOnlyLinksVisible() {
    await expect(this.sidebar.adminSettings()).toBeVisible({ timeout: 30000 })
    await expect(this.sidebar.archive()).toBeVisible({ timeout: 30000 })
  }

  async expectAdminOnlyLinksHidden() {
    // Wait for sidebar to stabilize (userData loads from Firestore)
    await this.page.waitForTimeout(5000)
    await expect(this.sidebar.adminSettings()).not.toBeVisible({ timeout: 5000 })
    await expect(this.sidebar.archive()).not.toBeVisible({ timeout: 5000 })
  }

  // Wait helpers
  async waitForTableLoad() {
    await this.page.waitForSelector('table tbody tr', { timeout: 15000 }).catch(() => null)
    await this.page.waitForTimeout(500)
  }

  async waitForCardsLoad() {
    await this.page.waitForSelector('.card', { timeout: 10000 }).catch(() => null)
    await this.page.waitForTimeout(500)
  }

  // Screenshots
  async screenshot(name: string) {
    await this.page.screenshot({
      path: `e2e/screenshots/${name}.png`,
      fullPage: true,
    })
  }
}
