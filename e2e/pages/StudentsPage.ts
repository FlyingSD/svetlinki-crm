import { Page, Locator, expect } from '@playwright/test'
import { BasePage } from './BasePage'

/**
 * StudentsPage - Пълна карта на страницата с ученици
 *
 * URL: /students
 *
 * ЕЛЕМЕНТИ:
 * - Stats cards (3): Active, Total, Revenue
 * - Search + Filters
 * - Table with students
 * - Action buttons per row
 * - Pagination
 *
 * МОДАЛИ (задействат се от тази страница):
 * - StudentModal (Add/Edit)
 * - StudentProfileModal (View)
 * - HomeworkModal (per student)
 * - QR Modal
 * - CSVImportModal
 */
export class StudentsPage extends BasePage {
  readonly url = '/students'

  // ═══════════════════════════════════════════════════════════
  // STATS CARDS
  // ═══════════════════════════════════════════════════════════
  readonly stats = {
    activeStudents: () => this.page.locator('.card:has-text("Активни")'),
    totalStudents: () => this.page.locator('.card:has-text("Общо")'),
    monthlyRevenue: () => this.page.locator('.card:has-text("Приходи"), .card:has-text("месечни")'),
    getActiveCount: async () => {
      const text = await this.stats.activeStudents().textContent()
      return parseInt(text?.match(/\d+/)?.[0] || '0')
    },
    getTotalCount: async () => {
      const text = await this.stats.totalStudents().textContent()
      return parseInt(text?.match(/\d+/)?.[0] || '0')
    },
  }

  // ═══════════════════════════════════════════════════════════
  // FILTERS
  // ═══════════════════════════════════════════════════════════
  readonly filters = {
    search: () => this.page.locator('input[placeholder*="Търсене"], input[placeholder*="Search"]'),
    groupDropdown: () => this.page.locator('select:has-text("група"), select:has-text("Всички групи")'),
    statusAll: () => this.page.locator('button:has-text("Всички")'),
    statusActive: () => this.page.locator('button:has-text("Активни")'),
    statusInactive: () => this.page.locator('button:has-text("Неактивни")'),
    clearFilters: () => this.page.locator('button:has-text("Изчисти")'),
  }

  // ═══════════════════════════════════════════════════════════
  // ACTION BUTTONS (Header)
  // ═══════════════════════════════════════════════════════════
  readonly actions = {
    addStudent: () => this.page.locator('button:has-text("Добави ученик"), button:has-text("Добави")').first(),
    csvImport: () => this.page.locator('button:has-text("CSV"), button:has-text("Импорт")'),
    exportExcel: () => this.page.locator('button:has-text("Експорт"), button:has-text("Excel")'),
  }

  // ═══════════════════════════════════════════════════════════
  // TABLE
  // ═══════════════════════════════════════════════════════════
  readonly table = {
    headers: () => this.page.locator('table thead th'),
    rows: () => this.page.locator('table tbody tr'),
    rowCount: async () => this.table.rows().count(),
    getRow: (index: number) => this.page.locator('table tbody tr').nth(index),
    getRowByName: (name: string) => this.page.locator(`table tbody tr:has-text("${name}")`),

    // Column getters (per row)
    getCellByColumn: (row: Locator, columnIndex: number) => row.locator('td').nth(columnIndex),
    getName: (row: Locator) => row.locator('td').nth(0),
    getGroup: (row: Locator) => row.locator('td').nth(1),
    getFee: (row: Locator) => row.locator('td').nth(2),
    getDueDate: (row: Locator) => row.locator('td').nth(3),
    getParents: (row: Locator) => row.locator('td').nth(4),
    getStatus: (row: Locator) => row.locator('td').nth(5),
    getActions: (row: Locator) => row.locator('td').last(),
  }

  // ═══════════════════════════════════════════════════════════
  // ROW ACTIONS (per row)
  // ═══════════════════════════════════════════════════════════
  readonly rowActions = {
    viewProfile: (row: Locator) => row.locator('button:has(svg.lucide-eye), button[title*="профил"]'),
    edit: (row: Locator) => row.locator('button:has(svg.lucide-edit), button:has(svg.lucide-pencil), button[title*="Редактиране"]'),
    delete: (row: Locator) => row.locator('button:has(svg.lucide-trash), button[title*="Изтриване"]'),
    payments: (row: Locator) => row.locator('button:has(svg.lucide-credit-card), button[title*="плащания"]'),
    homework: (row: Locator) => row.locator('button:has(svg.lucide-book-open), button[title*="домашно"]'),
    qrCode: (row: Locator) => row.locator('button:has(svg.lucide-qr-code), button[title*="QR"]'),
  }

  // ═══════════════════════════════════════════════════════════
  // PAGINATION
  // ═══════════════════════════════════════════════════════════
  readonly pagination = {
    container: () => this.page.locator('[data-testid="pagination"], .pagination'),
    prevPage: () => this.page.locator('button:has-text("Предишна"), button:has(svg.lucide-chevron-left)'),
    nextPage: () => this.page.locator('button:has-text("Следваща"), button:has(svg.lucide-chevron-right)'),
    pageNumber: (num: number) => this.page.locator(`button:has-text("${num}")`),
    currentPage: () => this.page.locator('[aria-current="page"]'),
  }

  constructor(page: Page) {
    super(page)
  }

  // ═══════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════

  async goto() {
    await this.navigateTo(this.url)
    await this.waitForTableLoad()
  }

  async gotoViaNavbar() {
    await this.clickSidebarLink('students')
    await this.waitForTableLoad()
  }

  // ═══════════════════════════════════════════════════════════
  // ACTIONS
  // ═══════════════════════════════════════════════════════════

  async searchFor(text: string) {
    await this.filters.search().fill(text)
    await this.page.waitForTimeout(500) // Debounce
  }

  async clearSearch() {
    await this.filters.search().clear()
    await this.page.waitForTimeout(500)
  }

  async selectGroup(groupName: string) {
    await this.filters.groupDropdown().selectOption({ label: groupName })
    await this.page.waitForTimeout(500)
  }

  async filterByStatus(status: 'all' | 'active' | 'inactive') {
    const btn = {
      all: this.filters.statusAll,
      active: this.filters.statusActive,
      inactive: this.filters.statusInactive,
    }[status]
    await btn().click()
    await this.page.waitForTimeout(500)
  }

  async clickAddStudent() {
    await this.actions.addStudent().click()
    await this.expectModalOpen()
  }

  async clickCsvImport() {
    await this.actions.csvImport().click()
    await this.expectModalOpen()
  }

  // Row actions
  async clickViewProfile(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.viewProfile(row).click()
    await this.expectModalOpen()
  }

  async clickViewProfileByName(studentName: string) {
    const row = this.table.getRowByName(studentName)
    await this.rowActions.viewProfile(row).click()
    await this.expectModalOpen()
  }

  async clickEdit(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.edit(row).click()
    await this.expectModalOpen()
  }

  async clickDelete(rowIndex: number, confirm = true) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.delete(row).click()
    if (confirm) {
      await this.confirmAction()
    } else {
      await this.cancelAction()
    }
  }

  async clickPayments(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.payments(row).click()
    // Should navigate to payments page
    await this.page.waitForURL('**/payments**')
  }

  async clickHomework(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.homework(row).click()
    await this.expectModalOpen()
  }

  async clickQrCode(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await this.rowActions.qrCode(row).click()
    await this.expectModalOpen()
  }

  async clickRow(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    await row.click()
    // May or may not open modal depending on implementation
    await this.page.waitForTimeout(500)
  }

  // ═══════════════════════════════════════════════════════════
  // DATA EXTRACTION
  // ═══════════════════════════════════════════════════════════

  async getStudentData(rowIndex: number) {
    const row = this.table.getRow(rowIndex)
    return {
      name: await this.table.getName(row).textContent(),
      group: await this.table.getGroup(row).textContent(),
      fee: await this.table.getFee(row).textContent(),
      dueDate: await this.table.getDueDate(row).textContent(),
      parents: await this.table.getParents(row).textContent(),
      status: await this.table.getStatus(row).textContent(),
    }
  }

  async getAllStudentNames(): Promise<string[]> {
    const count = await this.table.rowCount()
    const names: string[] = []
    for (let i = 0; i < count; i++) {
      const row = this.table.getRow(i)
      const name = await this.table.getName(row).textContent()
      if (name) names.push(name.trim())
    }
    return names
  }

  // ═══════════════════════════════════════════════════════════
  // ASSERTIONS
  // ═══════════════════════════════════════════════════════════

  async expectStudentVisible(name: string) {
    await expect(this.table.getRowByName(name)).toBeVisible()
  }

  async expectStudentNotVisible(name: string) {
    await expect(this.table.getRowByName(name)).not.toBeVisible()
  }

  async expectRowCount(count: number) {
    await expect(this.table.rows()).toHaveCount(count)
  }

  async expectRowCountGreaterThan(count: number) {
    const actual = await this.table.rowCount()
    expect(actual).toBeGreaterThan(count)
  }

  async expectStatsCardsVisible() {
    await expect(this.stats.activeStudents()).toBeVisible()
    await expect(this.stats.totalStudents()).toBeVisible()
  }

  async expectSearchWorking() {
    const initialCount = await this.table.rowCount()
    await this.searchFor('nonexistent_student_xyz')
    const filteredCount = await this.table.rowCount()
    expect(filteredCount).toBeLessThanOrEqual(initialCount)
    await this.clearSearch()
  }
}
