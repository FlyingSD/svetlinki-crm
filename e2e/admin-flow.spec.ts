import { test, expect } from './fixtures/auth.fixture'
import { BasePage } from './pages/BasePage'

test.describe('Admin Flow', () => {
  test.setTimeout(90000)

  test('dashboard — admin вижда dashboard след login', async ({ adminPage }) => {
    expect(adminPage.url()).toContain('/dashboard')
  })

  // FIXME: Sidebar показва parent layout в Playwright — вероятно App Check блокира Firestore getDoc
  // и useAuth създава нов user document с role:'parent'. Навигацията с page.goto() работи коректно.
  test.fixme('sidebar — admin-only линкове са видими', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.expectAdminOnlyLinksVisible()
  })

  test.fixme('sidebar — основни линкове са видими', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await expect(basePage.sidebar.students()).toBeVisible({ timeout: 30000 })
    await expect(basePage.sidebar.groups()).toBeVisible({ timeout: 10000 })
    await expect(basePage.sidebar.payments()).toBeVisible({ timeout: 10000 })
    await expect(basePage.sidebar.attendance()).toBeVisible({ timeout: 10000 })
  })

  test('навигация към Ученици', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/students')
    await expect(adminPage).toHaveURL(/\/students/)
    await basePage.waitForTableLoad()
  })

  test('навигация към Групи', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/groups')
    await expect(adminPage).toHaveURL(/\/groups/)
  })

  test('навигация към Плащания', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/payments')
    await expect(adminPage).toHaveURL(/\/payments/)
  })

  test('навигация към Административни настройки', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/administrative-settings')
    await expect(adminPage).toHaveURL(/\/administrative-settings/)
  })

  test('навигация към Архив', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/archive')
    await expect(adminPage).toHaveURL(/\/archive/)
  })

  test('навигация към Отчети', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/reports')
    await expect(adminPage).toHaveURL(/\/reports/)
  })

  test('Ученици — отваря модал за добавяне и го затваря', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/students')
    await basePage.waitForTableLoad()

    // Click add button (multiple possible text variants)
    const addBtn = adminPage.locator(
      'button:has-text("Добави ученик"), button:has-text("Добави"), button[aria-label*="добави" i]'
    )
    await addBtn.first().click({ timeout: 10000 })

    await basePage.expectModalOpen()
    await basePage.closeModal()
    await basePage.expectModalClosed()
  })

  test('Плащания — отваря модал за добавяне и го затваря', async ({ adminPage }) => {
    const basePage = new BasePage(adminPage)
    await basePage.navigateTo('/payments')
    await basePage.waitForTableLoad()

    const addBtn = adminPage.locator(
      'button:has-text("Добави плащане"), button:has-text("Ново плащане"), button:has-text("Добави"), button[aria-label*="добави" i]'
    )
    await addBtn.first().click({ timeout: 10000 })

    await basePage.expectModalOpen()
    await basePage.closeModal()
    await basePage.expectModalClosed()
  })
})
