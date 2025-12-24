import { Page, Locator, expect } from '@playwright/test'

/**
 * StudentModal - Модал за добавяне/редактиране на ученик
 *
 * ПОЛЕТА:
 * - name (required)
 * - group (dropdown + custom)
 * - fee (BGN)
 * - feeEUR (auto-calculated)
 * - dueDate
 * - dateOfBirth
 * - studyType (Групово/Индивидуално/Онлайн)
 * - status (Active/Inactive)
 * - parentIds (multi-select)
 * - notes
 * - studentCode (read-only, auto-generated)
 *
 * СЕКЦИИ:
 * - Basic Info
 * - Parent Selection (with Add Parent sub-modal)
 * - Discount Section
 *
 * БУТОНИ:
 * - Submit (Запази/Добави)
 * - Cancel
 * - Add Parent (opens ParentModal)
 * - Add Discount
 */
export class StudentModal {
  readonly page: Page
  readonly modal: Locator

  // ═══════════════════════════════════════════════════════════
  // FORM FIELDS
  // ═══════════════════════════════════════════════════════════
  readonly fields = {
    name: () => this.modal.locator('input[name="name"], input[placeholder*="Име"]'),
    group: () => this.modal.locator('select[name="group"], select:has-text("Група")'),
    groupCustom: () => this.modal.locator('input[name="customGroup"], input[placeholder*="нова група"]'),
    fee: () => this.modal.locator('input[name="fee"], input[placeholder*="Такса"]'),
    feeEUR: () => this.modal.locator('input[name="feeEUR"]'),
    dueDate: () => this.modal.locator('input[name="dueDate"], input[type="date"]').first(),
    dateOfBirth: () => this.modal.locator('input[name="dateOfBirth"], input[type="date"]').nth(1),
    studyType: () => this.modal.locator('select[name="studyType"]'),
    status: () => this.modal.locator('select[name="status"]'),
    notes: () => this.modal.locator('textarea[name="notes"]'),
    studentCode: () => this.modal.locator('input[name="studentCode"], [data-testid="student-code"]'),
  }

  // Study type options
  readonly studyTypes = {
    group: () => this.fields.studyType().selectOption({ label: 'Групово' }),
    individual: () => this.fields.studyType().selectOption({ label: 'Индивидуално' }),
    online: () => this.fields.studyType().selectOption({ label: 'Онлайн' }),
  }

  // Status options
  readonly statuses = {
    active: () => this.fields.status().selectOption({ label: 'Активен' }),
    inactive: () => this.fields.status().selectOption({ label: 'Неактивен' }),
  }

  // ═══════════════════════════════════════════════════════════
  // PARENT SELECTION
  // ═══════════════════════════════════════════════════════════
  readonly parents = {
    container: () => this.modal.locator('[data-testid="parent-selection"], .parent-selection'),
    selectedParents: () => this.modal.locator('.selected-parent, [data-testid="selected-parent"]'),
    addParentBtn: () => this.modal.locator('button:has-text("Добави родител"), button:has-text("+ Родител")'),
    parentCheckbox: (parentName: string) => this.modal.locator(`label:has-text("${parentName}") input[type="checkbox"]`),
    removeParent: (parentName: string) => this.modal.locator(`[data-testid="selected-parent"]:has-text("${parentName}") button`),
  }

  // ═══════════════════════════════════════════════════════════
  // DISCOUNT SECTION
  // ═══════════════════════════════════════════════════════════
  readonly discount = {
    section: () => this.modal.locator('[data-testid="discount-section"], .discount-section'),
    addDiscountBtn: () => this.modal.locator('button:has-text("Добави отстъпка")'),
    type: () => this.modal.locator('select[name="discountType"]'),
    value: () => this.modal.locator('input[name="discountValue"]'),
    reason: () => this.modal.locator('input[name="discountReason"], textarea[name="discountReason"]'),
    startDate: () => this.modal.locator('input[name="discountStartDate"]'),
    endDate: () => this.modal.locator('input[name="discountEndDate"]'),
    activeDiscounts: () => this.modal.locator('.active-discount, [data-testid="active-discount"]'),
    removeDiscount: () => this.modal.locator('.active-discount button:has(svg.lucide-trash)'),
    baseFee: () => this.modal.locator('[data-testid="base-fee"], .base-fee'),
    finalFee: () => this.modal.locator('[data-testid="final-fee"], .final-fee'),
  }

  // ═══════════════════════════════════════════════════════════
  // ACTION BUTTONS
  // ═══════════════════════════════════════════════════════════
  readonly buttons = {
    submit: () => this.modal.locator('button[type="submit"], button:has-text("Запази"), button:has-text("Добави")').last(),
    cancel: () => this.modal.locator('button:has-text("Отказ"), button:has-text("Затвори")'),
    close: () => this.modal.locator('button:has(svg.lucide-x)'),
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
  // FORM ACTIONS
  // ═══════════════════════════════════════════════════════════

  async fillName(name: string) {
    await this.fields.name().fill(name)
  }

  async selectGroup(groupName: string) {
    await this.fields.group().selectOption({ label: groupName })
  }

  async fillCustomGroup(groupName: string) {
    await this.fields.groupCustom().fill(groupName)
  }

  async fillFee(amount: number) {
    await this.fields.fee().fill(amount.toString())
  }

  async fillDueDate(date: string) {
    // Format: YYYY-MM-DD
    await this.fields.dueDate().fill(date)
  }

  async fillDateOfBirth(date: string) {
    await this.fields.dateOfBirth().fill(date)
  }

  async selectStudyType(type: 'group' | 'individual' | 'online') {
    await this.studyTypes[type]()
  }

  async selectStatus(status: 'active' | 'inactive') {
    await this.statuses[status]()
  }

  async fillNotes(notes: string) {
    await this.fields.notes().fill(notes)
  }

  // Parent actions
  async clickAddParent() {
    await this.parents.addParentBtn().click()
    // This opens ParentModal
    await this.page.waitForTimeout(500)
  }

  async selectParent(parentName: string) {
    await this.parents.parentCheckbox(parentName).check()
  }

  async removeParentFromSelection(parentName: string) {
    await this.parents.removeParent(parentName).click()
  }

  // Discount actions
  async clickAddDiscount() {
    await this.discount.addDiscountBtn().click()
  }

  async fillDiscount(type: 'percent' | 'fixed', value: number, reason: string, startDate: string, endDate: string) {
    await this.discount.type().selectOption({ value: type === 'percent' ? 'Процент' : 'Фиксирана сума' })
    await this.discount.value().fill(value.toString())
    await this.discount.reason().fill(reason)
    await this.discount.startDate().fill(startDate)
    await this.discount.endDate().fill(endDate)
  }

  // ═══════════════════════════════════════════════════════════
  // SUBMIT / CANCEL
  // ═══════════════════════════════════════════════════════════

  async submit() {
    await this.buttons.submit().click()
    await this.page.waitForTimeout(1000)
  }

  async cancel() {
    await this.buttons.cancel().click()
    await this.waitForClose()
  }

  async close() {
    await this.buttons.close().click()
    await this.waitForClose()
  }

  // ═══════════════════════════════════════════════════════════
  // COMPLETE FLOWS
  // ═══════════════════════════════════════════════════════════

  async createStudent(data: {
    name: string
    group: string
    fee: number
    dueDate: string
    studyType?: 'group' | 'individual' | 'online'
    status?: 'active' | 'inactive'
    notes?: string
  }) {
    await this.waitForOpen()
    await this.fillName(data.name)
    await this.selectGroup(data.group)
    await this.fillFee(data.fee)
    await this.fillDueDate(data.dueDate)
    if (data.studyType) await this.selectStudyType(data.studyType)
    if (data.status) await this.selectStatus(data.status)
    if (data.notes) await this.fillNotes(data.notes)
    await this.submit()
  }

  async editStudent(changes: Partial<{
    name: string
    group: string
    fee: number
    dueDate: string
    studyType: 'group' | 'individual' | 'online'
    status: 'active' | 'inactive'
    notes: string
  }>) {
    await this.waitForOpen()
    if (changes.name) await this.fillName(changes.name)
    if (changes.group) await this.selectGroup(changes.group)
    if (changes.fee) await this.fillFee(changes.fee)
    if (changes.dueDate) await this.fillDueDate(changes.dueDate)
    if (changes.studyType) await this.selectStudyType(changes.studyType)
    if (changes.status) await this.selectStatus(changes.status)
    if (changes.notes) await this.fillNotes(changes.notes)
    await this.submit()
  }

  // ═══════════════════════════════════════════════════════════
  // ASSERTIONS
  // ═══════════════════════════════════════════════════════════

  async expectFieldValue(field: 'name' | 'fee' | 'notes', value: string) {
    await expect(this.fields[field]()).toHaveValue(value)
  }

  async expectStudentCodeGenerated() {
    const code = await this.fields.studentCode().inputValue()
    expect(code).toBeTruthy()
    expect(code.length).toBeGreaterThan(0)
  }

  async expectFeeEURCalculated() {
    const eurValue = await this.fields.feeEUR().inputValue()
    expect(parseFloat(eurValue)).toBeGreaterThan(0)
  }

  async expectDiscountApplied() {
    await expect(this.discount.activeDiscounts().first()).toBeVisible()
  }

  async expectValidationError() {
    const errorMsg = this.modal.locator('.error, [role="alert"], .text-red-500')
    await expect(errorMsg).toBeVisible()
  }
}
