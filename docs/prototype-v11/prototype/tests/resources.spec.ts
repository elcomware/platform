import { expect, test } from '@playwright/test'
import { signIn } from './demo'
import { downloads, downloadPath, localDownload } from '../src/site/resources'
import { layouts, block } from '../src/site/pages'
import { validPages } from '../scripts/valid-pages.mjs'

test('publication links follow locale only for bundled assets', async () => {
  const path = '/downloads/letterhead-guide-en.pdf'
  expect(localDownload(path, 'ar-EG', 'en')).toBe('/downloads/letterhead-guide-ar.pdf')
  expect(localDownload(path, 'fr-TG', 'fr')).toBe('/downloads/letterhead-guide-fr.pdf')
  expect(localDownload(path, 'pt-BR', 'en')).toBe(path)
  const external = 'https://example.org' + path
  expect(localDownload(external, 'fr-FR', 'fr')).toBe(external)
  const page = layouts().find((layout) => layout.id === 'resources')!
  const item = block('download')
  page.blocks.push(item)
  for (const url of [path, external]) {
    item.href = url
    expect(validPages({ items: [page] })).toBe(true)
  }
  for (const url of [
    '/api/state',
    'javascript:void(0)',
    '//example.org/guide.pdf',
    '/downloads/../api/state',
  ]) {
    item.href = url
    expect(validPages({ items: [page] })).toBe(false)
  }
})

test('journal posts link to a dedicated publication library with working documents in each language', async ({
  page,
  request,
}) => {
  for (const lang of ['en', 'fr', 'ar']) {
    const root = lang === 'fr' ? '/fr/' : '/en/'
    await page.setViewportSize({ width: lang === 'en' ? 1366 : 320, height: 900 })
    await page.goto(root + 'insights/' + (lang === 'ar' ? '?locale=ar' : ''))
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await page.locator('[data-article="brand-guide"]').click()
    await expect(page.locator('.related-resources a[download]')).toHaveCount(2)
    await expect(page.locator('.related-resources a[download]').first()).toHaveAttribute(
      'href',
      downloadPath(downloads[1], lang),
    )
    await page.locator('.related-resources a[href*="/resources/"]').click()
    await expect(page.locator('.resource-library h1')).toBeVisible()
    for (const file of downloads) {
      const url = downloadPath(file, lang)
      const link = page.locator('.resource-library a[download][href="' + url + '"]')
      await expect(link).toHaveCount(1)
      await expect(
        page.locator('.resource-library img[src="' + downloadPath(file, lang, true) + '"]'),
      ).toHaveCount(1)
      const response = await request.get(url)
      expect(response.ok()).toBeTruthy()
      const bytes = await response.body()
      expect(bytes.subarray(0, 2).toString()).toBe(file.format === 'pdf' ? '%P' : 'PK')
    }
    for (const path of ['discover', 'develop', 'deploy', 'letterhead']) {
      const selector = 'a[href*="/' + path + '/"]'
      await expect(page.locator('.resource-library #tools ' + selector)).toBeVisible()
      await expect(page.locator('.resource-library .resource ' + selector)).toHaveCount(1)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
  }
})

test('editors can attach a translated template in a journal page draft', async ({ page }) => {
  await signIn(page)
  await page.goto('/office/#pages/insights-brand-guide')
  const builder = page.getByRole('region', { name: 'Page builder' })
  await builder.getByRole('button', { name: 'Add publication or template' }).click()
  await builder.getByRole('combobox', { name: 'Document', exact: true }).selectOption('identity-profile')
  await builder.getByRole('button', { name: 'Français', exact: true }).click()
  await expect(builder.getByLabel('Heading', { exact: true })).toHaveValue(downloads[2].fr.title)
  await builder.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = page.frameLocator('iframe[title="Website draft"]')
  await expect(preview.locator('[data-kind="download"] a[download]')).toHaveAttribute(
    'href',
    '/downloads/identity-profile-fr.docx',
  )
})
