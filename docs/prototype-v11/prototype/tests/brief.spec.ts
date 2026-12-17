import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

function browserStorage(page: Page) {
  return page.evaluate(() => ({
    persistent: { ...localStorage },
    session: { ...sessionStorage },
    cookies: document.cookie,
  }))
}

test('required fields, invalid email and phone are corrected without losing the objective', async ({
  page,
}) => {
  await page.goto('/en/contact/?service=unknown&goal=launch')
  await expect(page.locator('#service')).toHaveValue('')
  await expect(page.locator('#goal')).toHaveValue('launch')
  const objective = 'Help families find the correct admissions date.'
  const submit = page.locator('#brief-submit')
  const detail = page.locator('#contact-detail')
  await page.locator('#objective').fill(objective)
  await submit.click()
  await expect(page.locator('#service')).toBeFocused()
  await expect(page.locator('#service')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#service-error')).toHaveText('Please select an option.')
  await page.locator('#service').selectOption('identity')
  await page.locator('#timeframe').selectOption('quarter')
  await page.locator('#name').fill('Sample Reviewer')
  await detail.fill('wrong-address')
  await submit.click()
  await expect(detail).toBeFocused()
  await expect(page.locator('#contact-detail-error')).toContainText('email address')
  await page.locator('#preferred').selectOption('whatsapp')
  await expect(detail).toHaveValue('')
  await expect(detail).toHaveAttribute('type', 'tel')
  await detail.fill('1234')
  await submit.click()
  await expect(page.locator('#contact-detail-error')).toContainText('7 to 15')
  await detail.fill('+1 202 555 0136')
  await submit.click()
  await expect(page.locator('#brief-success')).toBeVisible()
  await expect(page.locator('#objective')).toHaveValue(objective)
  await page.locator('#objective').fill('A revised objective.')
  await expect(page.locator('#brief-result')).toBeHidden()
})

for (const lang of ['en', 'fr'] as const) {
  test(`${lang} brief fails once, retries and downloads locally with only the internal API request`, async ({
    page,
  }) => {
    const fr = lang === 'fr'
    await page.goto(`/${lang}/contact/?service=technology&goal=upgrade`)
    await expect(page.locator('#service')).toHaveValue('technology')
    await expect(page.locator('#goal')).toHaveValue('upgrade')
    const before = await browserStorage(page)
    const requests: string[] = []
    // Observe all HTTP traffic from the first edit through the file download.
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.method() + ' ' + request.url())
    })
    const objective = fr
      ? 'Confirmer la réception des dossiers.'
      : 'Confirm receipt for grant applicants.'
    await page.locator('#objective').fill(objective)
    await page.locator('#timeframe').selectOption('flexible')
    await page.locator('#name').fill('Zoë Example')
    await page.locator('#contact-detail').fill('sample@example.org')
    await page.locator('#simulate-error').check()
    const submit = page.locator('#brief-submit')
    await submit.click()
    await expect(page.locator('#brief-error [role=alert]')).toBeFocused()
    await expect(submit).toHaveText(fr ? 'Réessayer' : 'Try again')
    await expect(page.locator('#brief-download')).toBeHidden()
    await expect(page.locator('#objective')).toHaveValue(objective)
    await expect(page.locator('#simulate-error')).not.toBeChecked()
    await submit.click()
    await expect(page.locator('#brief-success [role=status]')).toBeFocused()
    await expect(page.locator('#brief-error')).toBeHidden()
    const pending = page.waitForEvent('download')
    await page.locator('#brief-download').click()
    const download = await pending
    expect(download.suggestedFilename()).toBe(fr ? 'elcomware-demande.txt' : 'elcomware-brief.txt')
    const text = await readFile(await download.path(), 'utf8')
    expect(text).toContain(fr ? 'Sites, logiciels et espaces' : 'Websites, software & spaces')
    expect(text).toContain(fr ? 'Amélioration de l’existant' : 'Improve an existing setup')
    for (const value of [objective, 'Zoë Example', 'sample@example.org']) expect(text).toContain(value)
    expect(text).not.toContain('Budget')
    expect(await browserStorage(page)).toEqual(before)
    expect(requests).toEqual(['POST ' + new URL('/api/brief', page.url()).href])
    await expect(page.locator('#view-lead')).toHaveAttribute('href', /office\/#crm\//)
  })
}

test('a delayed catalogue cannot silently drop a service or set the client budget', async ({ page }) => {
  await page.route('**/api/public', (route) =>
    route.fulfill({ status: 503, json: { error: 'Offline' } }),
  )
  await page.goto('/en/contact/?service=environment&offers=offer-environment')
  await expect(page.locator('#retry-offers')).toBeVisible()
  await expect(page.locator('#brief-submit')).toBeDisabled()
  await page.locator('#objective').fill('Set up the existing counter in reception.')
  await page.locator('#budget').fill('Discuss with our team')
  await page.unroute('**/api/public')
  await page.locator('#retry-offers').click()
  await expect(page.locator('#brief-items')).toContainText('Installation & fit-out')
  await expect(page.locator('#brief-submit')).toBeEnabled()
  await expect(page.locator('#objective')).toHaveValue('Set up the existing counter in reception.')
  await expect(page.locator('.requested-items [data-money]:visible')).toHaveCount(0)
  await page.locator('#estimate-label').click()
  await expect(page.locator('#offer-total')).toBeVisible()
  await expect(page.locator('#budget')).toHaveValue('Discuss with our team')
  await page.locator('#brief-items button').click()
  await expect(page.locator('#budget')).toHaveValue('Discuss with our team')
})
