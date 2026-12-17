import { teamHeaders } from './demo'
import { signIn } from './demo'
import { expect, test } from '@playwright/test'
import { defaultLocales, localeFormats, regionalDefaults } from '../src/site/localeConfig'
import { validLocales } from '../scripts/valid-locales.mjs'

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('locale rules preserve the original price, separate precision and validate the whole publication', () => {
  const c = {
    ...regionalDefaults('pt-BR'),
    decimal: ',',
    group: '.',
    maximum: 3,
    minimum: 3,
    percent: 1,
    currency: 'BRL',
    currencyDigits: 2,
    rate: 0.01,
    firstDay: 7,
  }
  const fmt = localeFormats(c)
  expect(fmt.number(1234.5)).toBe('1.234,500')
  expect(fmt.percent(0.1274)).toContain('12,7')
  expect(fmt.money(12345)).toContain('123,45')
  expect(fmt.money(12345)).toContain('12.345')
  expect(fmt.money(12345)).toContain('XOF')
  expect(fmt.week[0]).toMatch(/^dom/)
  expect(validLocales({ draft: [c], published: defaultLocales })).toBeTruthy()
  for (const bad of [
    { rate: 0 },
    { group: ',' },
    { zone: 'Unknown/City' },
    { minimum: 4 },
    { enabled: false },
    { dictionary: { title: 3 } },
  ]) {
    expect(validLocales({ draft: [{ ...c, ...bad }], published: defaultLocales })).toBeFalsy()
  }
  expect(validLocales({ draft: defaultLocales, published: [c, c] })).toBeFalsy()
})

test('mobile language change retains the offer, renders Arabic and allows a return to French', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 750 })
  await page.goto('/en/contact/?service=technology&offers=offer-technology&goal=launch')
  const choice = page.locator('[data-locale-picker]')
  await page.locator('#menu-toggle').click()
  await choice.locator('summary').click()
  await expect(page.locator('#mobile-nav')).toBeHidden()
  await choice.locator('[hreflang=ar]').click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('#brief-title')).toContainText('تغييره')
  await expect(page.locator('#objective')).toHaveAttribute('placeholder', /مدرستنا/)
  await expect(page.locator('#budget')).toHaveValue('')
  await page.locator('#estimate-label').click()
  await expect(page.locator('#offer-total')).toHaveText(/[٠-٩]/)
  await expect(page.locator('#service')).toHaveValue('technology')
  await page.locator('#brief-submit').click()
  await expect(page.locator('#timeframe-error')).toContainText('يرجى')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await choice.locator('summary').click()
  await choice.locator('[hreflang=fr]').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('#goal')).toHaveValue('launch')
  await expect(page.locator('#service')).toHaveValue('technology')
  await expect(page.locator('#budget')).toHaveValue('')
  await page.locator('#estimate-label').click()
  await expect(page.locator('#offer-total')).toHaveText(/FCFA|XOF|F\s*CFA/)
})

test('an editor adds a locale, saves private draft phrases and publishes to the public selector', async ({
  page,
  request,
}) => {
  const headers = await teamHeaders(request)
  const read = async () => (await request.get('/api/state', { headers })).json()
  const initial = (await read()).state.locales
  const editor = page.locator('.lc')
  const click = (name: string) => editor.getByRole('button', { name, exact: true }).click()
  async function save(name: string) {
    const r = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/api/state'),
    )
    await click(name)
    expect((await r).ok()).toBeTruthy()
  }
  try {
    await page.goto('/office/#locales')
    await click('Add locale')
    await editor.getByLabel('New language tag').fill('pt-BR')
    await click('Create locale')
    await editor.getByLabel('Display name').fill('Português do Brasil')
    await click('Numbers')
    await editor.getByLabel('Percentage decimals').selectOption('3')
    await expect(editor.locator('.lc-sample')).toContainText('37,256')
    await click('Translations')
    await editor.locator('summary').click()
    await editor.getByLabel('Original phrase').fill('Project brief')
    await editor.getByLabel('Local wording').fill('Resumo do projeto')
    await click('Apply phrase')
    await save('Save draft')
    expect(await (await request.get('/api/public')).text()).not.toContain('Resumo do projeto')
    await page.reload()
    await expect(editor.locator('.lc-rows')).toContainText('Português do Brasil')
    await save('Publish locales')
    await page.goto('/en/contact/')
    const picker = page.locator('[data-locale-picker]')
    await picker.locator('summary').click()
    await picker.getByRole('link', { name: 'Português do Brasil' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
    await expect(page.locator('.brief-intro')).toContainText('Resumo do projeto')
    await page.locator('.mast .logo').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  } finally {
    const data = await read()
    data.state.locales = initial
    expect((await request.put('/api/state', { headers, data })).ok()).toBeTruthy()
  }
})
