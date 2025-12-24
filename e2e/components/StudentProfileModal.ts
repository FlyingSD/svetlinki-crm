import { Page, Locator, expect } from '@playwright/test'

/**
 * StudentProfileModal - Read-only модал за преглед на ученик
 *
 * СЕКЦИИ:
 * - Header (name, studentCode)
 * - Student Info (group, studyType, fee, dueDate, status, notes)
 * - Payment Summary (total paid, payment count)
 * - Materials Purchased
 * - Payment History (grouped by month)
 *
 * БУТОНИ:
 * - Print
 * - Edit (admin only) - opens StudentModal
 * - Delete (admin only) - soft delete
 * - Close (X)
 * - PAY (MISSING - BASI.md BUG!)
 *
 * KNOWN BUG: Липсва бутон "Плати" - трябва да отваря PaymentModal с pre-selected student
 */
export class StudentProfileModal {
  readonly page: Page
  readonly modal: Locator

  // ═══════════════════════════════════════════════════════════
  // HEADER
  // ═══════════════════════════════════════════════════════════
  readonly header = {
    name: () => this.modal.locator('h2, .student-name'),
    studentCode: () => this.modal.locator('text=Код:, [data-testid="student-code"]'),
  }

  // ═══════════════════════════════════════════════════════════
  // ACTION BUTTONS
  // ═══════════════════════════════════════════════════════════
  readonly buttons = {
    print: () => this.modal.locator('button:has(svg.lucide-printer), button[title*="Принт"]'),
    edit: () => this.modal.locator('button:has(svg.lucide-edit), button:has(svg.lucide-pencil), button[title*="Редакт"]'),
    delete: () => this.modal.locator('button:has(svg.lucide-trash), button[title*="Изтрий"]'),
    close: () => this.modal.locator('button:has(svg.lucide-x)'),

    // THIS IS THE BUG - This button should exist but doesn't
    pay: () => this.modal.locator('button:has-text("Плати"), button:has-text("Добави плащане"), button:has(svg.lucide-credit-card)'),
  }

  // ═══════════════════════════════════════════════════════════
  // STUDENT INFO SECTION
  // ═══════════════════════════════════════════════════════════
  readonly info = {
    section: () => this.modal.locator('.bg-blue-50, [data-testid="student-info"]'),
    group: () => this.modal.locator('text=Група').locator('..').locator('p'),
    studyType: () => this.modal.locator('text=Тип обучение').locator('..').locator('p'),
    fee: () => this.modal.locator('text=Месечна такса').locator('..').locator('p'),
    dueDate: () => this.modal.locator('text=Следващо плащане').locator('..').locator('p'),
    status: () => this.modal.locator('text=Статус').locator('..').locator('.badge, span'),
    notes: () => this.modal.locator('text=Бележки').locator('..').locator('p'),
  }

  // ═══════════════════════════════════════════════════════════
  // PAYMENT SUMMARY
  // ═══════════════════════════════════════════════════════════
  readonly paymentSummary = {
    section: () => this.modal.locator('.bg-green-50, [data-testid="payment-summary"]'),
    totalPaid: () => this.modal.locator('text=Общо платени, text=Общо плат').locator('..').locator('.text-2xl, .font-bold'),
    paymentCount: () => this.modal.locator('text=плащания'),
  }

  // ═══════════════════════════════════════════════════════════
  // MATERIALS SECTION
  // ═══════════════════════════════════════════════════════════
  readonly materials = {
    section: () => this.modal.locator('text=Закупени материали').locator('..').locator('..'),
    items: () => this.modal.locator('[data-testid="material-item"], .material-item'),
    getItem: (index: number) => this.materials.items().nth(index),
  }

  // ═══════════════════════════════════════════════════════════
  // PAYMENT HISTORY
  // ═══════════════════════════════════════════════════════════
  readonly paymentHistory = {
    section: () => this.modal.locator('text=История на плащания').locator('..').locator('..'),
    monthGroups: () => this.modal.locator('.payment-month-group, [data-testid="payment-month"]'),
    payments: () => this.modal.locator('.payment-item, [data-testid="payment-item"]'),
    getPayment: (index: number) => this.paymentHistory.payments().nth(index),
    noPaymentsMessage: () => this.modal.locator('text=Няма записани плащания'),
  }

  constructor(page: Page) {
    this.page = page
    this.modal = page.locator('[role="dialog"]')
  }

  // ═══════════════════════════════════════════════════════════
  // VISIBILITY
  // ═══════════════════════════════════════════════════════════

  async isOpen(): Promise<boolean> {
    return this.modal.isVisible()
  }

  async waitForOpen() {
    await expect(this.modal).toBeVisible({ timeout: 5000 })
  }

  async waitForClose() {
    await expect(this.modal).not.toBeVisible({ timeout: 5000 })
  }

  // ═══════════════════════════════════════════════════════════
  // ACTIONS
  // ═══════════════════════════════════════════════════════════

  async clickPrint() {
    await this.buttons.print().click()
  }

  async clickEdit() {
    await this.buttons.edit().click()
    // This should open StudentModal
    await this.page.waitForTimeout(500)
  }

  async clickDelete() {
    await this.buttons.delete().click()
    // Wait for confirmation dialog
    await this.page.waitForTimeout(300)
  }

  async clickClose() {
    await this.buttons.close().click()
    await this.waitForClose()
  }

  /**
   * БЪДЕЩ МЕТОД - когато бутона бъде добавен
   * Трябва да отваря PaymentModal с pre-selected student
   */
  async clickPay() {
    await this.buttons.pay().click()
    // Should open PaymentModal
    await this.page.waitForTimeout(500)
  }

  // ═══════════════════════════════════════════════════════════
  // DATA EXTRACTION
  // ═══════════════════════════════════════════════════════════

  async getStudentName(): Promise<string> {
    return (await this.header.name().textContent()) || ''
  }

  async getStudentCode(): Promise<string> {
    const text = await this.header.studentCode().textContent()
    return text?.replace('Код:', '').trim() || ''
  }

  async getGroup(): Promise<string> {
    return (await this.info.group().textContent()) || ''
  }

  async getFee(): Promise<string> {
    return (await this.info.fee().textContent()) || ''
  }

  async getDueDate(): Promise<string> {
    return (await this.info.dueDate().textContent()) || ''
  }

  async getTotalPaid(): Promise<string> {
    return (await this.paymentSummary.totalPaid().textContent()) || ''
  }

  async getPaymentCount(): Promise<number> {
    const text = await this.paymentSummary.paymentCount().textContent()
    return parseInt(text?.match(/\d+/)?.[0] || '0')
  }

  // ═══════════════════════════════════════════════════════════
  // ASSERTIONS
  // ═══════════════════════════════════════════════════════════

  async expectStudentName(name: string) {
    await expect(this.header.name()).toContainText(name)
  }

  async expectStudentCodeVisible() {
    await expect(this.header.studentCode()).toBeVisible()
  }

  async expectInfoSectionVisible() {
    await expect(this.info.section()).toBeVisible()
  }

  async expectPaymentSummaryVisible() {
    await expect(this.paymentSummary.section()).toBeVisible()
  }

  async expectPaymentHistoryVisible() {
    await expect(this.paymentHistory.section()).toBeVisible()
  }

  async expectMaterialsSectionVisible() {
    await expect(this.materials.section()).toBeVisible()
  }

  /**
   * CRITICAL TEST - Tests for the missing PAY button
   * This will FAIL until the bug is fixed
   */
  async expectPayButtonVisible() {
    await expect(this.buttons.pay()).toBeVisible({ timeout: 3000 })
  }

  async expectPayButtonNotVisible() {
    await expect(this.buttons.pay()).not.toBeVisible()
  }

  async expectEditButtonVisible() {
    await expect(this.buttons.edit()).toBeVisible()
  }

  async expectDeleteButtonVisible() {
    await expect(this.buttons.delete()).toBeVisible()
  }

  async expectNoPayments() {
    await expect(this.paymentHistory.noPaymentsMessage()).toBeVisible()
  }

  async expectHasPayments() {
    const count = await this.paymentHistory.payments().count()
    expect(count).toBeGreaterThan(0)
  }
}
