import { teamHeaders } from './demo'
import { signIn } from './demo'
import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { pageHref, layouts, block } from '../src/site/pages'
import { validPages, publicPages } from '../scripts/valid-pages.mjs'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('page links, layout validation and hidden content projection', () => {
  expect(pageHref('/en/contact/?service=identity', 'fr')).toBe('/fr/contact/?service=identity')
  const page = layouts()[0]
  const card = block('text')
  page.blocks.push(card)
  const config = { items: [page] }
  for (const url of [
    'javascript:alert(1)',
    'data:text/plain,123',
    '//example.org/',
    'https://fake@example.org/',
    '/fr/../api/state',
  ]) {
    expect(pageHref(url, 'en')).toBe('')
    card.href = url
    expect(validPages(config)).toBe(false)
  }
  card.href = '/en/about/'
  card.visible = false
  card.en.text = 'A hidden announcement'
  page.blocks[0].visible = false
  page.blocks[0].en.title = 'A hidden hero'
  expect(validPages(config)).toBe(true)
  expect(JSON.stringify(publicPages(config))).not.toContain('A hidden')
})
async function latest(request: APIRequestContext) {
  const response = await request.get('/api/state', { headers: await teamHeaders(request) })
  expect(response.ok()).toBeTruthy()
  return response.json()
}
async function save(page: Page, action: string) {
  const result = page.waitForResponse(
    (r) => r.url().endsWith('/api/state') && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: action, exact: true }).click()
  expect((await result).ok()).toBeTruthy()
}

test('publish a bilingual custom page, preview before release, then take it offline', async ({
  page,
  request,
}) => {
  const original = (await latest(request)).state.pages
  const slug = 'workshop-' + randomUUID().slice(0, 8)
  const builder = page.getByRole('region', { name: 'Page builder' })
  const click = (name: string) => builder.getByRole('button', { name, exact: true }).click()
  try {
    await page.goto('/office/#pages')
    await click('New page')
    const modal = page.getByRole('dialog', { name: 'New page' })
    await modal.getByLabel('Page title').fill('Welcome workshop')
    await modal.getByLabel('French title').fill('Atelier de bienvenue')
    await modal.getByLabel('Web address').fill(slug)
    await save(page, 'Create draft')
    await expect(builder.locator('.pg-path')).toContainText(slug)
    await builder.getByLabel('Heading', { exact: true }).fill('Choose your session')
    await builder.getByLabel('Body text').fill('Open to new staff.\n\n- Mornings\n- Afternoons')
    await builder.getByLabel('Button label').fill('Get in touch')
    await builder.getByLabel('Button link').fill('/en/contact/')
    await click('Design & icons')
    await builder.getByTitle('Use calendar icon').click()
    await builder.getByLabel('Pattern').selectOption('dots')
    await click('Content')
    await click('Français')
    await builder.getByLabel('Heading', { exact: true }).fill('Choisissez votre séance')
    await click('Preview')
    const preview = page.frameLocator('iframe[title="Website draft"]')
    await expect(preview.locator('main h2')).toHaveText('Choisissez votre séance')
    await click('Mobile')
    await expect(preview.locator('main a')).toHaveAttribute('href', '/fr/contact/')
    await click('Close dialog')
    await save(page, 'Save draft')
    expect(await (await request.get('/api/public')).text()).not.toContain(slug)
    await page.reload()
    await expect(builder.getByLabel('Heading', { exact: true })).toHaveValue('Choose your session')
    await save(page, 'Publish')
    const edit = page.url()
    await page.goto('/fr/page/?slug=' + slug)
    await expect(page.locator('main h1')).toHaveText('Atelier de bienvenue')
    await expect(page.locator('main h2')).toHaveText('Choisissez votre séance')
    await expect(page.locator('main .pbx-label svg')).toBeVisible()
    await expect(page.locator('main [data-pattern=dots] li')).toHaveCount(2)
    await page.goto(edit)
    await click('Unpublish')
    await save(page, 'Confirm unpublish')
    expect(await (await request.get('/api/public')).text()).not.toContain(slug)
  } finally {
    const data = await latest(request)
    data.state.pages = original
    expect(
      (await request.put('/api/state', { headers: await teamHeaders(request), data })).ok(),
    ).toBeTruthy()
  }
})

test('reorder and hide existing home sections, preserving carousel controls on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto('/office/#pages')
  const builder = page.getByRole('region', { name: 'Page builder' })
  await builder.getByTitle('Hide Service shortcuts').click()
  await builder.getByTitle('Move Our services up').click()
  await builder.getByRole('button', { name: 'Edit Our services' }).click()
  await builder.getByLabel('Heading', { exact: true }).fill('Build together')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await builder.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = page.frameLocator('iframe[title="Website draft"]')
  await expect(preview.locator('#services h2').first()).toHaveText('Build together')
  await expect(preview.locator('.fr-band')).toBeHidden()
  await expect(preview.locator('#services + #story')).toHaveCount(1)
  const h1 = preview.locator('.fr-cover h1')
  const first = await h1.textContent()
  await preview.locator('.fr-switch button').last().click()
  await expect(h1).not.toHaveText(first!)
})
