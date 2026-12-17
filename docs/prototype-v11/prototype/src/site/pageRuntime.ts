import { icons } from './icons'
import { localDownload } from './resources'
import {
  layouts,
  imageURL,
  pageHref,
  templates,
  type PageConfig,
  type PageBlock,
  type Layout,
} from './pages'
import './pageBlocks.css'

const params = new URLSearchParams(location.search)
const preview = window.parent !== window ? params.get('layout-preview') : null
const lang = location.pathname.startsWith('/fr/') ? 'fr' : 'en'
const path = location.pathname.replace(/^\/(?:fr|en)\/?/, '').replace(/\/$/, '')
const template = templates.find((t) => t.path === path)
const host = () => document.querySelector<HTMLElement>(template?.container ?? '#page-host')
const element = <K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text = '') => {
  const node = document.createElement(tag)
  node.className = style
  node.textContent = text
  return node
}
function addIcon(dest: HTMLElement, key: string) {
  if (!Object.hasOwn(icons, key)) return
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('stroke-linecap', 'round')
  const shape = document.createElementNS(svg.namespaceURI, 'path')
  shape.setAttribute('d', icons[key])
  svg.append(shape)
  dest.prepend(svg)
}
function customBlock(section: PageBlock) {
  const { en, href, icon, tone, pattern, flipped } = section
  const local = section[lang]
  const outer = element('section', 'pbx-section')
  outer.dataset.pbx = 'section'
  outer.dataset.tone = tone
  outer.dataset.pattern = pattern
  outer.dataset.kind = section.kind
  const inner = element('div', 'wrap pbx-inner')
  if (flipped) inner.dataset.flip = 'true'
  const body = element('div', 'pbx-body')
  const marker = local.marker || en.marker
  if (marker || icon) {
    const label = element('div', 'pbx-label', marker)
    addIcon(label, icon)
    body.append(label)
  }
  if (local.title || en.title) body.append(element('h2', 'pbx-heading', local.title || en.title))
  const text = local.text || en.text
  if (text) {
    for (const part of text.trim().split(/\n\s*\n/)) {
      if (!part.trim()) continue
      if (part.split('\n').every((line) => line.startsWith('- '))) {
        const list = element('ul', 'pbx-list')
        for (const line of part.split('\n')) list.append(element('li', 'pbx-line', line.slice(2)))
        body.append(list)
      } else body.append(element('p', 'pbx-text', part))
    }
  }
  const url = pageHref(href, lang)
  if (url && (local.action || en.action)) {
    const cta = element('a', 'btn pbx-action', local.action || en.action)
    cta.href = localDownload(url, document.documentElement.lang, lang)
    const bundled = url.startsWith('/downloads/')
    if (bundled) cta.download = ''
    if (section.kind === 'download' && !bundled) cta.rel = 'noreferrer'
    addIcon(cta, bundled ? 'cloud' : 'arrow')
    body.append(cta)
  }
  inner.append(body)
  const source = imageURL(section.image)
  if (source) {
    const figure = element('figure', 'pbx-photo')
    const image = element('img', '')
    image.alt = local.alt || en.alt
    image.src = source
    image.loading = 'lazy'
    figure.append(image)
    inner.append(figure)
    inner.dataset.photo = 'true'
  }
  outer.append(inner)
  return outer
}
let last = ''
function renderLayout(layout: Layout) {
  const root = host()
  if (!root) return
  const revision = JSON.stringify(layout)
  if (last === revision) return
  last = revision
  const title = layout.title[lang] || layout.title.en
  if (!template) {
    const header = element('div', 'wrap pbx-title')
    header.append(element('h1', '', title))
    document.title = title + ' · Elcomware'
    root.replaceChildren(header)
  }
  for (const item of root.querySelectorAll(':scope > [data-pbx]')) item.remove()
  // Query before reordering to keep all template references stable, including
  // controls with React state, filter buttons and the user's current form data.
  const nodes = new Map(
    template?.parts.map((part) => [
      part.id,
      root.querySelector<HTMLElement>(':scope > ' + part.selector),
    ]),
  )
  for (const b of layout.blocks) {
    if (b.kind !== 'built-in') {
      if (b.visible) root.append(customBlock(b))
      continue
    }
    const part = template?.parts.find((p) => p.id === b.id)
    const node = nodes.get(b.id)
    if (!part || !node) continue
    node.toggleAttribute('data-pbx-off', !b.visible)
    if (!b.visible) {
      root.append(node)
      continue
    }
    for (const key of ['marker', 'title', 'text'] as const) {
      const selector = part[key]
      const value = b[lang][key]
      if (!selector || !value) continue
      const field = node.querySelector<HTMLElement>(selector)
      if (field) field.textContent = value
    }
    root.append(node)
  }
  if (template?.id === 'home') {
    const first = layout.blocks.find((b) => b.visible)
    root.classList.toggle('pbx-offset', first?.id !== 'hero')
  }
  if (location.hash && !preview) {
    const target = document.getElementById(location.hash.slice(1))
    if (target && root.contains(target)) target.scrollIntoView({ behavior: 'instant' })
  }
}

function renderAfterHydration(layout: Layout) {
  if (document.querySelector('#front:not([data-hydrated])')) {
    document.addEventListener('ew:hydrated', () => renderLayout(layout), { once: true })
  } else renderLayout(layout)
}

// A draft is sent only into the editor's own preview frame. Public API responses
// contain published layouts exclusively. No preview or user text goes in the URL.
if (preview) {
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent || e.data?.layoutToken !== preview)
      return
    const layout = e.data.layout as Layout | undefined
    if (
      layout &&
      (template ? layout.id === template.id : path === 'page' && layout.slug === params.get('slug'))
    )
      renderAfterHydration(layout)
  })
  document.addEventListener(
    'click',
    (e) => {
      if (e.target instanceof Element && e.target.closest('a,form button[type="submit"]'))
        e.preventDefault()
    },
    true,
  )
  document.addEventListener(
    'submit',
    (e) => {
      e.preventDefault()
      e.stopImmediatePropagation()
    },
    true,
  )
}
export function applyPage(config?: PageConfig | null) {
  if (!config?.items || preview) return
  const layout = config.items.find((item) =>
    template
      ? item.id === template.id
      : path === 'page' && item.slug && item.slug === params.get('slug'),
  )
  if (!layout) return
  // Reconcile older saved layouts with additions to this page’s built-in sections.
  const reconciled = template
    ? layouts({ ...config, items: [layout] }).find((item) => item.id === layout.id)
    : layout
  renderAfterHydration(reconciled ?? layout)
}
