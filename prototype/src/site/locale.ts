import './locale.css'
import { arabic } from './arabic'
import { localDownload } from './resources'
import { defaultLocales, localeFormats, phraseKey, type LocaleConfig } from './localeConfig'

// Keep fallback routes real links. Carry public selections only, never personal form data.
function translatedURL(c: LocaleConfig) {
  const current = new URL(location.href)
  const canonical = document.querySelector<HTMLLinkElement>(
    'link[rel=alternate][hreflang=' + c.source + ']',
  )
  const url = new URL(canonical?.href ?? '/' + c.source + '/', current.origin)
  for (const key of ['service', 'goal', 'offers', 'slug', 'category', 'job']) {
    const value = current.searchParams.get(key)
    if (value && /^[a-zA-Z0-9_,-]{1,700}$/.test(value)) url.searchParams.set(key, value)
  }
  if (c.source !== c.id) url.searchParams.set('locale', c.id)
  if (/^#[\w-]+$/.test(current.hash)) url.hash = current.hash
  return url
}

function remember(id: string) {
  try {
    localStorage.setItem('ew-locale', id)
  } catch {
    /* Query links still carry the preference. */
  }
}

function picker(active: LocaleConfig, available: LocaleConfig[], preview = false) {
  const root = document.querySelector<HTMLElement>('[data-locale-picker]')
  if (!root) return
  const trigger = document.createElement('summary')
  const globe = root.querySelector('svg')
  if (globe) trigger.append(globe.cloneNode(true))
  trigger.append(active.id.split('-')[0].toUpperCase().slice(0, 3))
  trigger.title = active.label
  const label = active.tag.startsWith('ar') ? 'اللغة' : active.source === 'fr' ? 'Langue' : 'Language'
  trigger.setAttribute('aria-label', label + ' · ' + active.label)
  const details = document.createElement('details')
  details.className = 'ew-language'
  const choices = document.createElement('div')
  choices.role = 'group'
  choices.setAttribute('aria-label', label)
  const links = available.map((c) => {
    const a = document.createElement('a')
    a.lang = a.hreflang = ['fr', 'en', 'ar'].includes(c.id) ? c.id : c.tag
    a.dir = c.dir
    a.textContent = c.label
    if (c.id === active.id) a.setAttribute('aria-current', 'true')
    const sync = () => {
      a.href = translatedURL(c).href
    }
    sync()
    a.addEventListener('click', () => {
      sync()
      if (!preview) remember(c.id)
    })
    choices.append(a)
    return sync
  })
  details.append(trigger, choices)
  root.replaceChildren(details)
  details.addEventListener('toggle', () => {
    if (!details.open) return
    links.forEach((sync) => sync())
    document.querySelector('#menu-toggle')?.setAttribute('aria-expanded', 'false')
    document.querySelector('#mobile-nav')?.classList.remove('open')
  })
}

function applyLocale(c: LocaleConfig) {
  const formats = localeFormats(c)
  const dictionary: Record<string, string> = {
    ...(c.source === 'en' && c.tag.split('-')[0] === 'ar' ? arabic : {}),
    ...c.dictionary,
  }
  const phrase = (text: string) => {
    const key = phraseKey(text)
    return key && Object.hasOwn(dictionary, key) && dictionary[key]
      ? text.replace(text.trim(), () => dictionary[key])
      : text
  }
  const localText = (original: string) => {
    if (!original.trim()) return original
    const exact = phrase(original)
    if (exact !== original) return exact
    // Also handle plain text from older CMS entries and concatenated counters.
    return original
      .split(/(\d[\d\u202f\u00a0 ]*\sFCFA| [·/+] )/g)
      .map((part) => {
        if (/^\d[\d\u202f\u00a0 ]*\sFCFA$/.test(part))
          return formats.money(Number(part.replace(/\D/g, '')))
        if (/^\s*[\d /]+\s*$/.test(part)) return formats.digits(part)
        return phrase(part)
      })
      .join('')
  }
  function applyOfferTitles() {
    const objective = document.querySelector<HTMLTextAreaElement>('#objective[data-offers]')
    if (objective && !objective.dataset.touched && objective.dataset.offers) {
      const { prefix, titles } = JSON.parse(objective.dataset.offers) as {
        prefix: string
        titles: string[]
      }
      objective.value = phrase(prefix) + titles.map(phrase).join(' + ') + '. '
    }
  }
  document.addEventListener('input', (e) => {
    const node = e.target
    if (node instanceof HTMLElement && node.matches('#objective')) node.dataset.touched = 'true'
  })
  window.addEventListener('ew:offers', applyOfferTitles)
  applyOfferTitles()
  const ignored =
    'script,style,template,svg,noscript,[translate=no],[contenteditable],[data-locale-picker],#front:not([data-hydrated])'
  const formatter = '[data-money],[data-number],[data-percent],[data-date],[data-time]'
  const textAttributes = ['aria-label', 'placeholder', 'alt', 'title']
  const rendered = new WeakMap<Node, string>()
  function transform(node: Node) {
    const el = node instanceof Element ? node : node.parentElement
    if (!el || el.closest(ignored) || (node instanceof Text && el instanceof HTMLTextAreaElement)) return
    const field = el.closest<HTMLElement>(formatter)
    if (field && field.childElementCount === 0) {
      const { money, number, percent, date, time } = field.dataset
      const content =
        money !== undefined && Number.isFinite(+money)
          ? formats.money(+money)
          : number !== undefined && Number.isFinite(+number)
            ? formats.number(+number)
            : percent !== undefined && Number.isFinite(+percent)
              ? formats.percent(+percent)
              : date && Number.isFinite(Date.parse(date))
                ? formats.date(date)
                : time && Number.isFinite(Date.parse(time))
                  ? formats.time(time)
                  : undefined
      if (content !== undefined) {
        if (field.textContent !== content) {
          if (field.firstChild instanceof Text) field.firstChild.data = content
          else field.textContent = content
        }
        return
      }
    }
    if (node instanceof Text) {
      if (rendered.get(node) === node.data) return
      const text = localText(node.data)
      if (node.data !== text) node.data = text
      rendered.set(node, text)
      return
    }
    for (const name of textAttributes) {
      const value = el.getAttribute(name)
      if (value && localText(value) !== value) el.setAttribute(name, localText(value))
    }
    if (el instanceof HTMLAnchorElement || el instanceof HTMLImageElement) {
      const property = el instanceof HTMLAnchorElement ? 'href' : 'src'
      const path = el.getAttribute(property)
      if (path?.startsWith('/downloads/')) {
        const local = localDownload(path, c.tag, c.source)
        if (path !== local) el.setAttribute(property, local)
      }
    }
    if (
      c.id !== c.source &&
      el instanceof HTMLAnchorElement &&
      el.getAttribute('href')?.startsWith('/' + c.source + '/')
    ) {
      const url = new URL(el.href)
      if (url.origin === location.origin && !url.searchParams.has('locale')) {
        url.searchParams.set('locale', c.id)
        el.setAttribute('href', url.pathname + url.search + url.hash)
      }
    }
    for (const child of node.childNodes) transform(child)
  }
  function paint(nodes: Set<Node>) {
    // Avoid observing our own edits, and never replace a React-managed subtree.
    observer.disconnect()
    for (const node of nodes) if (node.isConnected) transform(node)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        ...textAttributes,
        'data-money',
        'data-date',
        'data-time',
        'data-percent',
        'data-number',
        'href',
        'data-hydrated',
      ],
    })
  }
  const observer = new MutationObserver((mutations) => {
    const nodes = new Set<Node>()
    for (const m of mutations) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => nodes.add(n))
      else nodes.add(m.target)
    }
    paint(nodes)
  })
  paint(new Set([document.body]))
  const title = document.title.split(' · ').map(phrase).join(' · ')
  if (title !== document.title) document.title = title
}

export function initLocale(locales: LocaleConfig[] = defaultLocales) {
  const html = document.documentElement
  const base = html.lang === 'fr' ? 'fr' : 'en'
  const available = locales.filter((l) => l.enabled)
  const preview = window.parent !== window && new URLSearchParams(location.search).has('layout-preview')
  if (preview) {
    // Match the public header without changing language preferences from a draft.
    const source = available.find((l) => l.id === base) ?? defaultLocales.find((l) => l.id === base)
    if (source) picker(source, available, true)
    return
  }
  const explicit = new URLSearchParams(location.search).get('locale')?.toLowerCase()
  let preference = ''
  try {
    preference = localStorage.getItem('ew-locale') || ''
  } catch {
    /* Keep using explicit URLs. */
  }
  const active =
    available.find((l) => l.id === explicit) ??
    available.find(
      (l) => !explicit && l.id === preference && (l.source === base || location.pathname === '/'),
    ) ??
    available.find((l) => l.id === base) ??
    available[0] ??
    defaultLocales[0]
  if (preference || explicit) remember(active.id)
  if (base !== active.source) {
    location.replace(translatedURL(active))
    return
  }
  html.lang = ['en', 'fr', 'ar'].includes(active.id) ? active.id : active.tag
  html.dir = active.dir
  html.dataset.locale = active.tag
  html.dataset.firstDay = String(active.firstDay)
  picker(active, available)
  applyLocale(active)
}
