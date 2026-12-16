import { expect, test } from '@playwright/test'

test('mobile phase shortcuts lead to the intended tools and to real offer cards', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  for (const [service, slug] of [
    ['identity', 'discover'],
    ['technology', 'develop'],
    ['environment', 'deploy'],
  ]) {
    await page.goto('/fr/services/' + service + '/')
    const main = page.locator('main')
    await expect(main.locator('[data-free-tool]')).toHaveAttribute('href', '/fr/' + slug + '/')
    const jumps = main.locator('.jump-offers a')
    await expect(jumps).toHaveCount(3)
    const href = await jumps.last().getAttribute('href')
    expect(href).toMatch(/^#offer-/)
    await jumps.last().click()
    await expect(main.locator('[data-package]:target h3')).toHaveText(
      await jumps.last().locator('[data-jump-title]').innerText(),
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
  }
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
