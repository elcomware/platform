import { contactIssue } from './contact.mjs'
import { validLocales } from './valid-locales.mjs'
import { validPages, publicPages } from './valid-pages.mjs'

const text = (v, n = 60) => typeof v === 'string' && v.length <= n
const pair = (v, n) => v && text(v.en, n) && text(v.fr, n)
const list = (v, n, test) => Array.isArray(v) && v.length <= n && v.every(test)
const href = (v) => {
  if (!text(v, 500) || /[\s\\\u0000-\u001f\u007f]/.test(v)) return false
  try {
    const url = new URL(v, 'https://elcomware.invalid')
    if (/^https:\/\//i.test(v)) return url.protocol === 'https:' && !url.username && !url.password
    return /^\/(en|fr|office)\//.test(v) && url.pathname === v.split(/[?#]/)[0]
  } catch {
    return false
  }
}
export function validMenus(v, live = true) {
  const seen = new Set()
  function item(i) {
    if (!i || !text(i.id, 120) || !i.id || seen.has(i.id)) return false
    seen.add(i.id)
    return (
      pair(i) &&
      (!live || !!(i.en.trim() && i.fr.trim())) &&
      text(i.icon) &&
      /^[a-z][a-z0-9-]*$/.test(i.icon) &&
      href(i.href)
    )
  }
  const link = (i) => item(i) && typeof i.hidden === 'boolean' && (!i.desc || pair(i.desc, 160))
  const col = (c) =>
    item(c) && (c.hidden === undefined || typeof c.hidden === 'boolean') && list(c.links, 50, link)
  const group = (g) => link(g) && list(g.columns, 12, col)
  return (
    v &&
    (v.contact === undefined || !contactIssue(v.contact)) &&
    pair(v.tagline, 200) &&
    link(v.cta) &&
    list(v.header, 16, group) &&
    list(v.footer, 16, group)
  )
}
export function validSite(s) {
  return (
    (s.menus === undefined ||
      (!!s.menus && validMenus(s.menus.draft, false) && validMenus(s.menus.published))) &&
    (s.pages === undefined ||
      (!!s.pages && validPages(s.pages.draft) && validPages(s.pages.published))) &&
    validLocales(s.locales)
  )
}
export function publicSite(state) {
  const out = {}
  for (const key of ['menus', 'pages', 'locales']) {
    const config = state[key]?.published
    if (config !== undefined) out[key] = key === 'pages' ? publicPages(config) : config
  }
  return out
}

// Seed revisions are identified by their original timestamp and intact history.
// Preserve edited copy, unpublished records, revisions, and commercial changes.
export function upgrade(state, seed) {
  if (!seed.entries.some((entry) => entry.id === 'offer-purpose')) return state
  const existing = new Map(state.entries.map((row) => [row.id, row]))
  for (const template of seed.entries) {
    const row = existing.get(template.id)
    if (!row) {
      state.entries.push(structuredClone(template))
      continue
    }
    if (
      !row.draft.icon &&
      row.updated === '2026-12-16T10:00:00Z' &&
      row.published &&
      !row.history.length &&
      JSON.stringify(row.draft) === JSON.stringify(row.published)
    ) {
      Object.assign(row, structuredClone(template))
    }
  }
  const index = new Map(seed.entries.map((row, i) => [row.id, i]))
  state.entries.sort((a, b) => (index.get(a.id) ?? -1) - (index.get(b.id) ?? -1))
  return state
}
