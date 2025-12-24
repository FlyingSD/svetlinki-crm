/**
 * Mobile Screenshots Test
 * Takes screenshots of key pages at mobile and tablet viewports
 */

import { test } from '@playwright/test'

const viewports = {
  'iphone-se': { width: 375, height: 667 },
  'iphone-14': { width: 390, height: 844 },
  'ipad-mini': { width: 768, height: 1024 },
  'ipad-pro': { width: 1024, height: 1366 },
}

const pages = [
  { name: 'landing', path: '/' },
  { name: 'teacher-login', path: '/login/teacher' },
  { name: 'parent-login', path: '/login/parent' },
]

for (const [viewportName, viewport] of Object.entries(viewports)) {
  test.describe(`${viewportName} (${viewport.width}x${viewport.height})`, () => {
    test.use({ viewport })

    for (const page of pages) {
      test(`screenshot: ${page.name}`, async ({ page: p }) => {
        await p.goto(page.path)
        await p.waitForLoadState('networkidle')
        await p.screenshot({
          path: `screenshots/${viewportName}-${page.name}.png`,
          fullPage: true,
        })
      })
    }
  })
}
