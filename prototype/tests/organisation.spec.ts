import { expect, test, type Page } from '@playwright/test'
import { signIn } from './demo'
import type { State } from '../src/office/model'

// One branch with a remote team. Keep test-only assignments out of the other suites.
async function branch(page: Page) {
  await signIn(page)
  let snapshot: { rev: number; state: State } | undefined
  await page.route('**/api/state', async (route) => {
    if (!snapshot) {
      const r = await route.fetch()
      expect(r.ok()).toBeTruthy()
      const data: { rev: number; state: State } = await r.json()
      data.state.people!.staff = [
        {
          id: 'm7',
          name: 'Sena Dovi',
          role: 'Research assistant',
          unit: 'Technology',
          team: 'Field research',
          branch: 'Research centre',
          location: 'Kara',
          manager: 'm2',
        },
      ]
      data.state.tasks = [
        {
          id: 'test-team',
          projectId: data.state.projects[0].id,
          title: 'Confirm the handover',
          sprint: 'Planning',
          priority: 'High',
          status: 'In progress',
          points: 4,
          blocked: 'Awaiting feedback',
          description: '',
          assignee: 'm2',
          due: '2026-12-31',
        },
      ]
      snapshot = data
    }
    if (route.request().method() === 'PUT')
      snapshot = { rev: snapshot.rev + 1, state: route.request().postDataJSON().state }
    await route.fulfill({ json: snapshot })
  })
}
test('organisation follows a manager, a location and a searchable reporting line on phones', async ({
  page,
}) => {
  await branch(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#people')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const chart = page.getByRole('region', { name: 'Organisation chart' })
  await button('Organisation').click()
  await expect(chart.getByRole('heading', { name: 'Amavi Lawson' })).toBeVisible()
  await expect(button('Focus on Sena Dovi')).toHaveCount(0)
  await button('Focus on Koffi Mensah').press('Enter')
  await expect(chart.getByRole('heading', { name: 'Koffi Mensah' })).toBeFocused()
  await expect(chart.getByRole('heading', { name: 'Koffi Mensah' })).toBeVisible()
  await button('Focus on Sena Dovi').click()
  await expect(page.getByRole('navigation', { name: 'Organisation path' })).toContainText('Koffi Mensah')
  await button('Manager').click()
  await expect(chart.getByRole('heading', { name: 'Koffi Mensah' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Group by', exact: true }).selectOption('location')
  await chart.getByRole('button', { name: /Kara/ }).click()
  await expect(button('Focus on Sena Dovi')).toBeVisible()
  await chart.getByRole('searchbox', { name: 'Find a colleague' }).fill('ines kossi')
  await button('Focus on Inès Kossi').click()
  await expect(chart.getByRole('heading', { name: 'Inès Kossi' })).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await chart.getByRole('button', { name: 'Profile', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Inès Kossi' })).toBeVisible()
})

test('team follows a workload to assignments and updates the roster after a handoff', async ({
  page,
}) => {
  await branch(page)
  await page.goto('/office/#team')
  const desk = page.locator('.team-desk')
  const button = (name: string) => desk.getByRole('button', { name, exact: true })
  await button('Workload').click()
  await desk
    .getByRole('table', { name: 'Workload by person' })
    .getByRole('button', { name: 'Koffi Mensah', exact: true })
    .click()
  await desk.getByLabel('Filter assignments').selectOption('Blocked')
  await desk.getByLabel('Assign Confirm the handover').selectOption('m7')
  await expect(desk.getByText(/No matching assignments/)).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  await desk.getByLabel('Filter by member').selectOption('m7')
  await expect(desk.getByLabel('Assign Confirm the handover')).toHaveValue('m7')
  await button('Organisation').click()
  await expect(desk.getByRole('heading', { name: 'Organisation chart' })).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
})
