import { expect, test } from '@playwright/test'

test('small screens show each offer once, with the scope and price behind its own disclosure', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  for (const [service, slug] of [
    ['identity', 'discover'],
    ['technology', 'develop'],
    ['environment', 'deploy'],
  ]) {
    await page.goto('/fr/services/' + service + '/')
    const main = page.locator('main')
    await expect(main.locator('[data-free-tool]')).toHaveAttribute('href', '/fr/' + slug + '/')
    const offers = main.locator('[data-package]')
    await expect(offers).toHaveCount(3)
    await expect(main.locator('[data-money]:visible')).toHaveCount(0)
    for (const offer of await offers.all()) {
      const control = offer.locator(':scope > summary')
      await control.click()
      await expect(offer.locator('[data-money]')).toBeVisible()
      await expect(main.locator('[data-money]:visible')).toHaveCount(1)
      await expect(offer.locator('.offer-scope dd:visible')).toHaveCount(3)
      await expect(offer.locator('.offer-scope dt')).toHaveText([
        'Avant de commencer',
        'Ce que vous recevez',
        'Après la livraison',
      ])
      await offer.locator('.inclusions summary').click()
      await expect(offer.locator('[data-inclusions] li').first()).toBeVisible()
      await expect(offer.locator('.btn')).toHaveAttribute(
        'href',
        '/fr/contact/?service=' + service + '&offers=' + (await offer.getAttribute('id')),
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1)
      await control.press('Enter')
      await expect(offer.locator('[data-money]')).toBeHidden()
    }
  }
})

test('the service catalogue and ordinary detail visits have no visible prices, and explicit deep links follow history', async ({
  page,
}) => {
  await page.goto('/en/services/')
  await expect(page.locator('main [data-money]')).toHaveCount(0)
  await page.locator('main a[href="/en/services/technology/"]').click()
  const website = page.locator('#offer-technology')
  const software = page.locator('#offer-software')
  await expect(page.locator('main [data-money]:visible')).toHaveCount(0)
  await page.goto('/en/services/technology/#offer-technology')
  await expect(website.locator('[data-money]')).toBeVisible()
  await page.goto('/en/services/technology/#offer-software')
  await expect(software.locator('[data-money]')).toBeVisible()
  await expect(website.locator('[data-money]')).toBeHidden()
  await page.goBack()
  await expect(website.locator('[data-money]')).toBeVisible()
  await expect(software.locator('[data-money]')).toBeHidden()
  await website.locator(':scope > summary').click()
  await expect(website.locator('[data-money]')).toBeHidden()
  await expect(page).toHaveURL('/en/services/technology/')
  await page.goto('/en/services/technology/#offer-technology')
  await expect(website.locator('[data-money]')).toBeVisible()
})

test('new and edited CMS offers use their own scope without inheriting the first offer', async ({
  page,
}) => {
  await page.route('**/api/public', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    const original = json.entries.find((entry: { id: string }) => entry.id === 'offer-identity')
    original.published.en.before = 'Show us your current letterhead.'
    json.entries.push({
      ...original,
      id: 'offer-new',
      published: {
        ...original.published,
        en: { title: 'A new workshop', summary: 'Join us for a test.', body: 'A workshop and notes' },
      },
    })
    await route.fulfill({ response, json })
  })
  await page.goto('/en/services/identity/#offer-new')
  const custom = page.locator('#offer-new')
  await expect(custom.locator('[data-inclusions]')).toBeVisible()
  await expect(custom.locator('[data-inclusions]')).toHaveText('A workshop and notes')
  await expect(custom.locator('.offer-scope dd')).toHaveText(['', '', ''])
  await page.goto('/en/services/identity/#offer-identity')
  await expect(page.locator('#offer-identity [data-scope-field="before"] dd')).toHaveText(
    'Show us your current letterhead.',
  )
})

test('translated launch support is available directly, without a prerequisite service', async ({
  page,
}) => {
  await page.goto('/en/services/environment/?locale=ar#offer-training')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  const training = page.locator('#offer-training')
  await expect(training.locator('[data-money]')).toBeVisible()
  await expect(training.locator('[data-scope-field="after"] dd')).toContainText(/أسبوعين/)
  await expect(training.locator('a.btn')).toHaveAttribute('href', /offers=offer-training/)
})

test('journal exercises link to the matching download and planning tool', async ({ page }) => {
  for (const [article, file, tool] of [
    ['handoffs', 'workflow-plan', 'develop'],
    ['shared-desk', 'launch-check', 'deploy'],
  ]) {
    await page.goto('/en/insights/' + article + '/')
    const resources = page.locator('.related-resources')
    await expect(resources.locator('a[download]')).toHaveAttribute(
      'href',
      '/downloads/' + file + '-en.pdf',
    )
    await expect(resources.locator('[data-free-tool]')).toHaveAttribute('href', '/en/' + tool + '/')
  }
})
