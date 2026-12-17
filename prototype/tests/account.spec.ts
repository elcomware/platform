import { test, expect } from '@playwright/test'
import { signIn } from './demo'
test('personal settings and profile menu on phone and desktop', async ({ page }) => {
  await signIn(page, 'm7')
  await page.goto('/office/#overview')
  const menu = page.getByRole('button', { name: /Account menu for/ })
  await menu.click()
  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  const save = page.getByRole('button', { name: 'Save changes', exact: true })
  await page.getByLabel('Display name').fill('Sena Test')
  await save.click()
  await expect(menu).toHaveAccessibleName('Account menu for Sena Test')
  await page.reload()
  await expect(menu).toHaveAccessibleName('Account menu for Sena Test')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.getByLabel('Display name').fill('')
  await save.click()
  await expect(page.getByText('Changes saved.')).toBeVisible()
  await menu.click()
  await page.locator('.ac-pop').getByText('Security', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Set up authenticator' })).toBeVisible()
  for (const name of ['Sessions', 'Preferences', 'Profile']) {
    await page
      .getByRole('navigation', { name: 'Account sections' })
      .getByText(name, { exact: true })
      .click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
  }
})
