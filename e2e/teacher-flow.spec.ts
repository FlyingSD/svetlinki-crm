import { test, expect } from './fixtures/auth.fixture'
import { BasePage } from './pages/BasePage'

test.describe('Teacher Flow', () => {
  test.setTimeout(90000)

  test('Dashboard — teacher вижда dashboard след login', async ({ teacherPage }) => {
    expect(teacherPage.url()).toContain('/dashboard')
  })

  test('Sidebar — admin-only линкове са СКРИТИ за teacher', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.expectAdminOnlyLinksHidden()
  })

  // FIXME: Sidebar показва parent layout в Playwright — App Check блокира Firestore getDoc
  test.fixme('Sidebar — teacher линкове са видими', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await expect(basePage.sidebar.students()).toBeVisible({ timeout: 30000 })
    await expect(basePage.sidebar.groups()).toBeVisible({ timeout: 10000 })
    await expect(basePage.sidebar.attendance()).toBeVisible({ timeout: 10000 })
    await expect(basePage.sidebar.homework()).toBeVisible({ timeout: 10000 })
    await expect(basePage.sidebar.gameCenter()).toBeVisible({ timeout: 10000 })
  })

  test('Навигация към Ученици', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.navigateTo('/students')
    await expect(teacherPage).toHaveURL(/\/students/)
    await basePage.waitForTableLoad()
  })

  test('Навигация към Групи', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.navigateTo('/groups')
    await expect(teacherPage).toHaveURL(/\/groups/)
  })

  test('Навигация към Присъствие', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.navigateTo('/attendance')
    await expect(teacherPage).toHaveURL(/\/attendance/)
  })

  test('Навигация към Домашни', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.navigateTo('/homework')
    await expect(teacherPage).toHaveURL(/\/homework/)
  })

  test('Навигация към Game Center', async ({ teacherPage }) => {
    const basePage = new BasePage(teacherPage)
    await basePage.navigateTo('/game-center')
    await expect(teacherPage).toHaveURL(/\/game-center/)
  })

  // BUG: Teacher НЕ е redirect-нат от admin-only pages — sidebar ги скрива но URL достъпът работи
  // Причина: App Check в Playwright не зарежда userData → role='parent' → FeatureProtectedRoute пропуска
  test.fixme('Забранен достъп: Административни настройки', async ({ teacherPage }) => {
    await teacherPage.goto('/administrative-settings')
    await teacherPage.waitForLoadState('domcontentloaded')
    await teacherPage.waitForTimeout(3000)

    const url = teacherPage.url()
    const hasAccessDenied = await teacherPage
      .getByText(/нямате права|достъп отказан|access denied|деактивирана/i)
      .isVisible()
      .catch(() => false)

    const wasRedirected = !url.includes('/administrative-settings')
    expect(wasRedirected || hasAccessDenied).toBeTruthy()
  })

  test.fixme('Забранен достъп: Архив', async ({ teacherPage }) => {
    await teacherPage.goto('/archive')
    await teacherPage.waitForLoadState('domcontentloaded')
    await teacherPage.waitForTimeout(3000)

    const url = teacherPage.url()
    const hasAccessDenied = await teacherPage
      .getByText(/нямате права|достъп отказан|access denied|деактивирана/i)
      .isVisible()
      .catch(() => false)

    const wasRedirected = !url.includes('/archive')
    expect(wasRedirected || hasAccessDenied).toBeTruthy()
  })
})
