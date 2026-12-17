import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { signIn } from './demo'

test.beforeEach(async ({ page }) => signIn(page))

async function save(page: Page, label: string) {
  const result = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/state' && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: label, exact: true }).click()
  expect((await result).ok()).toBeTruthy()
}

test('a strategy owner cascades a three-year priority and records a result', async ({ page }) => {
  const year = new Date().getUTCFullYear()
  const title = 'Quality programme ' + randomUUID().slice(0, 6)
  await page.goto('/office/#strategy')
  const area = page.locator('.str-desk')
  await area.getByRole('button', { name: 'New plan' }).click()
  await area.locator('input[name=name]').fill(title)
  await area.locator('textarea[name=intent]').fill('Reduce wait time without skipping a review.')
  await save(page, 'Save plan')
  await area.getByRole('button', { name: 'Add objective' }).click()
  for (const [key, value] of Object.entries({
    title: 'Faster support',
    measure: 'Days to resolve',
    symbol: 'days',
    baseline: '10',
  }))
    await area.locator('input[name=' + key + ']').fill(value)
  await area.locator('select[name=direction]').selectOption('lower')
  for (const n of [0, 1, 2]) {
    await area.locator('input[name=t' + (year + n) + ']').fill(String(6 - n))
    await area.locator('input[name=w' + (year + n) + ']').fill('Review the handoff twice a week.')
  }
  await save(page, 'Save objective')
  await expect(area.getByRole('button', { name: 'Faster support', exact: true })).toBeVisible()
  await area.getByRole('button', { name: 'Measurements', exact: true }).click()
  await area.locator('[name=value]').fill('8')
  await area.locator('textarea[name=note]').fill('Support register')
  await save(page, 'Save measurement')
  await expect(area.locator('.str-meter strong').first()).toHaveText('50%')
  await page.reload()
  await expect(area.getByRole('heading', { name: title })).toBeVisible()
  await expect(area.getByText('Faster support', { exact: true })).toBeVisible()
})

test('an annual review records evidence and all three perspectives before a human decision and revision', async ({
  page,
}) => {
  await page.goto('/office/#reviews')
  const area = page.locator('.str-review')
  await area.getByRole('button', { name: 'New annual review' }).click()
  await area.getByLabel('Review year').fill('2094')
  await area.getByLabel('Objective title').fill('Improve handovers')
  await area.getByLabel('Expected result and evidence').fill('Show three accepted handovers.')
  await save(page, 'Open review cycle')
  await area.getByLabel('Evidence note').fill('Three signed records.')
  await area
    .locator('input[type=file]')
    .setInputFiles({ name: 'review.txt', mimeType: 'text/plain', buffer: Buffer.from('Signed sample') })
  await save(page, 'Attach evidence')
  await expect(area.getByText('review.txt')).toBeVisible()
  for (const [i, role] of ['self', 'peer', 'manager'].entries()) {
    await area.getByLabel('Improve handovers · Rating').selectOption(String(i + 3))
    await area.getByLabel('Supporting observations').fill('Verified acceptance records.')
    await save(page, 'Submit ' + role + ' assessment')
  }
  await expect(area.getByText('Weighted result · 4.40 / 5')).toBeVisible()
  await area.getByLabel('Final level').selectOption('4')
  await area.getByLabel('Decision evidence').fill('Evidence A')
  await area.getByLabel('Reasons for this decision').fill('All three records verified.')
  await area.getByLabel('Recommended bonus').fill('20000')
  await area.getByLabel('Annual leave (days)').fill('18')
  await area.getByLabel('Development steps and support').fill('Run an onboarding session.')
  await save(page, 'Release result')
  await expect(area.getByText('Annual result · Exceeds expectations')).toBeVisible()
  await area.getByRole('button', { name: 'Revise with evidence' }).click()
  await area.getByLabel('Final level').selectOption('5')
  await area.getByLabel('Decision evidence').fill('Correction in written feedback')
  await area.getByLabel('Reasons for this decision').fill('Additional project verified.')
  await save(page, 'Release result')
  await expect(area.getByText('Annual result · Exceptional')).toBeVisible()
  await expect(area.getByText('Decision history (2)')).toBeVisible()
})

test('a stakeholder group connects to a plan, records a point gap and keeps evidence by year', async ({
  page,
}) => {
  const id = randomUUID().slice(0, 7)
  await page.goto('/office/#strategy')
  const desk = page.locator('.str-desk')
  const button = (name: string) => desk.getByRole('button', { name, exact: true })
  await desk.getByRole('combobox', { name: 'Strategic plan', exact: true }).selectOption('studio-plan')
  await desk.getByLabel('Reporting year').selectOption('2026')
  await expect(desk.locator('.str-indicators > div')).toHaveCount(3)
  await button('Stakeholders').click()
  await button('Add group').click()
  await desk.getByLabel('Group name').fill('Suppliers ' + id)
  await save(page, 'Save group')
  await desk.getByLabel('Linked objective').selectOption('goal-2')
  const title = 'Orders fulfilled on time ' + id
  await desk.getByLabel('What matters to this group?').fill(title)
  await desk.locator('input[name=measure]').fill('On-time orders')
  await desk.locator('input[name=symbol]').fill('%')
  for (const y of [2026, 2027, 2028]) await desk.getByLabel(y + ' target').fill('90')
  await save(page, 'Save stake')
  await button(title).click()
  await button('Record result').click()
  await desk.getByLabel('Observation date').fill('2026-03-05')
  await desk.getByLabel('Result (%)', { exact: true }).fill('85')
  await desk.getByLabel('Evidence and source').fill('Receipt register ' + id)
  await save(page, 'Save result')
  await expect(desk.getByText('−5 pp', { exact: true })).toBeVisible()
  await expect(desk.getByRole('img', { name: /Target 90%/ })).toBeVisible()
  await expect(desk.getByRole('table', { name: 'Evidence history' })).toContainText(
    'Receipt register ' + id,
  )
  await desk.getByLabel('Reporting year').selectOption('2027')
  await expect(desk.getByRole('row').filter({ hasText: title })).toContainText('Unreported')
  await page.reload()
  await desk.getByRole('combobox', { name: 'Strategic plan', exact: true }).selectOption('studio-plan')
  await desk.getByLabel('Reporting year').selectOption('2026')
  await button('Stakeholders').click()
  await expect(desk.getByRole('row').filter({ hasText: title })).toContainText('−5 pp')
})
