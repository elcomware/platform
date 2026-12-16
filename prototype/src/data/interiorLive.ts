import type { PublicEntry } from '../office/content'
import type { Content, Lang, Service } from '../office/model'

type Live = PublicEntry & { published: Content }
const photoNames = new Set(['environment', 'school'])
const studioPhotos = new Map([
  ['identity', 'kit'],
  ['technology', 'console'],
  ['studio', 'atelier'],
  ['kit', 'kit'],
  ['console', 'console'],
  ['atelier', 'atelier'],
])
const normalise = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
const paragraphs = (value: string) =>
  value
    .trim()
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean)
const splitParagraphs = (value: string) => paragraphs(value.replace(/\r\n?/g, '\n'))

function photo(root: Element, name: string) {
  const img = root.querySelector('img')
  if (!img) return
  const flat = studioPhotos.get(name)
  if (flat) {
    const path = '/images/' + flat + '.webp'
    if (img.getAttribute('src') !== path) {
      img.removeAttribute('srcset')
      img.src = path
    }
    return
  }
  if (!photoNames.has(name)) return
  const src = (w: number) => '/images/' + name + '-' + w + '.webp'
  if (img.getAttribute('src') === src(1024)) return
  img.srcset = [640, 1024, 1536].map((w) => src(w) + ' ' + w + 'w').join(', ')
  img.src = src(1024)
}
function count(node: Element, total: number) {
  const text = node.querySelector<HTMLElement>('[data-total]')!
  text.textContent = text.dataset.label + ' · ' + total
}

function bindWork(node: HTMLElement) {
  const buttons = [...node.querySelectorAll<HTMLButtonElement>('[data-filter]')]
  function apply(requested: string | null) {
    const chosen = buttons.find((btn) => btn.dataset.filter === requested)?.dataset.filter ?? 'all'
    const url = new URL(location.href)
    if (chosen === 'all') url.searchParams.delete('service')
    else url.searchParams.set('service', chosen)
    if (url.href !== location.href) history.replaceState(history.state, '', url)
    buttons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === chosen)))
    let total = 0
    for (const item of node.querySelectorAll<HTMLAnchorElement>('[data-project]')) {
      item.hidden = chosen !== 'all' && item.dataset.service !== chosen
      if (!item.hidden) total++
      if (!item.hash)
        item.setAttribute('href', item.pathname + (chosen === 'all' ? '' : '?service=' + chosen))
    }
    node.classList.toggle('single-match', total === 1)
    node.querySelector<HTMLElement>('[data-work-empty]')!.hidden = total > 0
    count(node, total)
  }
  buttons.forEach((btn) => btn.addEventListener('click', () => apply(btn.dataset.filter ?? null)))
  node.querySelector<HTMLElement>('.filters')!.hidden = false
  return () => apply(new URLSearchParams(location.search).get('service'))
}

function bindSearch(node: HTMLElement) {
  const input = node.querySelector<HTMLInputElement>('input[type="search"]')!
  const empty = node.querySelector<HTMLElement>('[data-empty]')!
  const update = () => {
    const words = normalise(input.value.trim()).split(/\s+/)
    let total = 0
    for (const item of node.querySelectorAll<HTMLElement>('[data-article]')) {
      const text = normalise(item.textContent + ' ' + item.dataset.body)
      item.hidden = !words.every((word) => text.includes(word))
      if (!item.hidden) total++
    }
    empty.hidden = total > 0
    count(node, total)
  }
  node.querySelector<HTMLElement>('.search-tools')!.hidden = false
  input.addEventListener('input', update)
  empty.querySelector('button')!.addEventListener('click', () => {
    input.value = ''
    update()
    input.focus()
  })
  window.addEventListener('pageshow', update)
  return update
}

// Clone a rendered section to keep Astro's scoped typography, including on newly added paragraphs.
function renderSections(story: HTMLElement, body: string) {
  if (story.dataset.rendered === body) return
  const template = story.querySelector('section')!
  if (!body.trim()) {
    story.hidden = true
    story.dataset.rendered = ''
    return
  }
  story.hidden = false
  story.replaceChildren(
    ...splitParagraphs(body).map((part, i) => {
      const el = template.cloneNode(true) as HTMLElement
      el.querySelector('.ordinal')!.textContent = String(i + 1).padStart(2, '0')
      const lines = part.split('\n')
      const title = el.querySelector('h2')!
      title.hidden = lines.length === 1
      title.textContent = lines.length > 1 ? lines.shift()! : ''
      el.querySelector('p')!.textContent = lines.join(' ')
      return el
    }),
  )
  story.dataset.rendered = body
}

export function initInterior(root: HTMLElement) {
  const path = root.dataset.interior!
  if (['products', 'privacy'].includes(path)) return
  const lang: Lang = document.documentElement.lang === 'fr' ? 'fr' : 'en'
  const topics = JSON.parse(root.dataset.topics!) as Record<Service, string>
  const concept = root.dataset.concept!
  const home = '/' + lang + '/'
  const portfolio = root.querySelector<HTMLElement>('[data-work-index]')
  const library = root.querySelector<HTMLElement>('[data-insights]')
  const apply = portfolio ? bindWork(portfolio) : library ? bindSearch(library) : () => {}
  const article = root.querySelector<HTMLElement>('[data-detail]')
  const list = root.querySelector<HTMLElement>('[data-list]')
  const template = list?.querySelector<HTMLAnchorElement>('[data-entry]')?.cloneNode(true) as
    HTMLAnchorElement | undefined
  const originals = new Map(
    [...root.querySelectorAll<HTMLAnchorElement>('[data-entry]')].map((el) => [el.dataset.entry!, el]),
  )
  const back = root.querySelector<HTMLAnchorElement>('[data-return-work]')
  const filter = new URLSearchParams(location.search).get('service')
  if (back && filter && filter === back.dataset.returnWork) back.search = '?service=' + filter
  apply()

  // Built-in pages keep canonical routes. New CMS records open on the homepage.
  const routes = JSON.parse(root.dataset.routes!) as Record<string, string>
  const link = (item: Live) =>
    Object.hasOwn(routes, item.id) ? routes[item.id] : home + '#item-' + encodeURIComponent(item.id)

  function refreshIndex(items: Live[]) {
    if (!list || !template) return
    const matching = items.filter((item) => item.kind === list.dataset.list)
    const cards = new Map(
      [...list.querySelectorAll<HTMLAnchorElement>('[data-entry]')].map((el) => [el.dataset.entry!, el]),
    )
    const keep = new Set(matching.map((item) => item.id))
    cards.forEach((el, id) => {
      if (!keep.has(id)) el.remove()
    })
    let position = list.querySelector('[data-entry], [data-empty]')
    for (const item of matching) {
      const { id, kind, published } = item
      const copy = published[lang]
      const card = cards.get(id) ?? originals.get(id) ?? (template.cloneNode(true) as HTMLAnchorElement)
      card.dataset.entry = id
      card.setAttribute('href', link(item))
      card.querySelector('h2')!.textContent = copy.title
      card.querySelector('h2 + p')!.textContent = copy.summary
      const label = card.querySelector('.eyebrow')!
      const price = card.querySelector('[data-index-price]')
      if (kind === 'service' && price) {
        const offer = items.find((x) => x.kind === 'offer' && x.published.service === id)
        price.textContent = offer
          ? (lang === 'en' ? 'Example from ' : 'Exemple dès ') +
            new Intl.NumberFormat('fr-FR').format(offer.published.price) +
            ' FCFA'
          : lang === 'en'
            ? 'Request a quote'
            : 'Sur devis'
      }
      if (kind === 'work') {
        card.dataset.project = id
        card.dataset.service = published.service
        const sector = originals.get(id)?.dataset.sector
        label.textContent = concept + ' / ' + (sector || topics[published.service])
      } else if (kind === 'article') {
        label.textContent = topics[published.service]
        card.dataset.article = id
        card.dataset.body = copy.body
      }
      photo(card, published.image)
      if (card !== position) list.insertBefore(card, position)
      position = card.nextElementSibling
    }
    apply()
  }

  function refreshDetail(items: Live[]) {
    if (!article) return
    const current = items.find((item) => item.id === article.dataset.detail)
    const unavailable = root.querySelector<HTMLElement>('[data-unavailable]')!
    unavailable.hidden = !!current
    article.hidden = !current
    const copy = current?.published[lang]
    document.title = (copy?.title ?? unavailable.querySelector('h2')!.textContent) + ' · Elcomware'
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (description) description.content = copy?.summary ?? ''
    if (!current || !copy) return
    const { service, image } = current.published
    article.querySelector('h1')!.textContent = copy.title
    article.querySelector('.summary')!.textContent = copy.summary
    photo(article, image)
    const brief = article.querySelector<HTMLAnchorElement>('header .btn')
    if (brief) brief.setAttribute('href', home + 'contact/?service=' + service)
    const story = article.querySelector<HTMLElement>('.story')
    if (story) {
      article.querySelector('header .eyebrow')!.textContent = 'Guide · ' + topics[service]
      renderSections(story, copy.body)
    } else {
      const parts = splitParagraphs(copy.body)
      const fields = article.querySelectorAll<HTMLElement>('[data-part]')
      fields.forEach((field, i) => {
        const value = i === fields.length - 1 ? parts.slice(i).join('\n\n') : parts[i]
        field.closest('section')!.hidden = !value
        field.textContent = value ?? ''
      })
    }
    const example = article.querySelector<HTMLElement>('[data-example]')
    if (example) {
      const offer = items.find((item) => item.kind === 'offer' && item.published.service === service)
      example.hidden = !offer
      const quick = article.querySelector<HTMLElement>('[data-quick-fee]')
      if (quick) {
        quick.hidden = !offer
        if (offer)
          quick.textContent =
            (lang === 'en' ? 'From ' : 'Dès ') +
            new Intl.NumberFormat('fr-FR').format(offer.published.price) +
            (lang === 'en' ? ' FCFA · See scope' : ' FCFA · Détail')
      }
      if (offer) {
        const entry = offer.published[lang]
        example.querySelector('h2')!.textContent = entry.title
        example.querySelector('strong')!.textContent =
          new Intl.NumberFormat('fr-FR').format(offer.published.price) + ' FCFA'
        example.querySelector('[data-offer-summary]')!.textContent = entry.summary
        example.querySelector('[data-inclusions]')!.textContent = entry.body
        example.querySelector<HTMLAnchorElement>('.btn')!.href =
          home + 'contact/?service=' + service + '&offers=' + encodeURIComponent(offer.id)
      }
    }
    article.querySelectorAll<HTMLAnchorElement>('[data-related]').forEach((a) => {
      const other = items.find(
        (item) => item.kind === a.dataset.related && item.published.service === service,
      )
      a.hidden = !other
      if (!other) return
      a.setAttribute('href', link(other))
      a.querySelector('.go')!.textContent = other.published[lang].title
    })
  }

  function render(items: Live[]) {
    refreshIndex(items)
    refreshDetail(items)
    const story = root.querySelector<HTMLElement>('[data-story]')
    if (story) {
      const current = items.find((item) => item.kind === 'story')?.published
      story.hidden = !current
      if (current) {
        story.querySelector('h2')!.textContent = current[lang].title
        story.querySelector('p')!.textContent = current[lang].summary
        story.querySelector('.copy')!.textContent = current[lang].body
        photo(root.querySelector('.overview')!, current.image)
      }
    }
    for (const a of root.querySelectorAll<HTMLElement>('[data-sector-work]')) {
      const project = items.find((item) => item.kind === 'work' && item.id === a.dataset.sectorWork)
      a.hidden = !project
      if (project) a.textContent = project.published[lang].title + ' · ' + concept
    }
  }

  let pending = false
  let previous = ''
  const refresh = async () => {
    if (pending || document.hidden) return
    pending = true
    try {
      const response = await fetch('/api/public', {
        cache: 'no-store',
        signal: AbortSignal.timeout(6500),
      })
      if (!response.ok) return
      const data = (await response.json()) as { entries: PublicEntry[] }
      if (!Array.isArray(data.entries)) return
      const published = data.entries.filter((item): item is Live => !!item.published)
      const snapshot = JSON.stringify(published.map(({ id, published }) => [id, published]))
      if (snapshot !== previous) {
        render(published)
        previous = snapshot
      }
    } catch {
      // Static pages and the last good snapshot remain usable if the API is unavailable.
    } finally {
      pending = false
    }
  }
  window.addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', refresh)
  window.setInterval(refresh, 7000)
  void refresh()
}
