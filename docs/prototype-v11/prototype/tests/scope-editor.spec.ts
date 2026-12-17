import { teamHeaders } from './demo'
import { expect, test } from '@playwright/test'
import { signIn } from './demo'
import type { State } from '../src/office/model'

test('offer details are bilingual, previewable and private until published', async ({
  page,
  request,
}) => {
  await signIn(page)
  const headers = await teamHeaders(request)
  const read = async () => {
    const result = await request.get('/api/state', { headers })
    expect(result.ok()).toBeTruthy()
    return (await result.json()) as { rev: number; state: State }
  }
  const id = 'offer-identity'
  const original = (await read()).state.entries.find((entry) => entry.id === id)!
  const en = {
    before: 'We review your current materials.',
    deliverables: 'An editable identity guide and SVG files.',
    after: 'A follow-up call with your design lead.',
  }
  const fr = {
    before: 'Nous examinons vos supports actuels.',
    deliverables: 'Un guide modifiable et des fichiers SVG.',
    after: 'Un appel de suivi avec votre graphiste.',
  }
  const save = async (name: string) => {
    const response = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/api/state'),
    )
    await page.getByRole('button', { name, exact: true }).click()
    expect((await response).ok()).toBeTruthy()
  }
  try {
    await page.goto('/office/#offers/' + id)
    const editor = page.getByRole('group', { name: 'Client experience' })
    const preview = page.getByLabel('Content preview', { exact: true })
    const languages = page.getByRole('group', { name: 'Editing language' })
    for (const [language, copy] of [
      ['English', en],
      ['French', fr],
    ] as const) {
      await languages.getByRole('button', { name: language }).click()
      for (const [field, value] of Object.entries(copy)) {
        await editor.locator('textarea[name="' + field + '"]').fill(value)
        await expect(preview).toContainText(value)
      }
      const inclusions = preview.getByText(
        language === 'English' ? 'Full list of inclusions' : 'Détail des éléments inclus',
      )
      await inclusions.click()
      const lang = language === 'English' ? 'en' : 'fr'
      await expect(preview.getByRole('listitem').first()).toHaveText(
        original.draft[lang].body.split('\n')[0],
      )
      await inclusions.click()
      await preview.getByRole('button', { name: 'Live', exact: true }).click()
      await expect(preview).not.toContainText(copy.before)
      await preview.getByRole('button', { name: 'Draft', exact: true }).click()
      await expect(preview).toContainText(copy.after)
    }
    await expect(page.getByRole('link', { name: 'View live' })).toHaveAttribute(
      'href',
      '/fr/services/identity/#offer-identity',
    )
    await save('Save draft')
    const pending = await (await request.get('/api/public')).text()
    expect(pending).not.toContain(en.deliverables)
    expect(pending).not.toContain(fr.after)
    await page.reload()
    await expect(editor.getByLabel('What you receive')).toHaveValue(en.deliverables)
    await save('Publish')
    for (const [lang, copy] of [
      ['en', en],
      ['fr', fr],
    ] as const) {
      await page.goto('/' + lang + '/services/identity/#offer-identity')
      const offer = page.locator('#offer-identity')
      for (const value of Object.values(copy))
        await expect(offer.getByText(value, { exact: true })).toBeVisible()
    }
  } finally {
    const data = await read()
    data.state.entries = data.state.entries.map((entry) => (entry.id === id ? original : entry))
    expect((await request.put('/api/state', { headers, data })).ok()).toBeTruthy()
  }
})

test('empty scope fields stay out of mobile previews and non-offer editors', async ({ page }) => {
  await signIn(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#offers/new-offer')
  const scope = page.getByRole('group', { name: 'Client experience' })
  await expect(scope.getByRole('textbox')).toHaveCount(3)
  const preview = page.getByLabel('Content preview', { exact: true })
  await expect(preview.locator('dt')).toHaveCount(0)
  await scope.getByLabel('After handover').fill('A check-in after the first week.')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(preview.locator('dt')).toHaveText('After handover')
  await expect(preview).toBeInViewport()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.goto('/office/#cms/home')
  await expect(page.getByRole('group', { name: 'Editing language' })).toBeVisible()
  await expect(scope).toHaveCount(0)
})

test('homepage tabs use the real site for a private, switchable draft preview', async ({
  page,
  request,
}) => {
  await signIn(page)
  await page.goto('/office/#cms/home')
  const tab = (name: string) => page.getByRole('tab', { name, exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const title = page.locator('input[name="title"]')
  const caption = page.getByRole('textbox', { name: 'Story caption' })
  const newTitle = 'Private home heading'
  const newText = 'Preview the school design'
  await expect(tab('Content')).toHaveAttribute('aria-selected', 'true')
  await title.fill(newTitle)
  await caption.fill(newText)
  await tab('Content').press('ArrowRight')
  await expect(tab('Design')).toBeFocused()
  const hero = page.getByRole('combobox', { name: 'Presentation', exact: true })
  await expect(hero.locator('option')).toHaveCount(4)
  await hero.selectOption('cover')
  await expect(page.getByRole('slider', { name: /Text backdrop/ })).toBeVisible()
  await tab('Preview').click()
  const iframe = page.locator('iframe[title="Homepage canvas"]')
  const site = page.frameLocator('iframe[title="Homepage canvas"]')
  await expect(iframe).toHaveAttribute('data-ready', 'true')
  await expect(site.locator('[data-locale-picker] summary')).toHaveText('EN')
  const grip = page.getByRole('separator', { name: 'Preview height' })
  await expect(grip).toBeInViewport({ ratio: 0.9 })
  await grip.click({ trial: true })
  await expect(site.locator('.fr-cover')).toHaveAttribute('data-presentation', 'cover')
  await expect(site.locator('.fr-lead h1')).toContainText('Private home')
  await expect(site.locator('#story figcaption')).toContainText(newText)
  expect(await iframe.getAttribute('src')).not.toContain('Private')
  expect(await (await request.get('/api/public')).text()).not.toContain(newText)
  await button('Live').click()
  await expect(iframe).toHaveAttribute('data-ready', 'true')
  await expect(site.locator('.fr-lead h1')).not.toContainText('Private home')
  await button('Draft').click()
  await expect(site.locator('.fr-lead h1')).toContainText('Private home')
  await button('Phone').click()
  await expect(button('Phone')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => iframe.evaluate((el) => el.clientWidth)).toBe(390)
  await button('Zoom in').click()
  await tab('Design').click()
  await hero.selectOption('film')
  await tab('Preview').click()
  await expect(iframe).toHaveAttribute('data-ready', 'true')
  await expect(site.locator('.fr-film video')).toHaveCount(1)
  await tab('Content').click()
  await expect(title).toHaveValue(newTitle)
  await expect(caption).toContainText(newText)
})

test('phone authors keep rich content through preview, language and design changes', async ({
  page,
}) => {
  await signIn(page)
  await page.setViewportSize({ width: 360, height: 780 })
  const tab = (name: string) => page.getByRole('tab', { name, exact: true })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
  await page.goto('/office/#cms/new-article')
  const content = page.getByRole('textbox', { name: 'Article text', exact: true })
  await content.fill('First draft')
  await content.press('Control+a')
  await button('Bold').click()
  await fits()
  await tab('Design').click()
  await fits()
  await tab('Preview').click()
  await expect(page.locator('.cms-reading b')).toHaveText('First draft')
  await fits()
  await tab('Content').click()
  await button('French').click()
  await content.fill('Deuxième version')
  await button('English').click()
  await expect(content).toContainText('First draft')
  await page.goto('/office/#cms/home')
  await expect(page.getByRole('textbox', { name: 'Story caption' })).toBeVisible()
  await fits()
  await tab('Design').click()
  await fits()
  await tab('Preview').click()
  await expect(page.locator('iframe[title="Homepage canvas"]')).toHaveAttribute('data-ready', 'true')
  await fits()
})
