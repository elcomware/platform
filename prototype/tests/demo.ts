import type { Page } from '@playwright/test'

// Set the initial tab session for tests of staff features. A later role change
// or sign-out in that tab must survive every navigation.
export async function signIn(page: Page, id = 'm1') {
  await page.addInitScript((member) => {
    if (window !== window.top || location.pathname !== '/office/') return
    if (sessionStorage.getItem('ew-test-initialised')) return
    sessionStorage.setItem('ew-test-initialised', '1')
    sessionStorage.setItem('ew-demo-member', member)
  }, id)
}
