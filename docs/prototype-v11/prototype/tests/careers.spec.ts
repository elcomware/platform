import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { teamHeaders } from './demo'

test('a public visitor can apply from About and reach the hiring team', async ({ page, request }) => {
  await page.goto('/en/')
  await expect(page.locator('footer a[href="/en/careers/"]')).toHaveCount(1)
  const about = page.locator('.primary [data-group="about"]')
  await about.locator('summary').click()
  await about.locator('[data-nav-id="careers"]').click()
  await expect(page).toHaveURL(/\/en\/careers\/$/)
  await expect(page.getByRole('heading', { name: 'Open positions' })).toBeVisible()
  await page.getByRole('button', { name: 'View Service designer and apply' }).click()
  await expect(page).toHaveURL(/job=sample-service-designer/)
  await expect(page.getByRole('heading', { name: 'What we look for' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Interview stages' })).toBeVisible()
  const email = randomUUID() + '@example.org'
  const form = page.getByRole('form', { name: 'Apply for this role' })
  await form.getByLabel('Full name').fill('Fictional applicant')
  await form.getByLabel('Email address').fill(email)
  await form.getByLabel('Relevant experience').fill('Tested a new way for families to find the library.')
  await form.getByLabel('I am using fictional details.').check()
  await form.getByRole('button', { name: 'Submit demo application' }).click()
  await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible()
  const headers = await teamHeaders(request, 'm8')
  const data = await (await request.get('/api/state', { headers })).json()
  try {
    expect(data.state.people.candidates).toContainEqual(
      expect.objectContaining({
        job: 'sample-service-designer',
        email,
        source: 'Careers page',
        status: 'In review',
      }),
    )
  } finally {
    data.state.people.candidates = data.state.people.candidates.filter(
      (candidate: { email: string }) => candidate.email !== email,
    )
    expect((await request.put('/api/state', { headers, data })).ok()).toBeTruthy()
  }
})

test('mobile applicants can open a French position and keep it when switching to Arabic', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/fr/')
  await page.locator('#menu-toggle').click()
  const about = page.locator('#mobile-nav [data-group="about"]')
  await about.locator('summary').click()
  await about.locator('[data-nav-id="careers"]').click()
  await expect(page).toHaveURL(/\/fr\/careers\/$/)
  await page.getByRole('button', { name: /Voir le poste de designer de services/i }).click()
  await expect(page.getByRole('heading', { name: 'Postuler à ce poste' })).toBeVisible()
  expect(await page.locator('body').evaluate((e) => e.scrollWidth <= innerWidth)).toBeTruthy()
  const picker = page.locator('[data-locale-picker]')
  await picker.locator('summary').click()
  await picker.locator('[hreflang=ar]').click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page).toHaveURL(/job=sample-service-designer/)
  await expect(page.getByRole('heading', { name: 'التقدّم لهذه الوظيفة' })).toBeVisible()
  expect(await page.locator('body').evaluate((e) => e.scrollWidth <= innerWidth)).toBeTruthy()
})

test('a retry distinguishes an unavailable posting from a server error', async ({ page }) => {
  let first = true
  await page.route('**/api/jobs', async (route) => {
    if (first) {
      first = false
      return route.fulfill({ status: 503 })
    }
    return route.fulfill({ json: { jobs: [] } })
  })
  await page.goto('/en/careers/?job=closed-role')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByText('This role is no longer available.')).toBeVisible()
  await expect(page.getByText('No positions are currently open.', { exact: false })).toBeVisible()
  await expect(page.locator('.vac-board form')).toHaveCount(0)
})
