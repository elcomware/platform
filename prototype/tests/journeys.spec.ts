import { expect, test, type Page } from '@playwright/test'
import { editorial } from '../src/data/editorial'

async function checkWidth(page: Page, path: string) {
  await expect(page.locator('main h1')).toBeVisible()
  const overflow = await page.evaluate(async () => {
    await document.fonts.ready
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
  expect(overflow, `Horizontal overflow on ${path}`).toBeLessThanOrEqual(1)
}

test('keyboard users can skip navigation and move directly to main content', async ({ page }) => {
  await page.goto('/en/')
  await page.keyboard.press('Tab')
  const skip = page.locator('a:focus')
  await expect(skip).toHaveAttribute('href', /^#.+/)
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

test('the theme starts light even on dark devices and remembers an explicit switch', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => localStorage.setItem('ew-theme', 'dark'))
  await page.goto('/en/')
  const root = page.locator('html')
  const theme = page.locator('#theme')
  await expect(root).toHaveAttribute('data-theme', 'light')
  await theme.click()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await page.goto('/office/#portal')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await page.goto('/en/')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await theme.click()
  await expect(root).toHaveAttribute('data-theme', 'light')
})

test('language links preserve the project in both directions', async ({ page }) => {
  await page.goto('/en/work/ngo/')
  for (const lang of ['fr', 'en'] as const) {
    await page.locator('[data-locale-picker] summary').click()
    await page.locator(`a[hreflang="${lang}"]:visible`).first().click()
    await expect(page).toHaveURL(`/${lang}/work/ngo/`)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    const project = editorial[lang].work.find((project) => project.id === 'ngo')!
    await expect(page.locator('main h1')).toContainText(project.title)
  }
})

test('mobile menu opens and closes from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/fr/')
  const toggle = page.locator('#menu-toggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  const menu = page.locator('#' + (await toggle.getAttribute('aria-controls')))
  await expect(menu).toBeHidden()
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(menu).toBeVisible()
  await checkWidth(page, 'expanded menu')
  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeHidden()
})

for (const lang of ['en', 'fr'] as const) {
  test(`${lang} service details show the offer and preselect it in the brief`, async ({ page }) => {
    for (const service of editorial[lang].services) {
      await page.goto(`/${lang}/services/`)
      await page.locator(`main a[href="/${lang}/services/${service.id}/"]`).first().click()
      await expect(page.locator('main h1')).toContainText(service.title)
      for (const item of service.deliverables) await expect(page.locator('main')).toContainText(item)
      await page.locator(`main a[href*="service=${service.id}"]`).first().click()
      await expect(page.locator('#service')).toHaveValue(service.id)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
    }
  })

  test(`${lang} work filters and school detail`, async ({ page }) => {
    await page.goto(`/${lang}/work/`)
    const school = page.locator('[data-project="school"]')
    const ngo = page.locator('[data-project="ngo"]')
    await expect(ngo).toBeVisible()
    await page.locator('button[data-filter="identity"]').click()
    await expect(school).toBeVisible()
    await expect(ngo).toBeHidden()
    await page.locator('button[data-filter="all"]').click()
    await expect(ngo).toBeVisible()
    await page.locator(`main a[href="/${lang}/work/school/"]`).first().click()
    await expect(page).toHaveURL(`/${lang}/work/school/`)
    await expect(page.locator('main h1')).toContainText(
      editorial[lang].work.find((p) => p.id === 'school')!.title,
    )
  })

  test(`${lang} institution goal carries through to the brief`, async ({ page }) => {
    await page.goto(`/${lang}/concepts/institution/`)
    await page.locator('[data-goal="upgrade"]').click()
    await expect(page.locator('#needs-link')).toHaveAttribute('href', /[?&]goal=upgrade(?:&|$)/)
    await page.locator('#needs-link').click()
    await expect(page.locator('#goal')).toHaveValue('upgrade')
  })
}

for (const width of [320, 360, 390, 768, 1440]) {
  test(`English and French layouts fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    for (const lang of ['en', 'fr']) {
      for (const route of [
        '',
        'concepts/studio/',
        'concepts/work/',
        'concepts/institution/',
        'services/environment/',
        'work/',
        'insights/brand-guide/',
        'contact/',
      ]) {
        const url = `/${lang}/${route}`
        await page.goto(url)
        await checkWidth(page, url)
      }
    }
  })
}

test('low bandwidth with images blocked still permits an enquiry', async ({ page }) => {
  let blocked = 0
  await page.route('**/*', (route) => {
    if (route.request().resourceType() === 'image') {
      blocked++
      return route.abort()
    }
    return route.continue()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/')
  await checkWidth(page, '/en/')
  expect(blocked).toBeGreaterThan(0)
  await page.locator('main a[href^="/en/contact/"]').first().click()
  await expect(page.locator('#brief-submit')).toBeEnabled()
  await page.locator('#brief-submit').click()
  await expect(page.locator('#brief-form [aria-invalid="true"]').first()).toBeVisible()
})
