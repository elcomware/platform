import { expect, test } from '@playwright/test'
import type { PublicEntry } from '../src/office/content'

test('the homepage keeps the method inside services and opens dedicated work and pricing pages', async ({
  page,
}) => {
  for (const lang of ['en', 'fr']) {
    const home = '/' + lang + '/'
    await page.goto(home)
    await expect(page.locator('#front[data-hydrated]')).toHaveCount(1)
    await expect(page.locator('#front #process,#front #work,#front #pricing')).toHaveCount(0)
    await expect(page.locator('.fr-cover .btn')).toHaveAttribute('href', home + 'contact/')
    await expect(page.locator('.fr-cover .fr-explore')).toHaveAttribute('href', home + 'work/')
    const example = page.locator('#services figcaption p')
    const before = await example.textContent()
    await page.locator('#services article button').nth(1).click()
    await expect(example).not.toHaveText(before!)
    await expect(page.locator('#fr-service-technology a')).toHaveCount(4)
    const tools = page.locator('#front #tools')
    await expect(tools.locator('a').first()).toHaveAttribute('href', home + 'discover/')
    for (const slug of ['discover', 'develop', 'deploy', 'letterhead', 'resources']) {
      await expect(tools.locator('a[href="' + home + slug + '/"]')).toBeVisible()
    }
    await expect(page.locator('#journal .fr-resources')).toHaveAttribute('href', home + 'resources/')
    await page.locator('#services a[href$="/pricing/"]').click()
    await expect(page).toHaveURL(home + 'pricing/')
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('#pricing .fr-offers.is-current button').first()).toBeVisible()
  }
})

test('the journal features the newest article, limits the sidebar and opens custom posts', async ({
  page,
}) => {
  // Simulate a future publication without modifying the shared catalogue.
  await page.route('**/api/public', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    const sample = data.entries.find((item: PublicEntry) => item.kind === 'article')
    for (let i = 1; i <= 3; i++) {
      const published = {
        ...sample.published,
        en: { ...sample.published.en, title: 'New article ' + i },
      }
      data.entries.push({
        ...sample,
        published,
        id: 'post-' + i,
        updated: '2099-01-0' + i + 'T12:00:00Z',
      })
    }
    await route.fulfill({ response, json: data })
  })
  await page.goto('/en/')
  const latest = page.locator('#journal .fr-feature')
  await expect(latest.locator('h3')).toHaveText('New article 3')
  await expect(page.locator('#journal .fr-brief')).toHaveCount(3)
  await latest.click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('New article 3')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('#journal a[href="/en/insights/"]').click()
  await expect(page).toHaveURL('/en/insights/')
})

test('older homepage bookmarks retain their destinations and catalogue selections', async ({ page }) => {
  await page.goto('/fr/#work')
  await expect(page).toHaveURL('/fr/work/')
  await page.goto('/en/?service=technology&offers=offer-software#pricing')
  await expect(page).toHaveURL('/en/pricing/?service=technology&offers=offer-software')
  await expect(page.locator('#fr-pricing-technology button[aria-pressed="true"]')).toHaveCount(1)
  await page.goto('/en/#process')
  await expect(page).toHaveURL('/en/#services')
})
