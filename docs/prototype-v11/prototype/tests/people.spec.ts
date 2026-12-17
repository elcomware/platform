import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { signIn, teamHeaders } from './demo'

test('a mobile applicant reaches People, a signed contract and the Finance approval queue', async ({
  page,
  request,
}) => {
  test.setTimeout(60000)
  const id = randomUUID().slice(0, 8)
  const name = 'Demo applicant ' + id
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/office/#careers')
  await page.getByRole('button', { name: 'View Service designer and apply' }).click()
  await page.getByLabel('Full name').fill(name)
  await page.getByLabel('Email address').fill(id + '@example.org')
  await page.getByLabel('Relevant experience').fill('Revised the process for signing in guests.')
  await page.getByLabel('I am using fictional details.').check()
  await page.getByRole('button', { name: 'Submit demo application' }).click()
  await expect(page.getByRole('heading', { name: 'Application received' })).toBeVisible()
  expect(await page.locator('body').evaluate((e) => e.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 1360, height: 900 })
  await signIn(page, 'm8')
  await page.goto('/office/#people')
  await page.reload()
  const desk = page.locator('.people-desk')
  const press = (name: string) => desk.getByRole('button', { name, exact: true }).click()
  await press('Hiring')
  await press(name)
  for (const stage of ['Role fit', 'Practical exercise', 'Team interview']) {
    await expect(desk.getByRole('heading', { name: 'Interview · ' + stage })).toBeVisible()
    for (const field of ['score0', 'score1', 'score2'])
      await desk.locator('select[name=' + field + ']').selectOption('4')
    await desk.locator('[name=evidence]').fill('Sample submitted to the panel')
    await desk.locator('[name=notes]').fill('Clearly explained the revised process.')
    await press('Save interview and advance')
  }
  // The final interview is persisted before the panel can record a decision.
  // Wait for the new form to replace the previous interview's controls.
  await expect(desk.getByLabel('Monthly base in FCFA')).toBeVisible()
  await desk.getByLabel('Internal reason').fill('Panel recommendation')
  await desk.getByLabel('Monthly base in FCFA').fill('185000')
  await desk.getByLabel('Proposed start').fill(new Date().toISOString().slice(0, 10))
  await desk.getByLabel('Offer terms').fill('Full time, role based in Lomé.')
  await expect(desk.getByLabel('Internal reason')).toHaveValue('Panel recommendation')
  await press('Save decision')
  await expect(desk.getByRole('heading', { name: 'Accepted offer' })).toBeVisible()
  await expect(desk.getByRole('combobox', { name: 'Onboarding owner' })).toHaveValue('m8')
  await desk.getByRole('combobox', { name: 'Line manager' }).selectOption('m5')
  await desk.getByLabel('Candidate acceptance recorded').check()
  await press('Convert to employee')
  const handover = desk.getByRole('region', { name: 'Onboarding summary' })
  await expect(handover).toContainText('Mina Agbo')
  await expect(handover.getByRole('progressbar')).toHaveAttribute('max', '6')
  await press('Edit contract')
  await expect(desk.locator('input[name=base]')).toHaveValue('185000')
  await desk.getByLabel('Employment category').fill('Grade B')
  await desk.getByLabel('Contract status').selectOption('Signed')
  await press('Save contract')
  await press('Prepare payroll')
  await press('Submit to Finance')
  await expect(desk.locator('.suite-pill').filter({ hasText: 'Submitted' })).toBeVisible()
  const headers = await teamHeaders(request, 'm9')
  const snapshot = await (await request.get('/api/state', { headers })).json()
  expect(snapshot.state.payroll.vouchers).toContainEqual(
    expect.objectContaining({ name, net: 185000, status: 'Submitted' }),
  )
  expect(snapshot.state.people.candidates).toEqual([])
  const employee = snapshot.state.payroll.vouchers.find(
    (v: { name: string }) => v.name === name,
  ).employee
  expect(snapshot.state.members.some((m: { id: string }) => m.id === employee)).toBe(false)
  const fresh = async (id: string, path: string) => {
    const other = await page.context().newPage()
    await signIn(other, id)
    await other.goto('/office/#' + path)
    return other
  }
  const reviewer = await fresh('m9', 'payroll')
  await reviewer
    .getByRole('table', { name: 'Payment register' })
    .getByRole('button', { name, exact: true })
    .click()
  await reviewer.getByRole('combobox', { name: 'Decision', exact: true }).selectOption('approve')
  await reviewer.getByLabel('Finance note').fill('Reviewed the signed sample contract.')
  await reviewer.getByRole('button', { name: 'Confirm decision' }).click()
  await expect(reviewer.getByRole('button', { name: 'Open payslip' })).toBeVisible()
  await reviewer.close()
  const director = await fresh('m1', 'people/' + employee)
  await director.getByRole('button', { name: 'Enable employee demo' }).click()
  await expect(director.getByText('Enabled · Employee', { exact: true })).toBeVisible()
  await director.close()
  const staff = await fresh(employee, 'payroll')
  const table = staff.getByRole('table', { name: 'Payment register' })
  await expect(table.locator('tbody tr')).toHaveCount(1)
  await table.getByRole('button', { name, exact: true }).click()
  await expect(staff.getByRole('button', { name: 'Open payslip' })).toBeVisible()
  await expect(staff.getByRole('button', { name: 'Open branded voucher' })).toHaveCount(0)
  await staff.close()
})
