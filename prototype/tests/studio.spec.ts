import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { signIn, teamHeaders } from './demo'
import { randomUUID } from 'node:crypto'

test('team stationery can be reused, with author-only draft history and offline exports', async ({
  page,
  request,
}) => {
  await signIn(page)
  await page.goto('/office/#studio')
  const root = page.locator('.ds-studio')
  const button = (name: string) => root.getByRole('button', { name, exact: true })
  const field = (name: string) => root.getByRole('textbox', { name, exact: true })
  const custom = 'Studio ' + randomUUID().slice(0, 8)
  await button('Letterheads').click()
  await root.locator('.ds-brand-list').getByText('Stationery', { exact: true }).click()
  await field('Letterhead name').fill(custom)
  await field('Organisation').fill('Example Cooperative')
  await field('Postal address').fill('Lomé, Togo')
  await field('Contact line').fill('studio@example.org')
  await root.getByRole('combobox', { name: 'Layout', exact: true }).selectOption('Band')
  await button('Save team letterhead').click()
  await expect(root.getByRole('status')).toContainText('Saved for the team')
  await button('Apply to draft').click()
  await field('Subject or title').fill('Private report ' + custom)
  await field('Recipient').fill('Review team')
  await field('Recipient email').fill('team@example.org')
  await field('Document text').fill('## Scope\nClinical building.\n\n## Findings\nThree adjustments.')
  await expect(root.locator('.ds-proof article')).toContainText('Example Cooperative')
  await button('Save draft').click()
  await expect(root.locator('.ds-note')).toContainText('Version 1 saved')
  await field('Document text').fill('This is a revised text.')
  await button('Mark ready').click()
  await expect(root.locator('.ds-note')).toContainText('Version 2 saved')
  await page.reload()
  await button('Library').click()
  await root.locator('.ds-link-title').filter({ hasText: custom }).click()
  await expect(field('Document text')).toHaveText('This is a revised text.')
  await button('Versions').click()
  await button('Load version 1').click()
  await expect(field('Document text')).toContainText(/Three adjustments/)
  for (const [name, ext] of [
    ['Word', 'docx'],
    ['Email draft', 'eml'],
  ]) {
    const pending = page.waitForEvent('download')
    await button(name).click()
    const file = await pending
    expect(file.suggestedFilename()).toMatch(new RegExp('\\.' + ext + '$'))
    const raw = await readFile(await file.path(), 'utf8')
    expect(raw).toContain(ext === 'eml' ? 'X-Unsent: 1' : 'word/media/logo.png')
    expect(raw).toContain(ext === 'eml' ? 'To: team@example.org' : 'Three adjustments.')
  }
  const other = await request.get('/api/state', { headers: await teamHeaders(request, 'm2') })
  expect(other.ok()).toBeTruthy()
  const { state } = await other.json()
  expect(state.studio.brands.map((b: { name: string }) => b.name)).toContain(custom)
  expect(JSON.stringify(state.studio.records)).not.toContain('Private report ' + custom)
})

test('authors on phones can start with a publication and preview a complete page', async ({ page }) => {
  await signIn(page, 'm2')
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/office/#studio')
  const studio = page.locator('.ds-studio')
  await studio.getByLabel('Starting template').selectOption('publication')
  await expect(studio.locator('.ds-copy')).toContainText('Repeat the exercise')
  await expect(studio.locator('.ds-copy h3')).toHaveCount(3)
  await expect(studio.getByRole('button', { name: 'Word', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await studio.getByRole('button', { name: 'Letterheads', exact: true }).click()
  await expect(
    studio.getByText('Communications and the executive director manage', { exact: false }),
  ).toBeVisible()
  await expect(studio.getByRole('button', { name: 'Save team letterhead' })).toHaveCount(0)
})

test('a visual edit is visible on the branded page and survives source mode', async ({ page }) => {
  await signIn(page, 'm2')
  await page.goto('/office/#studio')
  const root = page.locator('.ds-studio')
  const editor = root.getByRole('textbox', { name: 'Document text', exact: true })
  const copy = root.locator('.ds-proof .ds-copy')
  const click = (name: string) => root.getByRole('button', { name, exact: true }).click()
  await editor.fill('Working together')
  await editor.press('Control+a')
  await click('Bold')
  await expect(copy.locator('b')).toHaveText('Working together')
  await click('Undo')
  await expect(copy.locator('b')).toHaveCount(0)
  await click('Redo')
  await expect(copy.locator('b')).toHaveText('Working together')
  await editor.press('Control+a')
  await click('Insert link')
  await root.getByLabel('Link address').fill('https://example.org/guide')
  await click('Apply link')
  await expect(copy.locator('a')).toHaveAttribute('href', 'https://example.org/guide')
  await click('Source mode')
  const source = root.getByRole('textbox', { name: 'Document text source' })
  await expect(source).toHaveValue(/<b>Working together<\/b>/)
  await source.fill('## Decisions\n- Shorten the form\n- Review the labels\n<img alt="sample">')
  await click('Source mode')
  await expect(editor.locator('h3')).toHaveText('Decisions')
  await expect(copy.locator('li')).toHaveCount(2)
  await expect(copy.locator('img')).toHaveCount(0)
  await expect(copy).toContainText('<img alt="sample">')
})
