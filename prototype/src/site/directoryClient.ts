import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Directory, type DirectoryProps } from './Directory'
import type { MenuConfig } from './menus'
import { initLocale } from './locale'
import { applyPage } from './pageRuntime'

const mast = document.querySelector<HTMLElement>('.mast')!
const mobile = document.getElementById('mobile-nav')!
const toggle = document.getElementById('menu-toggle')!
const theme = document.getElementById('theme')!
const html = document.documentElement
const lang = html.lang === 'fr' ? 'fr' : 'en'
const path = mast.dataset.path || ''
function sync() {
  mast.classList.toggle('passed', window.scrollY > 24)
  theme.setAttribute('aria-pressed', String(html.dataset.theme === 'dark'))
}
sync()
theme.addEventListener('click', () => {
  html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark'
  sync()
  try {
    localStorage.setItem('ew-theme', html.dataset.theme)
  } catch {}
})
window.addEventListener('scroll', sync, { passive: true })
function setMenu(open: boolean) {
  mobile.classList.toggle('open', open)
  toggle.setAttribute('aria-expanded', String(open))
}
function dismiss(except?: Element | null) {
  for (const d of mast.querySelectorAll<HTMLDetailsElement>('details[open]'))
    if (d !== except) d.open = false
}
toggle.addEventListener('click', () => {
  dismiss()
  setMenu(!mobile.classList.contains('open'))
})
mast.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  if (e.target.closest('summary')) dismiss(e.target.closest('details'))
  if (e.target.closest('a')) {
    dismiss()
    setMenu(false)
  }
})
for (const name of ['focusin', 'click'])
  document.addEventListener(name, (e) => {
    if (!(e.target instanceof Element)) return
    if (!mast.contains(e.target)) {
      setMenu(false)
      dismiss()
    } else if (!e.target.closest('details') && !e.target.closest('#menu-toggle')) dismiss()
  })
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  const opened = mast.querySelector<HTMLDetailsElement>('details[open]')
  if (opened) {
    dismiss()
    opened.querySelector('summary')?.focus()
  } else if (mobile.classList.contains('open')) {
    setMenu(false)
    toggle.focus()
  }
})
matchMedia('(max-width:1150px)').addEventListener('change', () => {
  dismiss()
  setMenu(false)
})
const primary = mast.querySelector<HTMLElement>('.primary')!
const row = mast.querySelector<HTMLElement>('.mast-row')!
// A long custom label should trigger the compact menu instead of overlapping the logo.
function measure() {
  if (innerWidth <= 1150) return
  mast.classList.remove('compact')
  mast.classList.toggle(
    'compact',
    primary.offsetHeight > row.clientHeight ||
      row.scrollWidth > row.clientWidth + 2 ||
      primary.scrollWidth > primary.clientWidth + 2 ||
      primary.clientHeight > 70,
  )
}
window.addEventListener('resize', measure)
document.fonts.ready.then(measure)
new MutationObserver(measure).observe(primary, { childList: true, characterData: true, subtree: true })
function render(config: MenuConfig) {
  for (const node of document.querySelectorAll<HTMLElement>('[data-directory]')) {
    const slot = node.dataset.directory as DirectoryProps['slot']
    createRoot(node).render(createElement(Directory, { slot, config, lang, path }))
  }
}
async function publish() {
  try {
    const result = await fetch('/api/public', { cache: 'no-store' })
    if (!result.ok) throw Error()
    const data = await result.json()
    if (data.menus) render(data.menus)
    applyPage(data.pages)
    initLocale(data.locales)
  } catch {
    applyPage()
    initLocale()
  }
}
void publish()
