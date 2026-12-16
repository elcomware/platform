import { expect, test } from '@playwright/test'
import { demoTeam } from '../scripts/roles.mjs'

test('staff destinations wait for a role selection and explicit sign-in', async ({ page }) => {
  const staffRequests: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/state') staffRequests.push(r.headers()['x-demo-member'])
  })
  await page.addInitScript(() => localStorage.setItem('ew-person', 'm1'))
  await page.goto('/office/#finance')
  const title = page.getByRole('heading', { name: 'Team sign-in' })
  const submit = page.getByRole('button', { name: 'Sign in to demo' })
  await expect(title).toBeVisible()
  await expect(submit).toBeDisabled()
  for (const { name, role } of demoTeam) {
    await expect(page.getByRole('radio', { name: new RegExp(role + '.*' + name) })).toBeVisible()
  }
  await page.getByRole('radio', { name: /Volunteer/ }).check()
  await expect(submit).toBeEnabled()
  expect(staffRequests).toEqual([])
  await submit.click()
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await expect(page).toHaveURL('/office/#finance')
  expect(staffRequests[0]).toBe('m7')
  await page.reload()
  await expect(page.getByLabel('View as team member')).toHaveValue('m7')
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(title).toBeVisible()
  await expect(submit).toBeDisabled()
  await page.reload()
  await expect(title).toBeVisible()
  expect(staffRequests.every((id) => id === 'm7')).toBe(true)
  expect(await page.evaluate(() => sessionStorage.getItem('ew-demo-member'))).toBeNull()
})

test('a fresh tab sees the role picker, and an allowed deep link opens after sign-in', async ({
  page,
  context,
}) => {
  await page.goto('/office/#finance')
  const role = page.getByRole('radio', { name: /Revenue Officer/ })
  await role.check()
  await page.getByRole('button', { name: 'Sign in to demo' }).click()
  await expect(page.getByRole('heading', { name: 'Invoice register' })).toBeVisible()
  await expect(page).toHaveURL('/office/#finance')
  const next = await context.newPage()
  await next.goto('/office/')
  await expect(next.getByRole('heading', { name: 'Team sign-in' })).toBeVisible()
  await next.close()
})

test('the public client picker and its exit never open a staff session', async ({ page }) => {
  const staffRequests: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/state') staffRequests.push(r.url())
  })
  const preview = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/portal')
  await page.goto('/office/#portal')
  await expect(page.getByRole('heading', { name: 'Project progress' })).toBeVisible()
  const response = await preview
  expect(response.request().headers()['x-demo-member']).toBeUndefined()
  const { state } = await response.json()
  expect(state.entries).toBeUndefined()
  expect(state.projects.every((p: { clientAccess: boolean }) => p.clientAccess)).toBe(true)
  await page.getByRole('link', { name: 'Exit preview' }).click()
  await expect(page.getByRole('heading', { name: 'Team sign-in' })).toBeVisible()
  expect(staffRequests).toEqual([])
})

test('a phone can choose a role, work and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#overview')
  const volunteer = page.getByRole('radio', { name: /Volunteer/ })
  await expect(volunteer).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await volunteer.check()
  await page.getByRole('button', { name: 'Sign in to demo' }).click()
  await expect(page.getByRole('heading', { name: 'My assignments' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Team sign-in' })).toBeVisible()
})
