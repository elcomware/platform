import { teamHeaders } from './demo'
import { expect, test } from '@playwright/test'
import { defaultMenus } from '../src/site/menus'
import { signIn } from './demo'

test('Settings publishes contact details alone and shares the draft with Menu builder', async ({
  page,
  request,
}) => {
  const headers = await teamHeaders(request)
  const read = async () => (await request.get('/api/state', { headers })).json()
  const before = await read()
  const original = before.state.menus
  const menu = {
    draft: structuredClone(original?.draft ?? defaultMenus),
    published: structuredClone(original?.published ?? defaultMenus),
  }
  menu.draft.tagline.en = 'Draft menu content stays unpublished'
  const settings = page.getByRole('region', { name: 'Organisation & contact details' })
  async function save(name: string) {
    const response = page.waitForResponse(
      (r) => r.request().method() === 'PUT' && r.url().endsWith('/api/state'),
    )
    await settings.getByRole('button', { name, exact: true }).click()
    expect((await response).ok()).toBeTruthy()
  }
  try {
    before.state.menus = menu
    expect((await request.put('/api/state', { headers, data: before })).ok()).toBeTruthy()
    await signIn(page)
    await page.goto('/office/#settings')
    const company = settings.getByLabel('Company name', { exact: true })
    await company.fill('Example Office')
    await settings.getByLabel('Public email').fill('hello@example.org')
    await settings.getByLabel('Public phone').fill('')
    await settings.getByLabel('LinkedIn', { exact: true }).fill('https://example.org/not-linkedin')
    await expect(settings.getByRole('button', { name: 'Publish contact details' })).toBeDisabled()
    await settings.getByLabel('LinkedIn', { exact: true }).fill('')
    await save('Save contact draft')
    const afterDraft = await read()
    expect(afterDraft.state.menus.published).toEqual(menu.published)
    await page.goto('/office/#menus')
    await page.locator('.mn-contact summary').click()
    await expect(page.getByLabel('Company name', { exact: true })).toHaveValue('Example Office')
    await page.goto('/office/#settings')
    await save('Publish contact details')
    const { state } = await read()
    const contact = state.menus.published.contact
    expect(contact).toMatchObject({
      organisation: 'Example Office',
      phone: '',
      email: 'hello@example.org',
      linkedin: '',
    })
    expect(state.menus.draft).toEqual({ ...menu.draft, contact })
    expect(state.menus.published).toEqual({ ...menu.published, contact })
    await page.goto('/office/#menus')
    await page.locator('.mn-contact summary').click()
    await page.getByLabel('Company name', { exact: true }).fill('Another company')
    await page.goto('/office/#settings')
    await expect(settings.getByRole('alert')).toContainText('unsaved menu')
    await expect(company).toBeDisabled()
  } finally {
    const updated = await read()
    if (original) updated.state.menus = original
    else delete updated.state.menus
    expect((await request.put('/api/state', { headers, data: updated })).ok()).toBeTruthy()
  }
})
