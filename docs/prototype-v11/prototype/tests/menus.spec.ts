import { teamHeaders } from './demo'
import { signIn } from './demo'
import { expect, test } from '@playwright/test'
import { menuHref } from '../src/site/menus'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('language-aware menu paths reject unsafe and malformed destinations', () => {
  expect(menuHref('/en/services/identity/#offer-identity', 'fr')).toBe(
    '/fr/services/identity/#offer-identity',
  )
  expect(menuHref('/fr/page/?slug=sample', 'en')).toBe('/en/page/?slug=sample')
  expect(menuHref('/office/#portal', 'fr')).toBe('/office/#portal')
  expect(menuHref('https://example.org/en/studio', 'fr')).toBe('https://example.org/en/studio')
  for (const target of [
    'javascript:alert(1)',
    'data:text/plain,test',
    '/en/../office/',
    '//example.org/',
    '/en/\\example.org',
    'https://name@example.org',
  ]) {
    expect(menuHref(target, 'en')).toBe('#')
  }
})

test('header, footer and icons publish together without exposing drafts', async ({ page, request }) => {
  const headers = await teamHeaders(request)
  async function read() {
    const response = await request.get('/api/state', { headers })
    expect(response.ok()).toBeTruthy()
    return response.json()
  }
  const before = (await read()).state.menus
  const builder = page.getByRole('region', { name: 'Menu builder' })
  const click = (name: string) => builder.getByRole('button', { name, exact: true }).click()
  const tree = builder.getByRole('group', { name: 'Menu structure' })
  async function save(action: string) {
    const result = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/api/state'),
    )
    await click(action)
    expect((await result).ok()).toBeTruthy()
  }
  try {
    await page.goto('/office/#menus')
    await tree.getByRole('button', { name: 'Visual identity', exact: true }).click()
    await builder.getByLabel('Label', { exact: true }).fill('Our visual language')
    await click('heart icon')
    await click('Move up')
    await click('French')
    await builder.getByLabel('Label', { exact: true }).fill('Notre langage visuel')
    await click('English')
    await click('Footer')
    await builder.getByLabel('Studio statement').fill('Work that fits your team.')
    await click('Services')
    await click('Add link')
    await builder.getByLabel('Destination', { exact: true }).selectOption('/en/privacy/')
    await builder.getByLabel('Label', { exact: true }).fill('Privacy information')
    await click('Preview')
    await expect(builder.getByRole('region', { name: 'Menu preview' })).toContainText(
      'Privacy information',
    )
    await save('Save draft')
    const result = await (await request.get('/api/public')).text()
    expect(result).not.toContain('Our visual language')
    expect(result).not.toContain('Work that fits your team.')
    await page.reload()
    await expect(tree.getByRole('button', { name: 'Our visual language' })).toBeVisible()
    await save('Publish')
    await page.goto('/en/')
    await expect(page.locator('footer')).toContainText('Work that fits your team.')
    await expect(
      page.locator('footer').getByRole('link', { name: 'Privacy information' }),
    ).toHaveAttribute('href', '/en/privacy/')
    const service = page.locator('.primary [data-group="services"]')
    await service.locator('summary').click()
    await expect(service.locator('[data-nav-id]').nth(1)).toContainText('Our visual language')
    await page.goto('/fr/')
    await expect(service).toContainText('Notre langage visuel')
    await service.locator('summary').click()
    await expect(service.getByRole('link', { name: /Notre langage visuel/ })).toHaveAttribute(
      'href',
      '/fr/services/identity/#offer-identity',
    )
  } finally {
    const data = await read()
    data.state.menus = before
    expect((await request.put('/api/state', { headers, data })).ok()).toBeTruthy()
  }
})

test('menu structure can be extended, hidden, deleted and restored on a small screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 370, height: 780 })
  await page.goto('/office/#menus')
  const builder = page.getByRole('region', { name: 'Menu builder' })
  const click = (name: string) => builder.getByRole('button', { name, exact: true }).click()
  await click('Add menu')
  await click('Add column')
  await click('Add link')
  await click('Visible')
  await click('Preview')
  await expect(builder.getByRole('region', { name: 'Menu preview' })).toContainText('New menu')
  await click('New menu')
  await expect(builder.getByRole('region', { name: 'Menu preview' })).not.toContainText('New link')
  await click('Edit menus')
  await click('Delete link')
  await click('Confirm delete')
  await expect(builder.getByRole('button', { name: 'New link', exact: true })).toHaveCount(0)
  await click('Discard edits')
  await click('Discard changes')
  await expect(builder.getByRole('button', { name: 'New menu', exact: true })).toHaveCount(0)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
})
