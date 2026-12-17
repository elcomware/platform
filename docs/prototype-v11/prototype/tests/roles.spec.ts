import { signIn } from './demo'
import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('staff selection scopes dashboards, navigation, search and direct links', async ({ page }) => {
  await page.goto('/office/#overview')
  const switcher = page.getByLabel('View as team member')
  await expect(switcher).toHaveValue('m1')
  const nav = page.getByRole('navigation', { name: 'Workspace navigation' })
  const scenarios = [
    ['m2', 'Technology delivery', 'integrations', 'crm'],
    ['m3', 'Publishing and campaigns', 'menus', 'offers'],
    ['m4', 'Sales and enquiries', 'crm', 'finance'],
    ['m5', 'Delivery and support', 'support', 'integrations'],
    ['m6', 'Revenue and proposals', 'finance', 'pages'],
    ['m7', 'My assignments', 'mine', 'projects'],
  ] as const
  for (const [id, heading, granted, forbidden] of scenarios) {
    await page.getByRole('button', { name: /Account menu for/ }).click()
    await switcher.selectOption(id)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await expect(nav.locator('a[href="#' + granted + '"]')).toHaveCount(1)
    await expect(nav.locator('a[href="#' + forbidden + '"]')).toHaveCount(0)
    await expect(nav.locator('a[href="#settings"]')).toHaveCount(0)
    await page.goto('/office/#' + forbidden)
    await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  }
  const search = page.getByRole('searchbox', { name: 'Search workspace' })
  await search.fill('Finance')
  await expect(page.getByText('No results', { exact: true })).toBeVisible()
  await search.press('Escape')
  await page.reload()
  await expect(switcher).toHaveValue('m7')
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'My assignments' })).toBeVisible()
  const item = page.locator('.ra-task').filter({ hasText: 'Review the public admissions instructions' })
  await item.getByLabel('Blocker').fill('Please send a copy.')
  await item.getByRole('button', { name: 'Save update' }).click()
  await expect(page.getByRole('status')).toHaveText('Assignment updated')
  await page.reload()
  await expect(item.getByLabel('Blocker')).toHaveValue('Please send a copy.')
  await item.getByLabel('Blocker').fill('')
  await item.getByRole('button', { name: 'Save update' }).click()
  await expect(page.getByRole('status')).toHaveText('Assignment updated')
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await switcher.selectOption('m1')
  await expect(page.getByRole('heading', { name: 'Active workflow pipelines' })).toBeVisible()
})

test('the director can inspect access and assign a role on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/office/#settings')
  await page.getByRole('button', { name: 'Permissions', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Role permissions' })).toBeVisible()
  await page.getByRole('button', { name: 'Team access', exact: true }).click()
  const role = page.getByLabel('Role for Sena Dovi')
  await role.selectOption('Marketing Officer')
  await expect(role).toHaveValue('Marketing Officer')
  const selector = page.getByLabel('View as team member')
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await selector.selectOption('m7')
  await expect(page.getByRole('heading', { name: 'Publishing and campaigns' })).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await selector.selectOption('m1')
  await expect(page.getByRole('heading', { name: 'Active workflow pipelines' })).toBeVisible()
  await page.goto('/office/#settings')
  await page.getByRole('button', { name: 'Team access', exact: true }).click()
  await role.selectOption('Volunteer')
  await expect(role).toHaveValue('Volunteer')
})
