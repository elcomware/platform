import { teamHeaders } from './demo'
import { signIn } from './demo'
import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import type { State } from '../src/office/model'

async function workspace(request: APIRequestContext): Promise<State> {
  const response = await request.get('/api/state', { headers: await teamHeaders(request) })
  expect(response.ok()).toBeTruthy()
  return (await response.json()).state
}

async function saveUsing(page: Page, button: string) {
  const response = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname === '/api/state',
  )
  await page.getByRole('button', { name: button, exact: true }).click()
  expect((await response).ok()).toBeTruthy()
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})
test('a website brief becomes a priced proposal, then one delivery project and three tasks', async ({
  request,
  page,
}) => {
  const id = randomUUID()
  const data = {
    id,
    name: 'Sample Reviewer',
    organisation: 'Sample Admissions Office',
    contact: 'admissions@example.org',
    preferred: 'email',
    service: 'identity',
    goal: 'launch',
    timeframe: 'quarter',
    objective: 'Organise the bilingual admissions materials for September.',
  }
  const first = await request.post('/api/brief', { data })
  expect(first.ok()).toBeTruthy()
  // Replaying the same submission should not create another enquiry or inbox thread.
  expect((await request.post('/api/brief', { data })).ok()).toBeTruthy()
  const before = await workspace(request)
  expect(before.leads.filter((l) => l.id === id)).toHaveLength(1)
  expect(before.messages.filter((m) => m.leadId === id)).toHaveLength(1)
  await page.goto('/office/#crm/' + id)
  await expect(page.getByText(data.objective, { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Create proposal', exact: true }).click()
  const title = 'Bilingual admissions identity'
  await page.getByLabel('Proposal title', { exact: true }).fill(title)
  await page.getByLabel('Quantity', { exact: true }).fill('2')
  await page.getByLabel('Unit price (FCFA)', { exact: true }).fill('175000')
  await saveUsing(page, 'Share for review')
  const shared = await workspace(request)
  const quote = shared.quotes.find((q) => q.leadId === id)!
  expect(quote).toMatchObject({ status: 'Shared', title, items: [{ qty: 2, price: 175000 }] })
  expect(shared.leads.find((l) => l.id === id)?.stage).toBe('Proposal')
  expect(shared.projects.some((p) => p.leadId === id)).toBe(false)
  await expect(page).toHaveURL('/office/#proposals/' + quote.id)
  // A fresh visit exercises persistence and always starts in the team view.
  await page.reload()
  await page
    .locator('.sales-root:not(.sales-print)')
    .getByRole('button', { name: 'Client preview', exact: true })
    .click()
  await saveUsing(page, 'Accept and create project')
  const after = await workspace(request)
  const projects = after.projects.filter((p) => p.leadId === id)
  expect(projects).toHaveLength(1)
  expect(projects[0]).toMatchObject({ name: title, client: data.organisation, stage: 'Discover' })
  expect(after.leads.find((l) => l.id === id)?.stage).toBe('Won')
  expect(after.quotes.find((q) => q.id === quote.id)?.status).toBe('Accepted')
  const tasks = after.tasks.filter((t) => t.projectId === projects[0].id)
  expect(tasks).toHaveLength(3)
  expect(tasks.every((t) => t.assignee === projects[0].owner && t.sprint === projects[0].sprint)).toBe(
    true,
  )
  await expect(page).toHaveURL('/office/#projects/' + projects[0].id)
  await page.goto('/office/#proposals/' + quote.id)
  await expect(
    page
      .locator('.sales-root:not(.sales-print)')
      .getByRole('button', { name: 'Open project', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Accept and create project', exact: true })).toHaveCount(
    0,
  )
})

test('an offer keeps draft pricing private until publish and restores the original amount', async ({
  request,
  page,
}) => {
  const id = 'offer-identity'
  async function publicPrice(): Promise<number> {
    const response = await request.get('/api/public')
    expect(response.ok()).toBeTruthy()
    const data = await response.json()
    expect(data).not.toHaveProperty('leads')
    const entry = data.entries.find((entry: { id: string }) => entry.id === id)
    expect(entry).not.toHaveProperty('draft')
    expect(entry).not.toHaveProperty('history')
    return entry.published.price
  }
  const original = await publicPrice()
  const price = original + 12500
  await page.goto('/office/#offers/' + id)
  const fee = page.locator('input[name="price"]')
  await expect(fee).toHaveValue(String(original))
  await fee.fill(String(price))
  await saveUsing(page, 'Save draft')
  expect((await workspace(request)).entries.find((e) => e.id === id)?.draft.price).toBe(price)
  expect(await publicPrice()).toBe(original)
  await saveUsing(page, 'Publish')
  expect(await publicPrice()).toBe(price)
  await page.reload()
  await expect(fee).toHaveValue(String(price))
  await fee.fill(String(original))
  await saveUsing(page, 'Publish')
  expect(await publicPrice()).toBe(original)
})

test('a combined brief keeps the visitor’s final selection and item prices through to the draft proposal', async ({
  page,
  request,
}) => {
  const original = await workspace(request)
  const offer = (id: string) => original.entries.find((e) => e.id === id)!.published!
  await page.goto('/en/pricing/')
  const planner = page.locator('#pricing')
  const select = async (id: string) =>
    planner
      .locator('.fr-offers.is-current button')
      .filter({ hasText: offer(id).en.title })
      .click()
  await select('offer-voice')
  await planner.locator('.fr-pricing-nav button[aria-controls="fr-pricing-technology"]').click()
  await select('offer-software')
  await planner.locator('.fr-pricing-nav button[aria-controls="fr-pricing-environment"]').click()
  await select('offer-launch')
  await planner.getByRole('link', { name: 'Prepare my brief' }).click()
  await expect(page.locator('#brief-items > div')).toHaveCount(3)
  await page.locator('#brief-items button').last().click()
  await expect(page.locator('#brief-items > div')).toHaveCount(2)
  await expect(page.locator('#objective')).not.toHaveValue(/Launch & migration/)
  await expect(page.locator('#service')).toHaveValue('unsure')
  await page.locator('#goal').selectOption('upgrade')
  await page.locator('#timeframe').selectOption('quarter')
  await page.locator('#name').fill('Fictional reviewer')
  await page.locator('#contact-detail').fill('review@example.org')
  await page.locator('#brief-submit').click()
  await page.locator('#view-lead').click()
  await page.getByRole('button', { name: 'Create proposal', exact: true }).click()
  const lines = page.locator('.sales-item')
  await expect(lines).toHaveCount(2)
  for (const [i, id] of ['offer-voice', 'offer-software'].entries()) {
    await expect(lines.nth(i).getByLabel('Deliverable', { exact: true })).toHaveValue(offer(id).en.title)
    await expect(lines.nth(i).getByLabel('Unit price (FCFA)', { exact: true })).toHaveValue(
      String(offer(id).price),
    )
  }
})
