import type { Page, APIRequestContext } from '@playwright/test'
async function authenticate(request: APIRequestContext, scope: 'staff' | 'client', id: string) {
  const list = await (await request.get('/api/accounts?scope=' + scope)).json()
  const user = list.accounts.find((r: { id: string }) => r.id === id)
  if (!user) throw Error('Missing demonstration account ' + id)
  const reply = await request.post('/api/login', {
    data: { scope, email: user.email, password: user.password },
  })
  if (!reply.ok()) throw Error('Login failed for ' + id)
  return reply.json()
}
export async function teamHeaders(request: APIRequestContext, id = 'm1') {
  const { token } = await authenticate(request, 'staff', id)
  return { 'X-Workspace-Session': token }
}
async function prepare(page: Page, scope: 'staff' | 'client', id: string) {
  const data = await authenticate(page.request, scope, id)
  await page.addInitScript(
    ({ scope, data }) => {
      if (window !== window.top || location.pathname !== '/office/') return
      const once = 'ew-test-initialised-' + scope
      if (sessionStorage.getItem(once)) return
      sessionStorage.setItem(once, '1')
      sessionStorage.setItem('ew-session-' + scope, JSON.stringify(data))
    },
    { scope, data },
  )
}
export async function signIn(page: Page, id = 'm1') {
  await prepare(page, 'staff', id)
}
export async function clientSignIn(page: Page, id = 'p1') {
  await prepare(page, 'client', id)
}
