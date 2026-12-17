import { expect, test } from '@playwright/test'
import { signIn } from './demo'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('navigation starts closed and follows grouped and ungrouped destinations', async ({ page }) => {
  await page.goto('/office/#overview')
  const sidebar = page.getByRole('navigation', { name: 'Workspace navigation' })
  const delivery = sidebar.getByRole('button', { name: 'Delivery', exact: true })
  await expect(delivery).toHaveAttribute('aria-expanded', 'false')
  await expect(sidebar.getByRole('button', { expanded: true })).toHaveCount(0)
  await delivery.click()
  await sidebar.getByRole('link', { name: 'Projects', exact: true }).click()
  await expect(delivery).toHaveAttribute('aria-expanded', 'true')
  await delivery.click()
  await expect(sidebar.getByRole('link', { name: 'Sprint board' })).toBeHidden()
  await page.goto('/office/#board')
  await expect(delivery).toHaveAttribute('aria-expanded', 'true')
  await sidebar.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(delivery).toHaveAttribute('aria-expanded', 'false')
  await page.setViewportSize({ width: 375, height: 760 })
  const open = page.getByRole('button', { name: 'Open navigation' })
  await open.click()
  await sidebar.getByRole('button', { name: 'People', exact: true }).click()
  await sidebar.getByRole('link', { name: 'Onboarding', exact: true }).click()
  await expect(page).toHaveURL('/office/#people/onboarding')
  await expect(open).toHaveAttribute('aria-expanded', 'false')
  await open.click()
  await expect(sidebar.getByRole('link', { name: 'Onboarding', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(delivery).toHaveAttribute('aria-expanded', 'false')
})
test('help opens on hover, keyboard focus or tap and dismisses on Escape or click away', async ({
  page,
}) => {
  await page.goto('/office/#crm')
  const tip = page.getByRole('button', { name: 'Help with Sales stages' })
  const popup = page.getByRole('tooltip')
  await tip.hover()
  await expect(popup).toContainText('Open an enquiry')
  await page.mouse.move(10, 10)
  await expect(popup).toHaveCount(0)
  await tip.focus()
  await expect(popup).toBeVisible()
  await tip.press('Escape')
  await expect(popup).toHaveCount(0)
  await page.setViewportSize({ width: 350, height: 770 })
  await tip.click()
  await expect(popup).toBeInViewport()
  const rect = await popup.boundingBox()
  expect(rect!.x).toBeGreaterThanOrEqual(0)
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(350)
  await page.getByLabel('Search enquiries').click()
  await expect(popup).toHaveCount(0)
})
test('preview grips resize with a pointer and keyboard, retain size and reset without losing the draft', async ({
  page,
}) => {
  await page.goto('/office/#studio')
  const tab = (name: string) => page.getByRole('tab', { name, exact: true })
  await tab('Preview').click()
  const width = page.getByRole('separator', { name: 'Preview width' })
  const height = page.getByRole('separator', { name: 'Preview height' })
  const value = async (handle: typeof height) => Number(await handle.getAttribute('aria-valuenow'))
  await expect(width).toBeVisible()
  const old = await value(width)
  const oldHeight = await value(height)
  const grip = (await width.boundingBox())!
  const x = grip.x + grip.width / 2,
    y = grip.y + grip.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 90, y, { steps: 5 })
  await page.mouse.up()
  await expect.poll(() => value(width)).toBeLessThan(old - 100)
  const saved = await value(width)
  await height.press('ArrowDown')
  await expect.poll(() => value(height)).toBe(oldHeight + 24)
  await tab('Details').click()
  await tab('Preview').click()
  await expect.poll(() => value(width)).toBe(saved)
  await page.getByRole('button', { name: 'Expand preview' }).click()
  await expect.poll(() => value(width)).toBeGreaterThan(old)
  await width.press('ArrowLeft')
  await page.getByRole('button', { name: 'Restore preview' }).click()
  await expect.poll(() => value(width)).toBe(saved)
  await page.getByRole('button', { name: 'Reset preview size' }).click()
  await expect.poll(() => value(width)).toBe(old)
  await expect.poll(() => value(height)).toBe(oldHeight)
  await page.getByRole('button', { name: 'Expand preview' }).click()
  await expect(page.getByRole('dialog', { name: 'Document preview' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Expand preview' })).toBeVisible()
})

test('the story preview uses two compact toolbars and keeps every command reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 900 })
  await page.goto('/office/#cms/story')
  await page.getByRole('tab', { name: 'Preview', exact: true }).click()
  const proof = page.locator('iframe[title="Homepage canvas"]')
  await expect(proof).toHaveAttribute('data-ready', 'true')
  const top = () => proof.evaluate((n) => n.getBoundingClientRect().top)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  for (const width of [1680, 1366, 1024, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(top).toBeLessThan(width >= 1366 ? 190 : width >= 768 ? 252 : 335)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(1)
    for (const name of [
      'Desktop',
      'Phone',
      'Hero',
      'Our story',
      'Draft',
      'Live',
      'Expand preview',
      'French',
    ]) {
      await expect(button(name)).toBeInViewport()
    }
  }
  await button('Phone').click()
  await button('Hero').click()
  await expect
    .poll(() =>
      page
        .frameLocator('iframe[title="Homepage canvas"]')
        .locator('html')
        .evaluate((n) => n.scrollTop),
    )
    .toBeLessThan(90)
  await button('Our story').click()
  await expect
    .poll(() =>
      page
        .frameLocator('iframe[title="Homepage canvas"]')
        .locator('html')
        .evaluate((n) => n.scrollTop),
    )
    .toBeGreaterThan(200)
  await button('Expand preview').click()
  await button('Desktop').click()
  await button('Restore preview').click()
  await expect(button('Desktop')).toHaveAttribute('aria-pressed', 'true')
})
