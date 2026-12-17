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
  await expect(plan.locator('[data-money]')).toHaveCount(0)
  await expect(plan.locator('[data-plan-alone]')).toBeVisible()
  const plain = page.waitForEvent('download')
  await plan.locator('[data-plan-download]').click()
  const freePlan = await readFile(await (await plain).path(), 'utf8')
  expect(freePlan).toContain('Try a two-page letter.')
  expect(freePlan).not.toMatch(/FCFA|XOF|Illustrative estimate|Suggested services/)
  await plan.locator('.proposal summary').click()
  await expect(plan.locator('input')).toHaveCount(3)
  await expect(plan.locator('a[href="/en/services/identity/#offer-identity"]')).toHaveAttribute(
    'target',
    '_blank',
  )
  await expect(plan.locator('[data-together]')).toBeVisible()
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
  await expect(page.locator('#budget')).toHaveValue('')
  await expect(page.locator('#offer-total')).toBeHidden()
  await page.locator('#estimate-label').click()
  await expect(page.locator('#offer-total')).toHaveAttribute('data-money', '530000')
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
    await expect(plan.locator('[data-money]')).toHaveCount(0)
    await plan.locator('.proposal summary').click()
    await expect(plan.locator('input')).toHaveCount(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await plan.locator('[data-restart]').click()
    await expect(page.locator('#discovery-form input:checked')).toHaveCount(0)
  }
})

test('an edited identity report preserves exclusions and prints only the chosen scope', async ({
  page,
}) => {
  await page.goto('/en/discover/')
  const input = page.locator('#discovery-form [name=organisation]')
  const plan = page.locator('#discovery-plan')
  await input.fill('Library <Pilot>')
  await choose(page, 'launch')
  await choose(page, 'team')
  await expect(page.locator('[data-example=team]')).toBeVisible()
  await expect(page.locator('[data-example=partners]')).toBeHidden()
  await page.locator('[name=statement]').fill('We help children choose a first book.')
  await choose(page, 'no')
  await choose(page, 'identity', 'web')
  await expect(plan.locator('.plan-summary')).toHaveText('Library <Pilot>')
  await expect(plan.locator('.draft p')).toHaveText('We help children choose a first book.')
  await expect(plan.locator('[data-start=no]')).toBeVisible()
  await expect(plan.locator('li').first()).toContainText('Ask each team member')
  await plan.locator('.proposal summary').click()
  const website = plan.locator('input[value=offer-technology]')
  await website.uncheck()
  await plan.locator('[data-revise]').click()
  await expect(input).toHaveValue('Library <Pilot>')
  await input.fill('Library pilot')
  await page.locator('[data-step-link]').nth(2).click()
  await page.locator('[name=purpose][value=yes]').check()
  await page.locator('[data-review]').click()
  await expect(plan.locator('.plan-summary')).toHaveText('Library pilot')
  await expect(plan.locator('[data-start=launch]')).toBeVisible()
  await expect(plan.locator('.proposal')).not.toHaveAttribute('open', '')
  await plan.locator('.proposal summary').click()
  await expect(website).toHaveCount(1)
  await expect(website).not.toBeChecked()
  await expect(plan.locator('input[value=offer-purpose]')).toHaveCount(0)
  await expect(plan.locator('a[download]')).toHaveAttribute(
    'href',
    '/downloads/identity-profile-en.docx',
  )
  await expect(plan.locator('a[href="/en/develop/"]')).toBeVisible()
  await expect(plan.locator('a[href="/en/deploy/"]')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(plan.locator('.print-head')).toBeVisible()
  await expect(plan.locator('[data-print]')).toBeHidden()
  await expect(plan.locator('label:has(input[value=offer-technology])')).toBeHidden()
  await expect(plan.locator('label:has(input[value=offer-identity])')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await plan.locator('[data-brief-start]').click()
  await expect(page.locator('#objective')).toHaveValue(/Library pilot\nWe help children/)
  expect(page.url()).not.toMatch(/Library|children|offer-technology|Pilot/)
})

test('the identity report works without a current service catalogue', async ({ page }) => {
  await page.goto('/en/discover/')
  await page.route('**/api/public', (route) => route.abort())
  await choose(page, 'unsure')
  await choose(page, 'public')
  await choose(page, 'yes')
  await choose(page, 'space')
  const plan = page.locator('#discovery-plan')
  await expect(plan.locator('[data-advice-list]')).toBeVisible()
  await plan.locator('.proposal summary').click()
  await expect(plan.locator('[data-unavailable]')).toBeVisible()
  await expect(plan.locator('.total')).toBeHidden()
  await expect(plan.locator('[data-advice-list]')).toContainText('seated visitor')
  await expect(plan.locator('[data-plan-download]')).toBeEnabled()
})

test('closing the identity estimate excludes the catalogue from print, downloads and transfer', async ({
  page,
}) => {
  await page.goto('/en/discover/')
  await choose(page, 'launch')
  await choose(page, 'team')
  await choose(page, 'yes')
  await choose(page, 'web')
  const plan = page.locator('#discovery-plan')
  const reveal = plan.locator('.proposal summary')
  await reveal.press('Enter')
  await expect(plan.locator('.total')).toBeVisible()
  await reveal.press('Enter')
  await expect(plan.locator('[data-money]')).toHaveCount(0)
  await expect(plan.locator('[data-plan-alone]')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(plan.locator('.proposal')).toBeHidden()
  await expect(plan.locator('[data-advice-list]')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  const pending = page.waitForEvent('download')
  await plan.locator('[data-plan-download]').click()
  expect(await readFile(await (await pending).path(), 'utf8')).not.toMatch(
    /FCFA|XOF|Illustrative estimate|Suggested services/,
  )
  await plan.locator('[data-brief-start]').click()
  await expect(page.locator('#objective')).toHaveValue(/phone/)
  expect(page.url()).not.toContain('offers=')
  await expect(page.locator('#brief-items > div')).toHaveCount(0)
})
