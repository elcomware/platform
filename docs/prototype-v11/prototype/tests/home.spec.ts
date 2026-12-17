import { expect, test } from '@playwright/test'
import type { PublicEntry } from '../src/office/content'

test('the homepage offers independent services, examples and free tools without listing prices', async ({
  page,
}) => {
  for (const lang of ['en', 'fr']) {
    const home = '/' + lang + '/'
    await page.goto(home)
    await expect(page.locator('#front[data-hydrated]')).toHaveCount(1)
    await expect(page.locator('#front #process,#front #work,#front #pricing')).toHaveCount(0)
    await expect(page.locator('.fr-cover .btn')).toHaveAttribute('href', home + 'contact/')
    await expect(page.locator('.fr-cover .fr-explore')).toHaveAttribute('href', home + 'work/')
    await expect(page.locator('.fr-band a')).toHaveCount(3)
    await expect(page.locator('.fr-band a').last()).toHaveAttribute(
      'href',
      home + 'services/environment/',
    )
    await expect(page.locator('#front [data-money], #services .fr-stage')).toHaveCount(0)
    await expect(page.locator('#front')).not.toContainText(/FCFA|XOF|tarifs|pricing|prices/i)
    const example = page.locator('#services figcaption p')
    const before = await example.textContent()
    await page.locator('#services article button').nth(1).click()
    await expect(example).not.toHaveText(before!)
    await expect(page.locator('#fr-service-technology a')).toHaveCount(4)
    await page.locator('#services article button').last().click()
    await expect(page.locator('#fr-service-environment a[href$="#offer-training"]')).toBeVisible()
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
  request,
}) => {
  // Simulate a future publication without modifying the shared catalogue.
  const data = await (await request.get('/api/public')).json()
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
  await page.route('**/api/public', (route) => route.fulfill({ json: data }))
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

test('a standalone training plan keeps all amounts private until explicitly requested', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  for (const lang of ['en', 'fr', 'ar']) {
    const root = lang === 'fr' ? '/fr/' : '/en/'
    const query = '?service=environment' + (lang === 'ar' ? '&locale=ar' : '')
    await page.goto(root + 'pricing/' + query)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    const planner = page.locator('#pricing')
    const training = planner
      .locator('article')
      .filter({ has: page.locator('a[href$="#offer-training"]') })
    await expect(training).toBeVisible()
    const amounts = planner.locator('[data-money]')
    await expect(amounts).toHaveCount(0)
    await training.getByRole('button').click()
    await expect(amounts).toHaveCount(0)
    await expect(planner.locator('.fr-total .btn')).toHaveAttribute(
      'href',
      /service=environment&offers=offer-training/,
    )
    const toggle = planner.locator('.fr-show-estimate')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(amounts).toHaveCount(2)
    const total = planner.locator('#fr-estimate [data-money]')
    await expect(total).toBeVisible()
    expect(await total.getAttribute('data-money')).toEqual(
      await amounts.first().getAttribute('data-money'),
    )
    if (lang === 'ar') await expect(total).toHaveText(/[٠-٩]/)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await toggle.click()
    await expect(amounts).toHaveCount(0)
    await toggle.click()
    await planner.locator('.fr-selection button').click()
    await expect(toggle).toHaveCount(0)
    await training.getByRole('button').click()
    await expect(amounts).toHaveCount(0)
  }
})

async function gallery(page: import('@playwright/test').Page) {
  await page.route('**/api/public', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    data.entries.find((e: PublicEntry) => e.id === 'home').published.heroStyle = 'gallery'
    await route.fulfill({ response, json: data })
  })
}
test('the studio advances, pauses on request and keeps the chosen project action in sync', async ({
  page,
}) => {
  await gallery(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  await page.goto('/en/')
  const cover = page.locator('.fr-cover')
  await expect(cover).toHaveAttribute('data-rotating', 'true')
  await expect(page.getByRole('button', { name: 'Pause slideshow' })).toBeVisible()
  await page.clock.fastForward(9000)
  await expect(cover.locator('.btn')).toHaveAttribute('href', '/en/contact/?service=identity')
  await page.getByRole('button', { name: 'Pause slideshow' }).click()
  await expect(cover).toHaveAttribute('data-rotating', 'false')
  await page.clock.fastForward(10000)
  await expect(cover.locator('.fr-explore')).toHaveAttribute('href', '/en/services/identity/')
  await page.getByRole('button', { name: 'Next view' }).click()
  await expect(cover.locator('.fr-explore')).toHaveAttribute('href', '/en/services/technology/')
  await page.getByRole('button', { name: 'Play slideshow' }).click()
  await expect(cover).toHaveAttribute('data-rotating', 'true')
})

test('reduced motion keeps localized introductions still without disabling their controls', async ({
  page,
}) => {
  await gallery(page)
  await page.setViewportSize({ width: 320, height: 690 })
  for (const [url, label] of [
    ['/fr/', 'Lancer le diaporama'],
    ['/en/?locale=ar', 'تشغيل عرض الشرائح'],
  ]) {
    await page.goto(url)
    await expect(page.locator('#front')).toHaveAttribute('data-hydrated', 'true')
    await expect(page.locator('.fr-cover')).toHaveAttribute('data-rotating', 'false')
    await expect(page.getByRole('button', { name: label })).toBeVisible()
    await page.locator('.fr-switch button').last().click()
    await expect(page.locator('.fr-cover .fr-explore')).toHaveAttribute('href', /services\/identity\//)
    const selected = page.locator('.fr-pager button[aria-pressed="true"]')
    await selected.press(url.includes('locale=ar') ? 'ArrowLeft' : 'ArrowRight')
    await expect(page.locator('.fr-cover .fr-explore')).toHaveAttribute('href', /services\/technology\//)
    await expect(selected).toBeFocused()
    expect(await page.locator('.fr-controls').evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(
      true,
    )
  }
})

test('the full-width film respects reduced motion and can play and pause', async ({ page }) => {
  await page.goto('/en/')
  const film = page.locator('.fr-film video')
  await expect(page.locator('#front[data-hydrated]')).toHaveCount(1)
  await expect(film).toHaveJSProperty('paused', true)
  await expect(film).toHaveJSProperty('loop', true)
  await expect(film).toHaveAttribute('poster', '/images/elcomware-film.webp')
  expect(
    await film.evaluate((v) =>
      Math.abs(v.getBoundingClientRect().width - document.documentElement.clientWidth),
    ),
  ).toBeLessThan(2)
  await page.getByRole('button', { name: 'Play film' }).click()
  await expect.poll(() => film.evaluate((v) => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Pause film' }).click()
  await expect(film).toHaveJSProperty('paused', true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(film).toHaveJSProperty('paused', false)
})
