import { expect, test } from '@playwright/test'
import type { State } from '../src/office/model'
import { signIn } from './demo'

test('shared register sorts, pages, filters, applies a bulk action and anchors keyboard row actions', async ({
  page,
}) => {
  await signIn(page, 'm4')
  // Keep this UI fixture local to this page. Other suites can create leads without
  // changing the expected number of pages, and we never write to their records.
  let snapshot: { rev: number; state: State } | undefined
  await page.route('**/api/state', async (route) => {
    if (!snapshot) {
      const response = await route.fetch()
      expect(response.ok()).toBeTruthy()
      const data: { rev: number; state: State } = await response.json()
      data.state.leads = Array.from({ length: 12 }, (_, index) => ({
        id: 'table-' + index,
        organisation: 'Studio ' + (12 - index),
        name: 'Contact ' + index,
        contact: 'table-' + index + '@example.org',
        preferred: 'email',
        service: 'identity',
        objective: 'Update the brand',
        budget: '',
        timeframe: 'flexible',
        goal: 'unsure',
        source: index % 2 ? 'Referral' : 'Event',
        created: new Date().toISOString(),
        stage: 'New',
        owner: 'm1',
        nextAction: 'Call',
        followUp: '',
        activities: [],
      }))
      snapshot = data
    }
    if (route.request().method() === 'PUT') {
      snapshot = { rev: snapshot.rev + 1, state: route.request().postDataJSON().state }
    }
    await route.fulfill({ json: snapshot })
  })
  await page.goto('/office/#crm')
  await page.getByRole('button', { name: 'List view' }).click()
  const region = page.getByRole('region', { name: 'Opportunity register', exact: true })
  const button = (name: string) => region.getByRole('button', { name, exact: true })
  const rows = region.locator('tbody tr')
  const jump = region.getByLabel('Go to page')
  const selectPage = region.getByLabel('Select page', { exact: true })
  await expect(rows).toHaveCount(10)
  await region.getByLabel('Rows per page').selectOption('5')
  await expect(rows).toHaveCount(5)
  await button('Organisation').click()
  await expect(region.getByRole('columnheader', { name: 'Organisation' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(rows.first().getByRole('button', { name: 'Studio 1', exact: true })).toBeVisible()
  await button('Next page').click()
  await expect(jump).toHaveValue('2')
  await expect(rows.first()).toContainText('Studio 6')
  await button('Last page').click()
  await expect(rows).toHaveCount(2)
  await expect(button('Next page')).toBeDisabled()
  await button('Previous page').click()
  await expect(jump).toHaveValue('2')
  await button('First page').click()
  await expect(jump).toHaveValue('1')
  await jump.fill('3')
  await jump.press('Enter')
  await expect(rows.first()).toContainText('Studio 11')
  await button('Organisation').click()
  await expect(jump).toHaveValue('1')
  await expect(rows.first()).toContainText('Studio 12')

  await region.getByLabel('Search Opportunity register').fill('studio 12')
  await expect(rows).toHaveCount(1)
  await button('Clear filters').click()
  await button('Filters').click()
  await region.getByRole('combobox', { name: 'Source' }).selectOption({ label: 'Referral' })
  await expect(region.getByText('1–5 of 6', { exact: true })).toBeVisible()
  await selectPage.check()
  await button('Select all 6').click()
  await button('Next page').click()
  await expect(rows).toHaveCount(1)
  await expect(selectPage).toBeChecked()
  await button('Assign open enquiries to me').click()
  await expect(page.getByText('Open enquiries assigned to you', { exact: true })).toBeVisible()
  expect(snapshot!.state.leads.filter((l) => l.owner === 'm4').map((l) => l.source)).toEqual(
    Array(6).fill('Referral'),
  )
  await expect(selectPage).not.toBeChecked()
  await button('Clear filters').click()

  const label = 'Actions for Studio 12'
  const trigger = button(label)
  await trigger.scrollIntoViewIfNeeded()
  const anchor = (await trigger.boundingBox())!
  await trigger.click()
  const menu = page.getByRole('dialog', { name: label })
  await expect(menu).toBeVisible()
  const box = (await menu.boundingBox())!
  expect(Math.abs(box.x + box.width - anchor.x - anchor.width)).toBeLessThan(12)
  const above = anchor.y - box.y - box.height
  const below = box.y - anchor.y - anchor.height
  expect(Math.min(Math.abs(above), Math.abs(below))).toBeLessThan(12)
  await expect(menu.getByRole('button', { name: 'View details' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await expect(menu).toBeVisible()
  await page.keyboard.press('End')
  await expect(menu.getByRole('button', { name: 'Start discovery' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu).toBeHidden()
  await expect(rows.first()).toContainText('Discovery')
})
