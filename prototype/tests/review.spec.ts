import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

// Opt in with REVIEW_SHOTS=1. Routine test runs never rewrite review material.
const directory = fileURLToPath(new URL('../../docs/review/', import.meta.url))
const heights = { 360: 800, 390: 844, 768: 1024, 1440: 900 }
for (const concept of ['studio', 'work', 'institution', 'home']) {
  const widths: (keyof typeof heights)[] = concept === 'home' ? [360, 768] : [390, 1440]
  for (const width of widths) {
    test(`capture ${concept} at ${width}px`, async ({ page }) => {
      await mkdir(directory, { recursive: true })
      await page.setViewportSize({ width, height: heights[width] })
      await page.goto(concept === 'home' ? '/en/' : `/en/concepts/${concept}/`)
      await expect(page.locator('main h1')).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter((image) => {
              const rect = image.getBoundingClientRect()
              return rect.height && rect.top < innerHeight && rect.bottom > 0
            })
            .map((image) => image.decode()),
        )
      })
      await page.screenshot({
        path: `${directory}/${concept}-${width}.jpg`,
        type: 'jpeg',
        quality: 92,
        animations: 'disabled',
        fullPage: false,
      })
    })
  }
}

// Pre-approval WordPress reference images. The brief uses only synthetic test data.
for (const width of [360, 768, 1440] as const) {
  test('capture handoff examples at ' + width + 'px', async ({ page }) => {
    await mkdir(directory, { recursive: true })
    await page.setViewportSize({ width, height: heights[width] })
    const capture = async (name: string) => {
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter((i) => i.getBoundingClientRect().width)
            .map((i) => {
              i.loading = 'eager'
              return i.decode()
            }),
        )
      })
      await page.screenshot({
        path: directory + '/' + name + '-' + width + '.jpg',
        type: 'jpeg',
        quality: 82,
        animations: 'disabled',
        fullPage: true,
      })
    }
    await page.goto('/fr/services/environment/')
    await capture('fr-service')
    await page.locator('#theme').click()
    await page.goto('/fr/work/?service=technology')
    await expect(page.locator('[data-project=school]')).toBeHidden()
    await capture('fr-work-dark')
    await page.locator('[data-project=ngo]').click()
    await capture('fr-project-dark')
    await page.locator('#theme').click()
    await page.goto('/en/insights/handoffs/')
    await capture('en-article')
    await page.goto('/fr/contact/?goal=upgrade&service=technology')
    await page.locator('#objective').fill('Simplifier le suivi des demandes.')
    await page.locator('#timeframe').selectOption('flexible')
    await page.locator('#name').fill('Test fictif')
    await page.locator('#contact-detail').fill('demo@example.org')
    await page.locator('#simulate-error').check()
    await page.locator('#brief-submit').click()
    await expect(page.locator('#brief-error')).toBeVisible()
    await capture('fr-retry')
    await page.locator('#brief-submit').click()
    await expect(page.locator('#brief-success')).toBeVisible()
    await capture('fr-success')
  })
}
