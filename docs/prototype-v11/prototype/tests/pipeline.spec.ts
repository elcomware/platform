import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { signIn } from './demo'

async function persist(page: Page, button: string) {
  const write = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname === '/api/state',
  )
  await page.getByRole('button', { name: button, exact: true }).click()
  expect((await write).ok()).toBeTruthy()
}

test('a sourced opportunity carries the need and deliverables into a proposal without importing duplicates', async ({
  page,
}) => {
  const id = randomUUID().slice(0, 8)
  const email = 'prospect-' + id + '@example.org'
  const account = 'College ' + id
  await signIn(page, 'm4')
  await page.goto('/office/#crm')
  await expect(page.getByRole('combobox', { name: 'Filter by owner', exact: true })).toHaveCSS(
    'background-image',
    /url\(/,
  )

  await page.getByRole('button', { name: 'Import prospects', exact: true }).click()
  await page
    .getByLabel('Prospect rows')
    .fill(
      [
        'name,organisation,contact,source,need,deliverables',
        'Jules Demo,' +
          account +
          ',' +
          email +
          ',Referral,"Admissions, check-in and routing",Admission portal|Staff guide',
        'Duplicate,' + account + ',' + email.toUpperCase() + ',Referral,Duplicate record,Ignored',
        'Test,' + account + ',bad,Referral,Bad address,Ignored',
      ].join('\n'),
    )
  await page.getByRole('button', { name: 'Review import' }).click()
  await expect(page.getByText('1 ready · 2 skipped')).toBeVisible()
  await expect(page.getByText('Duplicate contact', { exact: true })).toBeVisible()
  await persist(page, 'Import 1 prospect')
  const card = page.locator('article.sales-card').filter({ hasText: account })
  await expect(card.getByRole('button', { name: account, exact: true })).toBeVisible()
  await expect(card.locator('.bc-details')).toHaveCount(0)
  await card.getByRole('button', { name: 'Expand ' + account, exact: true }).click()
  await expect(card.getByText('Admissions, check-in and routing', { exact: true })).toBeVisible()
  await page.reload()
  await expect(card.getByRole('button', { name: 'Collapse ' + account, exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await card.getByRole('button', { name: 'Collapse ' + account, exact: true }).click()
  await page.getByRole('button', { name: 'Expand all', exact: true }).click()
  await expect(card.getByRole('button', { name: 'Open enquiry' })).toBeVisible()
  await page.getByRole('button', { name: 'Collapse all', exact: true }).click()
  await expect(page.locator('article.sales-card[data-open=true]')).toHaveCount(0)
  await page.getByRole('button', { name: 'List view' }).click()
  const register = page.getByRole('table', { name: 'Opportunity register' })
  await page.getByLabel('Search Opportunity register').fill(account)
  await expect(register.locator('tbody tr')).toHaveCount(1)
  await register.getByRole('button', { name: 'Actions for ' + account }).click()
  await page.getByRole('button', { name: 'View details', exact: true }).click()
  await expect(page.getByText('Admissions, check-in and routing', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Create proposal', exact: true }).click()
  await expect(page.getByLabel('Deliverable', { exact: true }).first()).toHaveValue('Admission portal')
  await expect(page.getByLabel('Deliverable', { exact: true }).last()).toHaveValue('Staff guide')
})

test('the finance role issues a project invoice and reconciles two payments without a repeated reference', async ({
  page,
}) => {
  const id = randomUUID().slice(0, 8)
  const label = 'Demo workshop ' + id
  await signIn(page, 'm9')
  await page.goto('/office/#finance')
  await page.getByRole('button', { name: 'New invoice', exact: true }).click()
  await page.getByLabel('Work billed', { exact: true }).fill(label)
  await page.getByLabel('Amount (FCFA)').fill('76000')
  await persist(page, 'Save draft')
  const actions = page.getByRole('button', { name: 'Actions for ' + label })
  await actions.click()
  await page.getByRole('button', { name: 'Issue invoice', exact: true }).click()
  await persist(page, 'Confirm issue')
  async function openReceipt() {
    await actions.click()
    await page.getByRole('button', { name: 'Record payment', exact: true }).click()
  }
  await openReceipt()
  await page.getByLabel('Payment amount (FCFA)').fill('25000')
  await page.getByLabel('Payment reference').fill('First-' + id)
  await persist(page, 'Save payment')
  await expect(page.getByRole('row').filter({ hasText: label })).toContainText('Issued')
  await openReceipt()
  await expect(page.getByLabel('Payment amount (FCFA)')).toHaveValue('51000')
  await page.getByLabel('Payment reference').fill('First-' + id)
  await page.getByRole('button', { name: 'Save payment' }).click()
  await expect(page.getByText(/reference is already recorded/)).toBeVisible()
  await page.getByLabel('Payment reference').fill('Second-' + id)
  await persist(page, 'Save payment')
  await expect(page.getByRole('row').filter({ hasText: label })).toContainText('Paid')
  await page.getByRole('button', { name: 'Receipts', exact: true }).click()
  const ledger = page.getByRole('table', { name: 'Payment ledger' })
  await expect(ledger).toContainText('First-' + id)
  await expect(ledger).toContainText('Second-' + id)
})
