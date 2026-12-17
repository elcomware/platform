import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { signIn } from './demo'

test('a finance officer can post, reconcile, inspect and reverse a financing transaction', async ({
  page,
}) => {
  const ref = 'CAP-' + randomUUID().slice(0, 8)
  await signIn(page, 'm9')
  await page.goto('/office/#finance')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Financial health').click()
  const balance = page.locator('.fin-stat').filter({ hasText: 'Net cash' }).locator('strong')
  await expect(balance).toBeVisible()
  const cash = async () => Number((await balance.innerText()).replaceAll(',', ''))
  const before = await cash()
  await button('New entry').click()
  await page.getByLabel('Transaction type').selectOption({ label: 'Contribute capital' })
  await page.getByLabel('Amount in FCFA').fill('345000')
  await page.getByLabel('Journal reference').fill(ref)
  await page.getByLabel('Description', { exact: true }).fill('Demo capital contribution')
  await button('Post entry').click()
  await expect(button('Post entry')).toHaveCount(0)
  await page.reload()
  await button('Financial health').click()
  expect(await cash()).toBe(before + 345000)
  await button('Statements').click()
  await button('Balance sheet').click()
  await expect(page.getByText('Assets equal liabilities and equity')).toBeVisible()
  await button('Project ROI').click()
  await expect(page.getByRole('table', { name: 'Project returns' })).toBeVisible()
  await button('Ratios').click()
  await expect(page.getByRole('table', { name: 'Financial ratios' })).toContainText('Quick ratio')
  await button('Journal').click()
  await page.getByLabel('Search General journal').fill(ref)
  await button('Actions for ' + ref).click()
  await button('Reverse entry').click()
  await page.getByLabel('Journal reference').fill('REV-' + ref)
  await page.getByLabel('Reason for reversal').fill('Reverse the demonstration transaction')
  await button('Post reversal').click()
  await expect(button('Post reversal')).toHaveCount(0)
  await button('Financial health').click()
  expect(await cash()).toBe(before)
  await page.setViewportSize({ width: 360, height: 790 })
  await expect(page.locator('.fin-desk')).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
})

test('revenue has billing access without the financial journal', async ({ page }) => {
  await signIn(page, 'm6')
  await page.goto('/office/#finance')
  await expect(page.getByRole('heading', { name: 'Invoice register' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Finance views' })).toHaveCount(0)
})
