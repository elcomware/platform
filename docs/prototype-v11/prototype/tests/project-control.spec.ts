import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { signIn, teamHeaders } from './demo'
import { today, type State } from '../src/office/model'
import { shift } from '../src/office/projectMeasures'

test('project controls connect live task dates, acceptance checks and delivery evidence', async ({
  page,
  request,
}) => {
  const id = randomUUID(),
    first = randomUUID(),
    next = randomUUID()
  const headers = await teamHeaders(request)
  const read = async (): Promise<{ rev: number; state: State }> =>
    (await request.get('/api/state', { headers })).json()
  const start = today(),
    finish = shift(start, 14)
  const data = await read()
  data.state.projects.push({
    id,
    leadId: '',
    client: 'Demo workshop',
    name: 'Equipment setup',
    description: 'Install the allocated desks',
    owner: 'm5',
    due: finish,
    stage: 'Deploy',
    sprint: 'Opening week',
    sprintGoal: 'Set up the workstations',
    clientAccess: false,
    versions: [],
  })
  for (const [key, title] of [
    [first, 'Prepare desks'],
    [next, 'Check desks'],
  ]) {
    data.state.tasks.push({
      id: key,
      projectId: id,
      title,
      description: '',
      assignee: 'm5',
      sprint: 'Opening week',
      due: shift(start, key === first ? 4 : 9),
      priority: 'Medium',
      blocked: '',
      status: key === first ? 'Done' : 'To do',
      points: 4,
    })
  }
  expect((await request.put('/api/state', { headers, data })).ok()).toBeTruthy()
  try {
    await signIn(page, 'm5')
    await page.goto('/office/#projects/' + id)
    await page.getByRole('button', { name: 'Controls & Gantt' }).click()
    const desk = page.locator('.pc')
    const button = (name: string) => desk.getByRole('button', { name, exact: true })
    const tab = async (name: string) =>
      desk.locator('.pc-tabs').getByRole('button', { name, exact: true }).click()
    await desk.getByLabel('Acceptance criteria').fill('A workstation passes a user fit check.')
    await button('Save baseline').click()
    await expect(desk.getByRole('heading', { name: 'Original baseline' })).toBeVisible()
    await tab('Gantt')
    await button('Check desks').click()
    await desk.getByLabel('Task start').fill(shift(start, 5))
    await desk.getByLabel('Predecessor').selectOption(first)
    await button('Save schedule').click()
    await expect(desk.locator('.pc-axis path')).toHaveCount(1)
    await button('Register').click()
    await expect(desk.getByRole('table', { name: 'Schedule register' })).toBeVisible()
    await button('Milestones').click()
    await expect(desk.getByLabel('Milestone name')).toBeVisible()
    await button('Timeline').click()
    await expect(desk.getByLabel('Predecessor')).toHaveValue(first)
    await tab('Forecast')
    const impact = desk.locator('.pc-value').first()
    const before = await impact.innerText()
    await desk.getByRole('slider', { name: 'Review allowance' }).press('End')
    await expect(impact).not.toHaveText(before)
    await button('Delivery log').click()
    await desk.getByLabel('Work or test run').fill('Fit review')
    await desk.getByLabel('Checks run').fill('4')
    await desk.getByLabel('Checks passed').fill('4')
    await button('Record delivery log').click()
    await expect(desk.getByRole('table', { name: 'Actuals' })).toContainText('Fit review')
    await tab('Control matrix')
    await desk.getByRole('button', { name: /File test results/ }).click()
    await desk.getByLabel('Control status').selectOption('Verified')
    await desk.getByLabel('Evidence or decision').fill('Signed check sheet available at reception.')
    await button('Save control').click()
    await expect(desk.getByText('1 verified', { exact: true })).toBeVisible()
    await tab('Handover')
    await expect(desk.getByText('Finish the remaining tasks')).toBeVisible()
    await page.setViewportSize({ width: 360, height: 770 })
    await page.reload()
    await expect(desk.getByRole('heading', { name: 'Original baseline' })).toBeVisible()
    await tab('Gantt')
    await expect(desk.locator('.pc-axis path')).toHaveCount(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    const persisted = (await read()).state.controls?.plans.find((p) => p.id === id)
    expect(persisted?.checks[0].passed).toBe(4)
    expect(persisted?.cells[0].state).toBe('Verified')
    expect(persisted?.schedule[0].predecessor).toBe(first)
  } finally {
    const restore = await read()
    restore.state.tasks = restore.state.tasks.filter((t) => t.projectId !== id)
    restore.state.projects = restore.state.projects.filter((p) => p.id !== id)
    if (restore.state.controls)
      restore.state.controls.plans = restore.state.controls.plans.filter((p) => p.id !== id)
    expect((await request.put('/api/state', { headers, data: restore })).ok()).toBeTruthy()
  }
})
