import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function choose(page: Page, ...values: string[]) {
  const form = page.locator('#discovery-form')
  for (const value of values) await form.locator('input[value="' + value + '"]').check()
  await form.locator('[type=submit]').click()
}

test('the free identity plan groups duplicate packages and carries the edited selection into a test brief', async ({
  page,
}) => {
  const submissions: object[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/brief'))
      submissions.push(request.postDataJSON())
  })
  await page.goto('/en/discover/')
  await choose(page)
  await expect(page.locator('#discovery-error')).toBeVisible()
  await choose(page, 'upgrade')
  await choose(page, 'partners')
  await choose(page, 'no')
  await choose(page, 'identity', 'letters', 'web')
  const plan = page.locator('#discovery-plan')
  await expect(plan).toBeVisible()
  await expect(plan.locator('li')).toHaveCount(6)
  await expect(plan.locator('[data-letterhead]')).toHaveAttribute('href', '/en/letterhead/')
  await expect(plan.locator('input')).toHaveCount(3)
  await plan.locator('input[value="offer-technology"]').uncheck()
  await expect(plan.locator('.total [data-money]')).toHaveAttribute('data-money', '530000')
  const pending = page.waitForEvent('download')
  await plan.locator('[data-plan-download]').click()
  const download = await pending
  const summary = await readFile(await download.path(), 'utf8')
  expect(summary).toContain('Try a two-page letter.')
  expect(summary).toContain('Visual identity')
  expect(summary).not.toContain('Websites')
  await plan.locator('[data-brief-start]').click()
  await expect(page.locator('#brief-items > div')).toHaveCount(2)
  await expect(page.locator('#goal')).toHaveValue('upgrade')
  await expect(page.locator('#service')).toHaveValue('identity')
  await expect(page.locator('#budget')).toHaveAttribute('data-xof', '530000')
  await expect(page.locator('#objective')).toHaveValue(/Partners and funders/)
  expect(page.url()).not.toMatch(/discovery-|partners|letters/)
  expect(await page.evaluate(() => sessionStorage.getItem('ew-discovery-brief'))).toBeNull()
  expect(submissions).toHaveLength(0)
  await page.locator('#timeframe').selectOption('flexible')
  await page.locator('#name').fill('Discovery Demo')
  await page.locator('#contact-detail').fill('discovery@example.org')
  await page.locator('#brief-submit').click()
  await expect(page.locator('#brief-success')).toBeVisible()
  expect(submissions).toEqual([
    expect.objectContaining({
      objective: expect.stringContaining('Try a two-page letter.'),
      offerIds: expect.arrayContaining(['offer-purpose', 'offer-identity']),
    }),
  ])
  await page.goto('/en/contact/')
  await expect(page.locator('#objective')).toHaveValue('')
})

test('French and Arabic visitors can revise priorities on mobile and start over', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 })
  for (const [route, title, action] of [
    ['/fr/discover/', 'Votre plan d’identité', 'téléphone'],
    ['/en/discover/?locale=ar', 'خطّة هويتكم', 'هاتفه'],
  ]) {
    await page.goto(route)
    await expect(page.locator('#plan-title')).toHaveText(title)
    await choose(page, 'launch')
    await choose(page, 'team')
    await page.locator('#discovery-form [data-back]').click()
    await expect(page.locator('input[value=team]')).toBeChecked()
    await choose(page, 'public')
    await choose(page, 'yes')
    await choose(page, 'web')
    const plan = page.locator('#discovery-plan')
    await expect(plan).toBeVisible()
    await expect(plan.locator('li').last()).toContainText(action)
    await expect(plan.locator('input')).toHaveCount(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await plan.locator('[data-restart]').click()
    await expect(page.locator('#discovery-form input:checked')).toHaveCount(0)
  }
})
