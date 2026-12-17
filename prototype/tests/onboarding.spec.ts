import { test, expect } from '@playwright/test'
import type { State } from '../src/office/model'
import { signIn } from './demo'

test('People creates an owned plan, records a blocker and transfers outstanding work on a phone', async ({
  page,
}) => {
  await signIn(page, 'm8')
  // Keep this example separate from the shared applicant and payroll journey.
  let data: { rev: number; state: State } | undefined
  await page.route('**/api/state', async (route) => {
    if (!data) {
      const snapshot: { rev: number; state: State } = await (await route.fetch()).json()
      snapshot.state.people!.onboarding = []
      data = snapshot
    }
    if (route.request().method() === 'PUT') {
      data = { rev: data.rev + 1, state: route.request().postDataJSON().state }
    }
    await route.fulfill({ json: data })
  })
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#people/onboarding')
  const desk = page.locator('.people-desk')
  const button = (name: string) => desk.getByRole('button', { name, exact: true })
  const picker = (name: string) => desk.getByRole('combobox', { name, exact: true })
  await button('Start onboarding').click()
  await picker('Employee').selectOption('m6')
  await expect(picker('Onboarding owner')).toHaveValue('m8')
  await button('Create plan').click()
  await expect(page).toHaveURL('/office/#people/onboarding-m6')
  await expect(desk.getByRole('progressbar')).toHaveAttribute('max', '6')
  await button('Add milestone').click()
  const milestone = desk.getByRole('form', { name: 'Milestone details' })
  await milestone
    .getByRole('textbox', { name: 'Milestone', exact: true })
    .fill('Introduce the support desk')
  await picker('Assigned to').selectOption('m8')
  await picker('Milestone status').selectOption('Blocked')
  await milestone.getByLabel(/Shared update/).fill('Waiting for a desk booking.')
  await button('Save milestone').click()
  const item = desk.getByRole('listitem').filter({ hasText: 'Introduce the support desk' })
  await expect(item).toContainText('Waiting for a desk booking.')
  await button('Edit plan').click()
  await picker('Onboarding owner').selectOption('m5')
  await button('Save plan').click()
  await expect(item).toContainText('Elom Agbéko')
  await button('Update Introduce the support desk').click()
  await picker('Milestone status').selectOption('Done')
  await milestone.getByLabel(/Shared update/).fill('Met the support team.')
  await button('Save milestone').click()
  await expect(desk.getByRole('progressbar')).toHaveAttribute('value', '1')
  await expect(item).toContainText('Completed by Mina Agbo')
  await page.reload()
  await expect(item).toContainText('Met the support team.')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await button('All plans').click()
  await expect(desk.getByRole('table', { name: 'Onboarding plans' })).toContainText('Elom Agbéko')
})
