import { expect, test } from '@playwright/test'

test('the studio carousel supports both directions and passes the right service', async ({ page }) => {
  await page.goto('/en/concepts/studio/')
  await page.locator('[data-step="-1"]').click()
  await expect(page.locator('[data-index]')).toHaveText('04')
  await page.locator('[data-step="1"]').click()
  await expect(page.locator('[data-index]')).toHaveText('01')
  await page.locator('[data-slide="2"]').click()
  await expect(page.locator('[data-more]')).toHaveAttribute('href', '/en/services/technology/')
  await page.locator('[data-brief]').click()
  await expect(page.locator('#service')).toHaveValue('technology')
})

test('school launch from the homepage to a locally validated English brief', async ({ page }) => {
  await page.goto('/en/')
  await page.locator('#services a[href="/en/services/identity/"]').click()
  await page.locator('main a[href="/en/work/school/"]').click()
  await page.locator('main a[href*="contact/?service=identity"]').first().click()
  await expect(page.locator('#service')).toHaveValue('identity')
  await page.locator('#goal').selectOption('launch')
  await page
    .locator('#objective')
    .fill('Make the dates consistent in our admissions pack and on our site.')
  await page.locator('#timeframe').selectOption('quarter')
  await page.locator('#name').fill('Example School')
  await page.locator('#brief-submit').click()
  await expect(page.locator('#contact-detail')).toBeFocused()
  await page.locator('#contact-detail').fill('demo@example.org')
  await page.locator('#brief-submit').click()
  await expect(page.locator('#brief-success')).toBeVisible()
})

test('French NGO journey preserves language, project and active filter on return', async ({ page }) => {
  await page.goto('/fr/')
  await page
    .locator('#services article')
    .filter({ has: page.locator('a[href="/fr/services/technology/"]') })
    .getByRole('button')
    .click()
  await page.locator('#services a[href="/fr/services/technology/"]').click()
  await page.locator('main a[href="/fr/work/ngo/"]').click()
  await page.locator('[data-locale-picker] summary').click()
  await page.locator('a[hreflang=en]').click()
  await expect(page).toHaveURL('/en/work/ngo/')
  await page.locator('[data-locale-picker] summary').click()
  await page.locator('a[hreflang=fr]').click()
  await page.locator('[data-return-work]').click()
  await page.locator('[data-filter=technology]').click()
  await page.locator('[data-project=ngo]').click()
  await page.locator('[data-return-work]').click()
  await expect(page.locator('[data-filter=technology]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-project=ngo]').click()
  await page.locator('main a[href*="contact/?service=technology"]').first().click()
  await expect(page.locator('#service')).toHaveValue('technology')
  await page.locator('#goal').selectOption('upgrade')
  await page.locator('#objective').fill('Confirmer la réception des demandes de subvention.')
  await page.locator('#timeframe').selectOption('flexible')
  await page.locator('#name').fill('Exemple ONG')
  await page.locator('#contact-detail').fill('fiction@example.org')
  await page.locator('#simulate-error').check()
  await page.locator('#brief-submit').click()
  await expect(page.locator('#brief-error')).toBeVisible()
  await page.locator('#brief-submit').click()
  await expect(page.locator('#brief-success')).toBeVisible()
})

test('guides can recover from a search without results', async ({ page }) => {
  await page.goto('/fr/insights/')
  await page.locator('#find-guide').fill('zzz-aucun-resultat')
  await expect(page.locator('[data-empty]')).toBeVisible()
  await page.locator('[data-clear]').click()
  await expect(page.locator('[data-article]:visible')).toHaveCount(3)
})

test('missing pages offer a bilingual way back', async ({ page }) => {
  const res = await page.goto('/fr/unknown/')
  expect(res?.status()).toBe(404)
  await page.locator('main a[href="/fr/"]').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
})

test('no JavaScript leaves readable navigation and a static hero', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 390, height: 844 },
  })
  const page = await context.newPage()
  await page.goto('/en/')
  await expect(page.locator('main h1')).toContainText('Work should fit people')
  await expect(page.locator('[data-step="1"]')).toBeHidden()
  await page.locator('#mobile-nav a.btn[href="/en/contact/"]').click()
  await expect(page.locator('#brief-submit')).toBeDisabled()
  await context.close()
})

test('the chosen institutional need follows the language switch', async ({ page }) => {
  await page.goto('/en/concepts/institution/')
  await page.locator('[data-goal="upgrade"]').click()
  await page.locator('[data-locale-picker] summary').click()
  await page.locator('a[hreflang=fr]').click()
  await expect(page.locator('[data-goal="upgrade"]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#needs-link').click()
  await expect(page.locator('#goal')).toHaveValue('upgrade')
})
