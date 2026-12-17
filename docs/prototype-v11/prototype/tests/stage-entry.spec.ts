import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { signIn } from './demo'

async function preview(page: Page, request: APIRequestContext, offerIds: string[]) {
  const id = randomUUID()
  const brief = await request.post('/api/brief', {
    data: {
      id,
      offerIds,
      service: offerIds.length > 1 ? 'unsure' : 'environment',
      name: 'Project reviewer',
      organisation: 'Example College',
      preferred: 'email',
      contact: 'project@example.org',
      goal: 'upgrade',
      timeframe: 'quarter',
      objective: 'Train admissions staff to support students.',
    },
  })
  expect(brief.ok()).toBeTruthy()
  await page.goto('/office/#crm/' + id)
  await page.getByRole('button', { name: 'Create proposal', exact: true }).click()
  const shared = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname === '/api/state',
  )
  await page.getByRole('button', { name: 'Share for review', exact: true }).click()
  expect((await shared).ok()).toBeTruthy()
  await expect(page).not.toHaveURL('/office/#proposals/' + id)
  await page.reload()
  await page.getByRole('button', { name: 'Client preview', exact: true }).click()
  return page.getByRole('button', { name: 'Accept and create project' })
}

test('a sales officer can start training directly without creating a discovery project', async ({
  page,
  request,
}) => {
  await signIn(page, 'm4')
  const accept = await preview(page, request, ['offer-training'])
  await expect(page.getByLabel('Which work should we start with?')).toHaveCount(0)
  await accept.click()
  await expect(page.locator('.ra-progress')).toContainText('Deploy')
  await expect(page.locator('.ra-progress')).toContainText('0 / 3 tasks complete')
})

test('mixed scope starts where the client chooses and progress reflects actual tasks', async ({
  page,
  request,
}) => {
  await signIn(page)
  const accept = await preview(page, request, ['offer-training', 'offer-technology'])
  await expect(accept).toBeDisabled()
  const choice = page.getByLabel('Which work should we start with?')
  await expect(choice.locator('option[value="Discover"]')).toHaveCount(0)
  await choice.selectOption('Develop')
  await accept.click()
  await expect(page).toHaveURL(/\/office\/#projects\//)
  await expect(page.locator('.dl-head .dl-badge')).toHaveText('Develop')
  await expect(page.getByRole('button', { name: 'Move to Deploy' })).toHaveCount(0)
  const id = new URL(page.url()).hash.split('/')[1]
  await page.getByRole('button', { name: 'Enable client access' }).click()
  await expect(page.getByRole('button', { name: 'Revoke access' })).toBeVisible()
  await page.goto('/office/#portal/' + id)
  await page.getByLabel('Demo accounts').selectOption(id)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const progress = page.locator('.cp-journey')
  await expect(progress).toContainText('Develop')
  await expect(progress).toContainText('0 of 3 tasks complete')
  await expect(progress).not.toContainText(/Discover|Deploy/)
})
