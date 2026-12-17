import { clientSignIn } from './demo'
import { teamHeaders } from './demo'
import { signIn } from './demo'
import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import type { State } from '../src/office/model'

async function records(request: APIRequestContext): Promise<State> {
  const result = await request.get('/api/state', { headers: await teamHeaders(request) })
  expect(result.ok()).toBeTruthy()
  return (await result.json()).state
}

async function sharedProject(request: APIRequestContext) {
  const state = await records(request)
  const project = state.projects.find(
    (p) => p.clientAccess && state.leads.some((l) => l.id === p.leadId),
  )
  if (!project) throw new Error('The demo needs a shared project linked to its initial brief.')
  return project
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('the system map connects all nine modules to a client journey and its sprint', async ({
  page,
  request,
}) => {
  const project = await sharedProject(request)
  await page.goto('/office/#ecosystem')
  const map = page.getByRole('group', { name: 'Proposed production architecture' })
  await expect(map.getByRole('heading', { name: 'Business operations platform' })).toBeVisible()
  for (const [name, route] of Object.entries({
    CRM: 'crm',
    Projects: 'projects',
    Scrum: 'board',
    Documents: 'documents',
    Finance: 'finance',
    Support: 'support',
    Marketing: 'marketing',
    Team: 'team',
    Reporting: 'reports',
  })) {
    await expect(map.getByRole('link', { name, exact: true })).toHaveAttribute('href', '#' + route)
  }
  for (const provider of ['HubSpot', 'Slack', 'Asana', 'WhatsApp', 'GitHub']) {
    await expect(map.getByRole('link', { name: new RegExp('^' + provider) })).toHaveAttribute(
      'href',
      '#integrations/' + provider.toLowerCase(),
    )
  }
  await page.getByRole('link', { name: 'Client journey', exact: true }).click()
  await expect(page).toHaveURL('/office/#ecosystem/journey')
  await page.getByLabel('Choose an enquiry').selectOption(project.leadId)
  await expect(page.getByRole('link', { name: 'Open CRM record', exact: true })).toHaveAttribute(
    'href',
    '#crm/' + project.leadId,
  )
  await page.getByRole('button', { name: 'Next stage', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Open conversation', exact: true })).toHaveAttribute(
    'href',
    '#inbox/' + project.leadId,
  )
  await page
    .getByRole('navigation', { name: 'Journey stages' })
    .getByRole('button', { name: /^Delivery/ })
    .click()
  await page.getByRole('link', { name: 'Open sprint board', exact: true }).click()
  await expect(page).toHaveURL('/office/#board/' + project.id)
  await expect(page.getByLabel('Switch project')).toHaveValue(project.id)
  await expect(page.getByLabel('Filter by sprint')).toBeVisible()
})

test('a client support request and staff response survive a new visit to the portal', async ({
  page,
  request,
}) => {
  const project = await sharedProject(request)
  const subject = 'Admissions checklist ' + randomUUID().slice(0, 8)
  const question = 'Can we use a second language for the document list?'
  const answer = 'Yes. The French version is available in the language menu.'
  const portal = '/office/#portal/' + project.id
  const support = page
    .getByRole('navigation', { name: 'Client portal' })
    .getByRole('button', { name: 'Support', exact: true })
  await clientSignIn(page, project.id)
  await page.goto(portal)
  await support.click()
  await page.getByRole('button', { name: 'New request', exact: true }).click()
  await page.getByRole('textbox', { name: 'Subject', exact: true }).fill(subject)
  await page.getByRole('textbox', { name: 'Details', exact: true }).fill(question)
  await page.getByRole('button', { name: 'Send request', exact: true }).click()
  await expect(page.getByRole('heading', { name: subject, exact: true })).toBeVisible()
  const ticket = (await records(request)).tickets?.find((t) => t.title === subject)
  expect(ticket).toMatchObject({ projectId: project.id, status: 'Open', body: question })
  await page.goto('/office/#support/' + ticket!.id)
  await expect(page.getByRole('combobox', { name: 'Request status', exact: true })).toHaveValue('Open')
  await expect(page.getByText(question, { exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Reply to client', exact: true }).fill(answer)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.locator('article p').filter({ hasText: answer })).toBeVisible()
  const updated = (await records(request)).tickets?.find((t) => t.id === ticket!.id)
  expect(updated?.replies?.map((reply) => reply.body)).toEqual([answer])
  await page.goto(portal)
  await page.reload()
  await support.click()
  await page.getByRole('button').filter({ hasText: subject }).click()
  await expect(page.getByRole('heading', { name: subject, exact: true })).toBeVisible()
  await expect(page.locator('article p').filter({ hasText: answer })).toBeVisible()
})

test('a project without client access does not expose its details in the portal', async ({
  page,
  request,
}) => {
  const project = (await records(request)).projects.find((p) => !p.clientAccess)
  if (!project) throw new Error('The demo needs a project with client access turned off.')
  await clientSignIn(page, '@guest')
  await page.goto('/office/#portal/' + project.id)
  await expect(page.getByRole('heading', { name: 'Client access is closed' })).toBeVisible()
  const options = page.getByLabel('Select client project').locator('option')
  expect(
    await options.evaluateAll((items) => items.map((item) => item.getAttribute('value'))),
  ).not.toContain(project.id)
  await expect(page.getByRole('heading', { name: project.name, exact: true })).toHaveCount(0)
})

async function pageOverflow(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready
    // Local scrolling inside a timeline or a board is allowed. The page must fit.
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
}
for (const viewport of [
  { width: 390, height: 844 },
  { width: 1360, height: 900 },
]) {
  test('the connected workspace fits a ' + viewport.width + 'px viewport', async ({ page, request }) => {
    await page.setViewportSize(viewport)
    const project = await sharedProject(request)
    const heading = (name: string) => page.getByRole('heading', { name, exact: true })
    await clientSignIn(page, project.id)
    const pages = [
      ['overview', heading('Active workflow pipelines')],
      ['ecosystem', heading('Business operations platform')],
      ['ecosystem/journey', heading('Follow an enquiry')],
      ['finance', heading('Invoice register')],
      ['documents', heading('Project library')],
      ['marketing', heading('Campaign schedule')],
      ['team', heading('Assignments')],
      ['reports', heading('Project performance')],
      ['cms', page.getByLabel('Search both languages')],
      ['crm', page.getByLabel('Search enquiries')],
      ['board/' + project.id, page.getByLabel('Filter by sprint')],
      ['support', page.getByLabel('Search requests')],
      ['portal/' + project.id, heading('Project progress')],
    ] as const
    for (const [path, ready] of pages) {
      await test.step(path, async () => {
        await page.goto('/office/#' + path)
        await expect(ready).toBeVisible()
        expect
          .soft(await pageOverflow(page), 'Page overflow at ' + path + ' on ' + viewport.width + 'px')
          .toBeLessThanOrEqual(1)
      })
    }
  })
}

test('report charts can be narrowed by project, period and month', async ({ page }) => {
  await page.goto('/office/#reports')
  const graph = page.getByRole('region', { name: 'Billing trends' })
  await expect(graph.locator('.rep-tick span').first()).toHaveCSS('white-space', 'nowrap')
  await expect(page.locator('.ew-table th.et-action').first()).toHaveCSS('white-space', 'nowrap')
  await graph.getByLabel('Billing project').selectOption({ index: 1 })
  await graph.getByLabel('Billing period').selectOption('12')
  const points = graph.locator('.rep-plot button')
  await expect(points).toHaveCount(12)
  await points.last().click()
  await expect(points.last()).toHaveAttribute('aria-pressed', 'true')
  await graph.getByRole('button', { name: 'Show period' }).click()
  await expect(points.last()).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.rep-mix li')).toHaveCount(5)
  await expect(page.locator('.rep-task li')).toHaveCount(5)
})
