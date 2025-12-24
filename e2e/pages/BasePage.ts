import { Page, Locator, expect } from '@playwright/test'

/**
 * BasePage - Базов клас за всички страници
 * Съдържа общи елементи: sidebar, header, footer
 */
export class BasePage {
  readonly page: Page

  // Sidebar Navigation
  readonly sidebar = {
    dashboard: () => this.page.locator('a[href="/dashboard"]'),
    students: () => this.page.locator('a[href="/students"]'),
    payments: () => this.page.locator('a[href="/payments"]'),
    groups: () => this.page.locator('a[href="/groups"]'),
    parents: () => this.page.locator('a[href="/parents"]'),
    homework: () => this.page.locator('a[href="/homework"]'),
    attendance: () => this.page.locator('a[href="/attendance"]'),
    events: () => this.page.locator('a[href="/events"]'),
    expenses: () => this.page.locator('a[href="/expenses"]'),
    inventory: () => this.page.locator('a[href="/inventory"]'),
    discounts: () => this.page.locator('a[href="/discounts"]'),
    admin: () => this.page.locator('a[href="/admin"]'),
    settings: () => this.page.locator('a[href="/settings"]'),
    logout: () => this.page.locator('button:has-text("Изход"), a:has-text("Изход")'),
  }

  // Header elements
  readonly header = {
    viewAsAdmin: () => this.page.locator('button:has-text("Администратор")'),
    viewAsTeacher: () => this.page.locator('button:has-text("Учител")'),
    viewAsParent: () => this.page.locator('button:has-text("Родител")'),
    userInfo: () => this.page.locator('[data-testid="user-info"]'),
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

  // Navigation methods
  async navigateTo(path: string) {
    await this.page.goto(path)
    await this.page.waitForLoadState('domcontentloaded')
    await this.page.waitForTimeout(1500) // Firebase data load
  }

  async clickSidebarLink(name: keyof typeof this.sidebar) {
    await this.sidebar[name]().click()
    await this.page.waitForLoadState('domcontentloaded')
    await this.page.waitForTimeout(1500)
  }

  // Modal methods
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
    const confirmBtn = this.page.locator('button:has-text("Да"), button:has-text("Потвърди"), button:has-text("OK")')
    if (await confirmBtn.isVisible()) {
      await confirmBtn.click()
      await this.page.waitForTimeout(500)
    }
  }

  async cancelAction() {
    const cancelBtn = this.page.locator('button:has-text("Не"), button:has-text("Отказ"), button:has-text("Cancel")')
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

  // Screenshots
  async screenshot(name: string) {
    await this.page.screenshot({
      path: `e2e/screenshots/${name}.png`,
      fullPage: true
    })
  }

  // Wait helpers
  async waitForTableLoad() {
    await this.page.waitForSelector('table tbody tr', { timeout: 10000 }).catch(() => null)
    await this.page.waitForTimeout(500)
  }

  async waitForCardsLoad() {
    await this.page.waitForSelector('.card', { timeout: 10000 }).catch(() => null)
    await this.page.waitForTimeout(500)
  }
}
