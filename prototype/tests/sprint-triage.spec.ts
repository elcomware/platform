import { teamHeaders } from './demo'
import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext } from '@playwright/test'
import type { State, Task } from '../src/office/model'
import { signIn } from './demo'

async function read(request: APIRequestContext): Promise<{ rev: number; state: State }> {
  const response = await request.get('/api/state', { headers: await teamHeaders(request) })
  expect(response.ok()).toBeTruthy()
  return response.json()
}

test('operations can triage, assign and move work from a narrow phone', async ({ page, request }) => {
  const data = await read(request)
  const project = data.state.projects[0]
  const prefix = 'Triage ' + randomUUID().slice(0, 8)
  const blocked: Task = {
    id: randomUUID(),
    projectId: project.id,
    title: prefix + ' sign-off',
    description: '',
    due: '',
    blocked: 'Waiting for approval',
    priority: 'High',
    assignee: 'm5',
    status: 'To do',
    sprint: project.sprint,
    points: 3,
  }
  const late: Task = {
    ...blocked,
    id: randomUUID(),
    title: prefix + ' handover',
    due: '2001-01-01',
    blocked: '',
    assignee: '',
  }
  const complete: Task = { ...late, id: randomUUID(), title: prefix + ' finished', status: 'Done' }
  const additions = [complete, late, blocked]
  data.state.tasks.push(...additions)
  expect(
    (await request.put('/api/state', { headers: await teamHeaders(request), data })).ok(),
  ).toBeTruthy()
  try {
    await page.setViewportSize({ width: 320, height: 760 })
    await signIn(page, 'm5')
    await page.goto('/office/#board/' + project.id)
    await expect(page.getByRole('combobox', { name: 'Filter by sprint', exact: true })).toHaveCSS(
      'background-image',
      /url\(/,
    )

    const views = page.getByRole('group', { name: 'Task view' })
    const filters = page.getByRole('group', { name: 'Task filters' })
    const title = (task: Task) => page.getByRole('button', { name: task.title, exact: true })
    await expect(views.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByLabel('Find a task').fill(prefix)
    await expect(page.locator('.dl-task-link')).toHaveText([blocked.title, late.title, complete.title])
    await filters.getByRole('button', { name: /^Blocked/ }).click()
    await expect(title(blocked)).toBeVisible()
    await expect(title(late)).toHaveCount(0)
    await expect(
      page
        .getByLabel('Status of ' + blocked.title)
        .locator('option')
        .filter({ hasText: 'Done' }),
    ).toBeDisabled()
    await filters.getByRole('button', { name: /^Overdue/ }).click()
    await expect(title(complete)).toHaveCount(0)
    await expect(title(blocked)).toHaveCount(0)
    await expect(title(late)).toBeVisible()
    const owner = page.getByLabel('Assign ' + late.title, { exact: true })
    await owner.selectOption('m7')
    await expect(owner).toHaveValue('m7')
    await expect(owner).toBeEnabled()
    await page.getByLabel('Status of ' + late.title).selectOption('Review')
    await expect(page.getByLabel('Status of ' + late.title)).toHaveValue('Review')
    await views.getByRole('button', { name: 'Board' }).click()
    await expect(
      page.locator('.dl-lane').filter({ hasText: late.title }).getByRole('heading'),
    ).toContainText('Review')
    await expect(title(blocked)).toHaveCount(0)
    const card = page.locator('.dl-task').filter({ hasText: late.title })
    const inlineStatus = card.getByLabel('Status of ' + late.title)
    await expect(inlineStatus).toHaveCount(0)
    await card.getByRole('button', { name: 'Expand ' + late.title, exact: true }).press('Enter')
    await expect(inlineStatus).toHaveValue('Review')
    await page.getByRole('button', { name: 'Collapse all', exact: true }).click()
    await expect(inlineStatus).toHaveCount(0)
    await page.getByRole('button', { name: 'Expand all', exact: true }).click()
    await expect(inlineStatus).toHaveValue('Review')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await page.reload()
    await expect(owner).toHaveValue('m7')
    await expect(page.getByLabel('Status of ' + late.title)).toHaveValue('Review')
    await page.getByRole('button', { name: 'Plan sprint' }).click()
    const planning = page.getByRole('dialog', { name: 'Plan a sprint' })
    const workload = planning.getByRole('status', { name: 'Planned workload' })
    const blockers = data.state.tasks.filter(
      (t) =>
        t.projectId === project.id &&
        t.sprint === project.sprint &&
        !['Done', 'Backlog'].includes(t.status) &&
        t.blocked,
    ).length
    await expect(workload).toContainText(blockers + ' blocked')
    await planning.getByRole('checkbox', { name: new RegExp(blocked.title) }).uncheck()
    if (blockers === 1) await expect(workload).not.toContainText('blocked')
    else await expect(workload).toContainText(blockers - 1 + ' blocked')
    await planning.getByRole('button', { name: 'Cancel' }).click()
  } finally {
    const after = await read(request)
    after.state.tasks = after.state.tasks.filter((t) => !additions.some((a) => a.id === t.id))
    expect(
      (await request.put('/api/state', { headers: await teamHeaders(request), data: after })).ok(),
    ).toBeTruthy()
  }
})

test('a task link opens the correct board editor for delivery staff', async ({ page, request }) => {
  const task = (await read(request)).state.tasks.find((t) => t.assignee === 'm1')!
  await signIn(page, 'm2')
  await page.goto('/office/#board/task-' + task.id)
  const editor = page.getByRole('dialog', { name: 'Edit task' })
  await expect(editor.getByLabel('Task title')).toHaveValue(task.title)
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await expect(page).toHaveURL('/office/#board/' + task.projectId)
  await expect(page.getByLabel('Switch project')).toHaveValue(task.projectId)
})

test('a volunteer cannot use a task link to open assignment controls', async ({ page, request }) => {
  const task = (await read(request)).state.tasks.find((t) => t.assignee === 'm1')!
  await signIn(page, 'm7')
  await page.goto('/office/#board/task-' + task.id)
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Edit task' })).toHaveCount(0)
  await expect(page.getByText(task.title, { exact: true })).toHaveCount(0)
})
