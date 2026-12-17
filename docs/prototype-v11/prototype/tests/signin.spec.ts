import { expect, test } from '@playwright/test'

test('staff destinations wait for a role selection and explicit sign-in', async ({ page }) => {
  const staffRequests: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/state')
      staffRequests.push(r.headers()['x-workspace-session'])
  })
  await page.addInitScript(() => localStorage.setItem('ew-person', 'm1'))
  await page.goto('/office/#finance')
  const title = page.getByRole('heading', { name: 'Team sign-in' })
  const submit = page.getByRole('button', { name: 'Sign in' })
  await expect(title).toBeVisible()
  await expect(submit).toBeDisabled()
  const role = page.getByLabel('Demo accounts')
  await role.selectOption('m7')
  await page.locator('#ew-password').fill('wrong')
  await submit.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await role.selectOption('m6')
  await role.selectOption('m7')
  await expect(submit).toBeEnabled()
  expect(staffRequests).toEqual([])
  await submit.click()
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await expect(page).toHaveURL('/office/#finance')
  expect(staffRequests[0]).toHaveLength(72)
  await page.reload()
  await expect(page.getByLabel('View as team member')).toHaveValue('m7')
  await expect(page.getByRole('heading', { name: 'Access restricted' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(title).toBeVisible()
  await expect(submit).toBeDisabled()
  await page.reload()
  await expect(title).toBeVisible()
  expect(staffRequests.every((id) => id === staffRequests[0])).toBe(true)
  expect(await page.evaluate(() => sessionStorage.getItem('ew-session-staff'))).toBeNull()
})

test('a fresh tab sees the role picker, and an allowed deep link opens after sign-in', async ({
  page,
  context,
}) => {
  await page.goto('/office/#finance')
  await page.getByLabel('Demo accounts').selectOption('m6')
  await page.getByRole('button', { name: 'Sign in' }).click()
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
  await expect(page.getByRole('heading', { name: 'Client sign-in' })).toBeVisible()
  await page.getByLabel('Demo accounts').selectOption('p1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Project progress' })).toBeVisible()
  const response = await preview
  expect(response.request().headers()['x-workspace-session']).toHaveLength(72)
  const { state } = await response.json()
  expect(state.projects).toHaveLength(1)
  expect(state.entries).toBeUndefined()
  expect(state.projects.every((p: { clientAccess: boolean }) => p.clientAccess)).toBe(true)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Client sign-in' })).toBeVisible()
  await page.getByLabel('Demo accounts').selectOption('@guest')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Client access is closed' })).toBeVisible()
  expect(staffRequests).toEqual([])
})

test('a phone can choose a role, work and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#overview')
  const volunteer = page.getByLabel('Demo accounts')
  await expect(volunteer).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Use dark mode' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await volunteer.selectOption('m7')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'My assignments' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Team sign-in' })).toBeVisible()
})

test('session scopes and server revocation cannot be bypassed with a role header', async ({
  request,
}) => {
  expect((await request.get('/api/state', { headers: { 'x-demo-member': 'm1' } })).status()).toBe(403)
  for (const scope of ['staff', 'client']) {
    const { accounts } = await (await request.get('/api/accounts?scope=' + scope)).json()
    const { email, password } = accounts[0]
    expect(
      (await request.post('/api/login', { data: { email, password: 'invalid', scope } })).status(),
    ).toBe(401)
    const { token } = await (
      await request.post('/api/login', { data: { email, password, scope } })
    ).json()
    const headers = { 'X-Workspace-Session': token }
    const allowed = scope === 'staff' ? '/api/state' : '/api/portal'
    expect((await request.get(allowed, { headers })).status()).toBe(200)
    expect(
      (await request.get(scope === 'staff' ? '/api/portal' : '/api/state', { headers })).status(),
    ).toBe(403)
    await request.post('/api/logout', { headers })
    expect((await request.get(allowed, { headers })).status()).toBe(403)
  }
})
