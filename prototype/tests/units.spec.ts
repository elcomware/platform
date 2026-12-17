import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { signIn } from './demo'

test('an operational action reaches a second reviewer and the correct annual objective', async ({
  page,
  context,
}) => {
  const label = 'Queue review ' + randomUUID().slice(0, 8)
  await signIn(page, 'm2')
  await page.goto('/office/#units')
  await page.getByLabel('Plan year').selectOption('2027')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Change request').click()
  await page.getByLabel('Action title').fill(label)
  await page.getByLabel('Work and next step').fill('Check the revised handover.')
  await page.getByLabel('Evidence or record reference').fill('Completed test report 12')
  await button('Save action').click()
  await button('Submit for review').click()
  await expect(button('Submit for review')).toHaveCount(0)
  await expect(button('Approve')).toHaveCount(0)
  const reviewer = await context.newPage()
  await signIn(reviewer, 'm1')
  await reviewer.goto('/office/#units')
  await reviewer.getByRole('button', { name: 'Technology · ' + label, exact: true }).click()
  await reviewer.getByLabel('Decision rationale').fill('Test records verified.')
  await reviewer.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(reviewer.getByText('Review · Test records verified.')).toBeVisible()
  await reviewer.close()
  await page.reload()
  await page.getByLabel('Plan year').selectOption('2027')
  await page.getByRole('button', { name: 'Actions for ' + label, exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /View|Open/ })
    .first()
    .click()
  await button('Mark complete').click()
  await expect(button('Mark complete')).toHaveCount(0)
  await button('View objective').click()
  await expect(
    page.getByRole('table', { name: 'Work linked to this objective' }).getByText(label),
  ).toBeVisible()
})
