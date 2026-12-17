import { upgradeCareersLinks } from './careers.mjs'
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
    (v.careersAdded === undefined || typeof v.careersAdded === 'boolean') &&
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

// Update exact defaults from older demo workspaces, preserving changes in each
// language independently. This also handles menus saved through contact settings.
const oldServiceCopy = {
  identity: {
    en: {
      title: 'Discover',
      summary:
        'Define what your organisation does, who it serves and how people should recognise it in words, colour and design.',
    },
    fr: {
      title: 'Découvrir',
      summary:
        'Précisez votre raison d’être, vos publics et ce qui rend votre organisation reconnaissable dans ses mots, ses couleurs et ses supports.',
    },
  },
  technology: {
    en: {
      title: 'Develop',
      summary: 'Build the website, software or physical workspace your team needs to do its work well.',
    },
    fr: {
      title: 'Développer',
      summary:
        'Créez le site, le logiciel ou l’espace de travail dont votre équipe a besoin au quotidien.',
    },
  },
  environment: {
    en: {
      title: 'Deploy',
      summary:
        'Move to a new system, install a space or train your team to run it confidently from day one.',
    },
    fr: {
      title: 'Déployer',
      summary:
        'Passez à un nouveau système, installez vos équipements ou formez votre équipe aux gestes du premier jour.',
    },
  },
}
const serviceLinks = {
  discover: ['Discover', 'Découvrir', 'Brand & identity', 'Marque et identité'],
  develop: ['Develop', 'Développer', 'Websites, software & spaces', 'Sites, logiciels et espaces'],
  deploy: ['Deploy', 'Déployer', 'Installation & training', 'Installation et formation'],
  estimate: ['Offers & pricing', 'Offres et tarifs', 'Compare options', 'Comparer les offres'],
}
function refreshNavigation(menu) {
  if (!menu) return
  upgradeCareersLinks(menu)
  for (const group of [...menu.header, ...menu.footer])
    for (const column of group.columns) {
      for (const item of [column, ...column.links]) {
        const key = item.id === 'foot-planner' ? 'estimate' : item.id.replace(/^foot-/, '')
        if (Object.hasOwn(serviceLinks, key)) {
          const [en, fr, nextEn, nextFr] = serviceLinks[key]
          if (item.en === en) item.en = nextEn
          if (item.fr === fr) item.fr = nextFr
          if (key === 'estimate' && item.icon === 'finance') item.icon = 'plans'
        }
        if ((item.id === 'process' || item.id === 'foot-method') && item.href === '/en/#services')
          item.href = '/en/about/#method'
        if (item.id === 'process' && item.desc?.en === 'Discover, Develop and Deploy.')
          item.desc.en = 'Start with the work you need today.'
        if (item.id === 'process' && item.desc?.fr === 'Découvrir, Développer et Déployer.')
          item.desc.fr = 'Partir de vos besoins actuels.'
      }
    }
}
function refreshCatalogue(row, template) {
  if (row.kind !== template.kind || !template.published) return
  for (const existing of [row.draft, row.published]) {
    if (!existing) continue
    for (const lang of ['en', 'fr']) {
      const local = existing[lang]
      const defaults = template.published[lang]
      if (row.kind === 'service' && Object.hasOwn(oldServiceCopy, row.id)) {
        for (const key of ['title', 'summary']) {
          if (local[key] === oldServiceCopy[row.id][lang][key]) local[key] = defaults[key]
        }
      }
      // Do not promise factory deliverables for a rewritten or custom package.
      if (
        row.kind === 'offer' &&
        local.title === defaults.title &&
        local.body === defaults.body &&
        local.summary === defaults.summary
      ) {
        for (const key of ['before', 'deliverables', 'after']) {
          if (local[key] === undefined && defaults[key] !== undefined) local[key] = defaults[key]
        }
      }
    }
  }
}

// Seed revisions are identified by their original timestamp and intact history.
// Preserve edited copy, unpublished records, revisions, and commercial changes.
export function upgrade(state, seed) {
  if (!seed.entries.some((entry) => entry.id === 'offer-purpose')) return state
  refreshNavigation(state.menus?.draft)
  refreshNavigation(state.menus?.published)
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
    refreshCatalogue(row, template)
  }
  const index = new Map(seed.entries.map((row, i) => [row.id, i]))
  state.entries.sort((a, b) => (index.get(a.id) ?? -1) - (index.get(b.id) ?? -1))
  return state
}
