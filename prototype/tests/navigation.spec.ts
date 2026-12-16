import { signIn } from './demo'
import { expect, test } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('services menu groups offers and products without prices and preserves keyboard focus', async ({
  page,
}) => {
  await page.goto('/en/')
  const nav = page.locator('.mast .primary')
  const services = nav.locator('summary').filter({ hasText: 'Our services' })
  await services.click()
  await expect(nav.getByText('BookSmith', { exact: true })).toBeVisible()
  await expect(nav.locator('[data-group=services] .nav-heading')).toHaveCount(4)
  await expect(nav.locator('[data-group=services] a[href*="#offer-"]')).toHaveCount(9)
  await expect(page.locator('header.mast')).not.toContainText(/FCFA|XOF|₣/)
  await expect(nav.locator('[data-group=services] .nav-heading')).toContainText([
    'Brand & identity',
    'Websites, software & spaces',
    'Installation & training',
    'products',
  ])
  await expect(nav.getByText('Sectors', { exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(services).toBeFocused()
  await expect(nav.getByText('BookSmith', { exact: true })).toBeHidden()
  await services.press('Enter')
  await nav.locator('a[href="/en/products/#studiora"]').click()
  await expect(page.locator('#studiora')).toBeInViewport()
})
test('mobile French submenus lead to a service with its price and matching brief', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/fr/')
  const nav = page.locator('#mobile-nav')
  await page.locator('#menu-toggle').click()
  await nav.locator('summary').filter({ hasText: 'Nos projets' }).click()
  await nav.locator('summary').filter({ hasText: 'Nos services' }).click()
  await expect(nav.locator('details[open]')).toHaveCount(1)
  const offer = nav.locator('[data-nav-id="websites"]')
  await expect(offer).toBeVisible()
  await offer.click()
  await expect(page).toHaveURL('/fr/services/technology/#offer-technology')
  await expect(page.locator('#offer-technology [data-money]')).toBeVisible()
  await expect(page.locator('#offer-technology')).toContainText(/FCFA|XOF|F\s*CFA/)
  await page.locator('#offer-technology a[href*="offers="]').click()
  await expect(page.locator('#service')).toHaveValue('technology')
})

test('staff navigation opens only the selected group and follows the destination', async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 870 })
  await page.goto('/office/')
  const sidebar = page.getByRole('navigation', { name: 'Workspace navigation' })
  await sidebar.getByRole('button', { name: 'Publishing' }).click()
  await expect(sidebar.getByRole('link', { name: 'Sprint board' })).toBeHidden()
  await sidebar.getByRole('link', { name: 'Website CMS' }).click()
  await expect(page.getByLabel('Search both languages')).toBeVisible()
  await sidebar.getByRole('button', { name: 'Business' }).click()
  await sidebar.getByRole('link', { name: 'Finance' }).click()
  await expect(page.getByRole('heading', { name: 'Invoice register' })).toBeVisible()
})

test('all public menus share the same surface in both themes, including workspace and language', async ({
  page,
}) => {
  await page.goto('/en/')
  for (const theme of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    let surface = ''
    for (const menu of [
      '.primary [data-group=services]',
      '.primary [data-group=about]',
      '.primary [data-group=work]',
      '.primary [data-group=journal]',
      '.access details',
      '.ew-language',
    ]) {
      const root = page.locator(menu)
      await root.locator('summary').click()
      const panel = root.locator(':scope > div')
      await expect(panel).toBeVisible()
      const color = await panel.evaluate((n) => getComputedStyle(n).backgroundColor)
      surface ||= color
      expect(color).toBe(surface)
      await expect(page.locator('header details[open]')).toHaveCount(1)
    }
    await page.keyboard.press('Escape')
    await page.locator('#theme').click()
  }
})

test('the homepage closes with a project invitation and keeps contact details in the footer', async ({
  page,
}) => {
  for (const lang of ['en', 'fr']) {
    await page.setViewportSize({ width: lang === 'en' ? 1366 : 360, height: 780 })
    await page.goto('/' + lang + '/')
    await expect(
      page.locator('header.mast .ew-contacts, header.mast .ew-socials, .ew-utility'),
    ).toHaveCount(0)
    await expect(page.locator('footer .ew-address')).toBeVisible()
    await expect(page.locator('footer .ew-socials')).toBeVisible()
    await expect(page.locator('.ew-invitation + footer')).toHaveCount(1)
    await expect(page.locator('.ew-invitation h2')).toHaveText(
      lang === 'en'
        ? 'What would make work easier for your team?'
        : 'Comment faciliter le travail de votre équipe ?',
    )
    await page.locator('.ew-invitation a').click()
    await expect(page).toHaveURL('/' + lang + '/contact/')
    await expect(page.locator('.close-story')).toHaveCount(0)
    await page.locator('.ew-rail a[href$="/resources/#tools"]').click()
    await expect(page.locator('#tools')).toBeInViewport()
    const nav = lang === 'fr' ? page.locator('#mobile-nav') : page.locator('.mast .primary')
    if (lang === 'fr') await page.locator('#menu-toggle').click()
    await nav.locator('[data-group=journal] summary').click()
    await nav.locator('[data-nav-id=workflow]').click()
    await expect(page).toHaveURL('/' + lang + '/develop/')
    await expect(page.locator('.st-workspace')).toBeVisible()
  }
})

test('recessed dividers retain both edges on cards, stacked offers, menus and the workspace', async ({
  page,
}) => {
  const edge = (selector: string, pseudo: string | null = null) =>
    page
      .locator(selector)
      .first()
      .evaluate((node, pseudo) => getComputedStyle(node, pseudo).boxShadow, pseudo)
  await page.goto('/en/services/environment/#offer-environment')
  const scope = '#offer-environment .offer-scope > div:nth-child(2)'
  await expect(page.locator(scope)).toBeVisible()
  const header = await edge('.mast')
  expect(header).toContain('inset')
  const dark = await edge('#offer-environment')
  expect(dark).toContain('inset')
  expect(await edge('.footer-credit')).toContain('inset')
  await page.locator('#theme').click()
  const light = await edge('#offer-environment')
  expect(light).toContain('inset')
  expect(light).not.toBe(dark)
  await page.locator('.primary [data-group=services] summary').first().click()
  expect(await edge('.primary [data-group=services] .nav-col + .nav-col')).toContain('inset')
  await page.keyboard.press('Escape')
  expect(await edge(scope, '::before')).toContain('-1px 0px')
  await page.setViewportSize({ width: 375, height: 820 })
  expect(await edge(scope, '::before')).toContain('0px -1px')
  expect(await page.locator('body').evaluate((node) => node.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/office/')
  await expect(page.locator('.ws-header')).toBeVisible()
  expect(await edge('.ws-header')).toContain('inset')
})
