import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('workflow edits, optional offers, editable download and private handoff', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/en/develop/')
  await page.locator('#st-sample').click()
  const steps = page.locator('.st-step')
  await expect(steps).toHaveCount(3)
  await steps.nth(1).locator('[data-move="-1"]').click()
  await expect(steps.first().locator('input[name=task]')).toHaveValue('Review the supporting documents')
  await steps.first().locator('input[name=owner]').fill('Demo reviewer')
  await expect(page.locator('#st-items li').first()).toContainText('Demo reviewer')
  await page.locator('#st-add').click()
  await expect(steps).toHaveCount(4)
  await steps.last().locator('[data-delete]').click()
  await expect(page.locator('.st-result [data-money]')).toHaveCount(0)
  await page.locator('#st-services summary').click()
  await page.locator('#st-catalog [value=offer-technology]').uncheck()
  await expect(page.locator('[data-together]')).toBeVisible()
  await expect(
    page.locator('#st-catalog a[href="/en/services/technology/#offer-software"]'),
  ).toHaveAttribute('target', '_blank')
  await expect(page.locator('#st-total')).toHaveAttribute('data-money', '1250000')
  await expect(page.locator('#st-quote')).toHaveAttribute('href', /offers=offer-software$/)
  const pending = page.waitForEvent('download')
  await page.locator('#st-download').click()
  const text = await readFile(await (await pending).path(), 'utf8')
  expect(text).toContain('Demo reviewer')
  expect(text).toContain('Name a backup reviewer.')
  expect(text.indexOf('Review the supporting documents')).toBeLessThan(
    text.indexOf('Receive an application'),
  )
  await page.locator('#st-brief').click()
  await expect(page.locator('#objective')).toHaveValue(/Demo reviewer/)
  await expect(page.locator('#brief-items > div')).toHaveCount(1)
  await expect(page.locator('#goal')).toHaveValue('upgrade')
  expect(page.url()).not.toMatch(/discovery-|reviewer/)
  expect(await page.evaluate(() => sessionStorage.getItem('ew-discovery-brief'))).toBeNull()
})

test('launch checks follow the selected environment on mobile with translated print and download options', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  for (const [route, title, language] of [
    ['/fr/deploy/', 'Vérification avant lancement', 'fr'],
    ['/en/deploy/?locale=ar', 'فحص الجاهزية للإطلاق', 'ar'],
  ]) {
    await page.goto(route)
    await expect(page.locator('.stage-tool h1')).toHaveText(title)
    await expect(page.locator('.stage-tool a[download]')).toHaveAttribute(
      'href',
      '/downloads/launch-check-' + language + '.pdf',
    )
    await page.locator('[name=target][value=space]').check()
    const boxes = page.locator('.st-checks:not([hidden]) input')
    await expect(boxes).toHaveCount(9)
    await expect(page.locator('.st-result [data-money]')).toHaveCount(0)
    await page.locator('#st-services summary').click()
    await expect(page.locator('#st-quote')).toHaveAttribute('href', /offer-environment/)
    await boxes.first().check()
    await expect(page.locator('#st-items li')).toHaveCount(8)
    for (const check of (await boxes.all()).slice(1)) await check.check()
    await expect(page.locator('#st-value')).toHaveAttribute('data-percent', '1')
    await expect(page.locator('#st-empty')).toBeVisible()
    await expect(page.locator('#st-catalog input')).toHaveCount(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.st-print-copy')).toBeVisible()
    await expect(page.locator('.st-print-copy')).toContainText(
      language === 'fr' ? 'Votre plan de passation' : 'خطة التسليم',
    )
    await page.emulateMedia({ media: 'screen' })
  }
})

test('a visitor can compare options, then start a brief with just the workflow', async ({ page }) => {
  await page.goto('/en/develop/')
  await page.locator('#st-sample').click()
  const disclosure = page.locator('#st-services summary')
  await disclosure.press('Enter')
  await expect(page.locator('#st-catalog input')).toHaveCount(2)
  await disclosure.press('Enter')
  await expect(page.locator('.st-result [data-money]')).toHaveCount(0)
  await expect(page.locator('#st-brief')).toHaveAccessibleName('Use this plan in my brief')
  await page.locator('#st-brief').click()
  await expect(page.locator('#objective')).toHaveValue(/Receive an application/)
  await expect(page.locator('#brief-items > div')).toHaveCount(0)
  expect(page.url()).not.toContain('offers=')
})
