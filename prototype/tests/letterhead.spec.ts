import { expect, test } from '@playwright/test'

test('the letterhead designer renders local input, validates the logo and prints just one A4 sheet', async ({
  page,
}) => {
  await page.goto('/en/letterhead/')
  const sheet = page.locator('.lh-paper')
  const file = page.locator('#lh-logo')
  await page.locator('#lh-name').fill('Archives & <Research>')
  await page.locator('[data-field="address"]').fill('12 Example Road')
  await page.locator('.lh-options label').nth(1).click()
  await expect(sheet).toHaveAttribute('data-style', 'modern')
  await expect(sheet.locator('[data-copy="name"]')).toHaveText('Archives & <Research>')
  await expect(sheet.locator('[data-copy="address"]')).toHaveText('12 Example Road')
  await file.setInputFiles({
    name: 'bad.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg></svg>'),
  })
  await expect(page.locator('#lh-file-error')).toBeVisible()
  await file.setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  })
  await expect(page.locator('#lh-mark')).toHaveAttribute('src', /^blob:/)
  await page.locator('#lh-remove').click()
  await expect(page.locator('#lh-mark')).toBeHidden()
  await page.locator('[data-field="body"]').fill('line\n'.repeat(100))
  await expect(page.locator('#lh-fit')).toBeVisible()
  await page.locator('[data-field="body"]').fill('A short letter.')
  await expect(page.locator('#lh-fit')).toBeHidden()
  await page.evaluate(() => {
    window.print = () => document.body.setAttribute('data-printed', 'true')
  })
  await page.locator('#lh-print').click()
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'true')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('#lh-form')).toBeHidden()
  await expect(page.locator('header.mast')).toBeHidden()
  await expect(page.locator('footer.foot')).toBeHidden()
  await expect(sheet).toBeVisible()
  const pdf = await page.pdf({ preferCSSPageSize: true })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
})

test('small screen letterheads use localised downloads and preserve personal text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/fr/letterhead/')
  await expect(page.locator('#lh-download')).toHaveAttribute('href', '/downloads/letterhead-fr.docx')
  await page.goto('/en/letterhead/?locale=ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('#lh-download')).toHaveAttribute('href', '/downloads/letterhead-ar.docx')
  await expect(page.locator('#lh-heading')).toContainText('تصميمكم')
  await page.locator('#lh-name').fill('Modern')
  await expect(page.locator('[data-copy="name"]')).toHaveText('Modern')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
