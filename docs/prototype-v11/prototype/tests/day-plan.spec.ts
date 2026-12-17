import { expect, test } from '@playwright/test'
import { signIn } from './demo'
import type { State } from '../src/office/model'

test('daily filters count unfinished work and follow a blocker to the exact assignment', async ({
  page,
}) => {
  await signIn(page, 'm7')
  // Keep the shared demo unchanged. A late task can also be blocked.
  await page.route('**/api/state', async (route) => {
    const response = await route.fetch()
    const json: { rev: number; state: State } = await response.json()
    const task = json.state.tasks[0]
    json.state.tasks = [
      { ...task, id: 'done', title: 'Completed review', status: 'Done', blocked: '', due: '2000-01-01' },
      {
        ...task,
        id: 'today',
        title: 'Check the welcome desk',
        due: new Date().toISOString().slice(0, 10),
        status: 'Review',
        blocked: '',
      },
      {
        ...task,
        id: 'stuck',
        title: 'Check the brand sample',
        due: '2001-02-03',
        status: 'To do',
        blocked: 'Need the new logo',
      },
    ]
    await route.fulfill({ response, json })
  })
  await page.goto('/office/#overview')
  const queue = page.getByRole('region', { name: 'Daily priorities' })
  await expect(queue.getByRole('link')).toHaveCount(2)
  await expect(queue.getByRole('link').first()).toContainText('Need the new logo')
  await expect(queue.getByRole('link').first()).toContainText('Overdue')
  await expect(queue.getByRole('link', { name: /Completed review/ })).toHaveCount(0)
  await queue.getByRole('button', { name: 'Today 1' }).click()
  await expect(queue.getByRole('link')).toHaveCount(1)
  await expect(queue.getByRole('link')).toContainText('Check the welcome desk')
  await queue.getByRole('button', { name: 'Overdue 1' }).click()
  await expect(queue.getByRole('link')).toHaveCount(1)
  await queue.getByRole('button', { name: 'Blocked 1' }).click()
  await queue.getByRole('link').click()
  await expect(page).toHaveURL('/office/#mine/stuck')
  await expect(page.getByRole('link', { name: 'All assignments' })).toBeVisible()
  await expect(page.getByLabel('Blocker')).toHaveCount(1)
  await expect(page.getByLabel('Blocker')).toHaveValue('Need the new logo')
  await page.getByRole('link', { name: 'All assignments' }).click()
  await expect(page.getByLabel('Blocker')).toHaveCount(2)
})

test('role changes replace the priority list and its available sources', async ({ page }) => {
  await signIn(page, 'm4')
  await page.goto('/office/#overview')
  const queue = page.getByRole('region', { name: 'Daily priorities' })
  const source = queue.getByLabel('Filter by work type')
  await source.selectOption('Follow-ups')
  await expect(queue.locator('a[href^="#crm/"]').first()).toBeVisible()
  await expect(source.locator('option[value="Invoices"]')).toHaveCount(0)
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await page.getByLabel('View as team member').selectOption('m6')
  await expect(page.getByRole('heading', { name: 'Revenue and proposals' })).toBeVisible()
  await source.selectOption('Invoices')
  await expect(queue.locator('a[href="#finance"]').first()).toBeVisible()
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await page.getByLabel('View as team member').selectOption('m7')
  await expect(page.getByRole('heading', { name: 'My assignments' })).toBeVisible()
  await expect(source).toHaveCount(0)
  await expect(queue.locator('a:not([href^="#mine/"])')).toHaveCount(0)
})

test('the phone drawer returns focus and search supports keyboard navigation', async ({ page }) => {
  await signIn(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#overview')
  const trigger = page.getByRole('button', { name: 'Open navigation' })
  await trigger.click()
  const drawer = page.getByRole('dialog', { name: 'Workspace menu' })
  await expect(drawer.getByRole('button', { name: 'Close menu' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Control+k')
  const query = page.getByRole('searchbox', { name: 'Search workspace' })
  await expect(query).toBeFocused()
  await query.fill('Sales pipeline')
  await query.press('ArrowDown')
  await expect(page.locator('#workspace-results button').first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/office/#crm')
  await trigger.click()
  await drawer.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('region', { name: 'Daily priorities' })).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
})

test('dashboard shows both columns on desktop and preserves views when switching on phones', async ({
  page,
}) => {
  await signIn(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/office/#overview')
  const queue = page.getByRole('region', { name: 'Daily priorities' })
  const insights = page.getByRole('complementary', { name: 'Business performance' })
  await expect(queue).toBeVisible()
  await expect(insights).toBeVisible()
  const left = (await queue.boundingBox())!
  const right = (await insights.boundingBox())!
  expect(left.x + left.width).toBeLessThan(right.x)
  expect(Math.abs(left.y - right.y)).toBeLessThan(2)
  await page
    .getByRole('group', { name: 'Delivery view' })
    .getByRole('button', { name: 'Projects', exact: true })
    .click()
  await page
    .getByRole('group', { name: 'Chart', exact: true })
    .getByRole('button', { name: 'Workload' })
    .click()
  const projects = page.getByRole('heading', { name: 'Project delivery' })
  const workload = page.getByRole('region', { name: 'Team workload' })
  await expect(projects).toBeVisible()
  await expect(workload).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  const toggle = page.getByRole('group', { name: 'Dashboard view' })
  await expect(toggle).toBeVisible()
  await expect(projects).toBeVisible()
  await expect(insights).toBeHidden()
  await toggle.getByRole('button', { name: 'Insights' }).click()
  await expect(workload).toBeVisible()
  await expect(queue).toBeHidden()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await toggle.getByRole('button', { name: 'Priorities' }).click()
  await expect(projects).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
})

test('onboarding owners can follow a blocked milestone from priorities to its plan', async ({
  page,
}) => {
  await signIn(page)
  await page.route('**/api/state', async (route) => {
    const response = await route.fetch()
    const json: { rev: number; state: State } = await response.json()
    const milestone = {
      id: 'badge',
      title: 'Pick up badge',
      assignee: 'm7',
      due: '2026-12-01',
      note: 'Card printer unavailable',
      completedBy: '',
      completedOn: '',
    }
    json.state.people!.onboarding = [
      {
        id: 'start-7',
        employee: 'm7',
        owner: 'm1',
        starts: '2026-12-01',
        tasks: [
          { ...milestone, status: 'Blocked' },
          {
            ...milestone,
            id: 'welcome',
            title: 'Meet the team',
            note: '',
            status: 'Done',
            completedBy: 'm1',
            completedOn: '2026-12-01',
          },
        ],
      },
    ]
    await route.fulfill({ response, json })
  })
  await page.goto('/office/#overview')
  const queue = page.getByRole('region', { name: 'Daily priorities' })
  await queue.getByLabel('Filter by work type').selectOption('Onboarding')
  await expect(queue.getByRole('link')).toHaveCount(1)
  await expect(queue.getByRole('link')).toContainText('Card printer unavailable')
  await queue.getByRole('link').click()
  await expect(page).toHaveURL('/office/#people/onboarding-m7')
  await expect(
    page.locator('.people-desk').getByRole('listitem').filter({ hasText: 'Pick up badge' }),
  ).toBeVisible()
})
