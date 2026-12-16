import type { PublicEntry } from '../office/content'
import type { Content } from '../office/model'
import { attachDiscovery } from './discoveryBrief'

type Offer = PublicEntry & { published: Content }

async function currentOffers() {
  try {
    const response = await fetch('/api/public', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw Error()
    const { entries } = (await response.json()) as { entries: PublicEntry[] }
    return entries.filter((item): item is Offer => item.kind === 'offer' && !!item.published)
  } catch {
    // An offline visitor can still use the personalised plan without an estimate.
    return []
  }
}

function mount(root: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const lang = root.dataset.lang === 'fr' ? 'fr' : 'en'
  const form = get<HTMLFormElement>('#discovery-form')
  const plan = get('#discovery-plan')
  const next = get<HTMLButtonElement>('button[type=submit]')
  const back = get('[data-back]')
  const notice = get('#discovery-error')
  const questions = Array.from(form.querySelectorAll('fieldset'))
  const steps = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-step-link]'))
  const offers = get('#discovery-offers')
  const transferError = get('[data-storage-message]')
  let index = 0
  let recommended: Offer[] = []
  let summary = ''

  function show(target: number) {
    index = target
    const finished = target === questions.length
    form.hidden = finished
    plan.hidden = !finished
    notice.hidden = true
    transferError.hidden = true
    back.hidden = target === 0
    const last = target === questions.length - 1
    get('[data-next]').hidden = last
    get('[data-finish]').hidden = !last
    questions.forEach((item, i) => {
      item.hidden = i !== target
      const parent = steps[i].parentElement!
      steps[i].disabled = i >= target
      if (i === target) parent.setAttribute('aria-current', 'step')
      else parent.removeAttribute('aria-current')
    })
    const heading = get(finished ? '#plan-title' : 'fieldset:not([hidden]) legend')
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'nearest' })
  }

  function selectedOffers() {
    return recommended.filter((_, i) => offers.querySelectorAll('input')[i].checked)
  }

  function total() {
    const selected = selectedOffers()
    const amount = selected.reduce((sum, offer) => sum + offer.published.price, 0)
    get('.total').hidden = selected.length === 0
    const price = get('.total [data-money]')
    price.dataset.money = String(amount)
    price.textContent = amount.toLocaleString('fr-FR') + ' FCFA'
  }

  function renderPlan(catalogue: Offer[]) {
    const answers = Array.from(form.querySelectorAll<HTMLInputElement>('input:checked'))
    const priorities = answers.map((choice) => choice.parentElement!.querySelector('span')!.textContent!)
    const advice = answers.map((choice) => get('#advice-' + choice.value).textContent!)
    const overview = priorities.join(' · ')
    get('.plan-summary').textContent = overview
    get('[data-advice-list]').replaceChildren(
      ...advice.map((text) => {
        const item = document.createElement('li')
        item.textContent = text
        return item
      }),
    )
    summary = [get('#plan-title').textContent, overview, ...advice].join('\n')
    get('[data-letterhead]').hidden = !answers.some((answer) => answer.value === 'letters')
    // One visual identity package covers both templates and a visual system.
    // Recommend only published offers and never charge twice for the same package.
    const ids = new Set(answers.flatMap((input) => (input.dataset.offer ? [input.dataset.offer] : [])))
    recommended = catalogue.filter((entry) => ids.has(entry.id))
    get('[data-unavailable]').hidden = recommended.length === ids.size
    get('[data-estimate-note]').hidden = !recommended.length
    offers.replaceChildren()
    for (const { id, published } of recommended) {
      const label = document.createElement('label')
      const option = document.createElement('input')
      option.type = 'checkbox'
      option.value = id
      option.checked = true
      const copy = document.createElement('span')
      const title = document.createElement('strong')
      const detail = document.createElement('small')
      title.textContent = published[lang].title
      detail.textContent = published[lang].summary
      copy.append(title, detail)
      const price = document.createElement('bdi')
      price.dataset.money = String(published.price)
      price.textContent = published.price.toLocaleString('fr-FR') + ' FCFA'
      label.append(option, copy, price)
      offers.append(label)
    }
    total()
  }

  next.disabled = false
  steps.forEach((step, i) => step.addEventListener('click', () => show(i)))
  back.addEventListener('click', () => show(index - 1))
  form.addEventListener('change', () => {
    notice.hidden = true
  })
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (next.disabled || form.hidden) return
    const question = questions[index]
    if (!question.querySelector('input:checked')) {
      notice.hidden = false
      question.querySelector('input')!.focus()
      return
    }
    if (index < questions.length - 1) {
      show(index + 1)
      return
    }
    next.disabled = true
    form.setAttribute('aria-busy', 'true')
    const catalogue = await currentOffers()
    form.removeAttribute('aria-busy')
    next.disabled = false
    if (question !== questions[index] || !question.querySelector('input:checked')) return
    renderPlan(catalogue)
    show(questions.length)
  })
  offers.addEventListener('change', total)
  get('[data-restart]').addEventListener('click', () => {
    form.reset()
    show(0)
  })

  get('[data-brief-start]').addEventListener('click', () => {
    const url = new URL('/' + lang + '/contact/', location.origin)
    const locale = new URLSearchParams(location.search).get('locale')
    if (locale) url.searchParams.set('locale', locale)
    const selection = selectedOffers()
    const phases = new Set(selection.map((offer) => offer.published.service))
    const phase =
      phases.size === 1 ? selection[0].published.service : selection.length ? 'unsure' : 'identity'
    url.searchParams.set('service', phase)
    url.searchParams.set('goal', get<HTMLInputElement>('[name=goal]:checked').value)
    if (selection.length) url.searchParams.set('offers', selection.map((entry) => entry.id).join(','))
    if (transferError.hidden && !attachDiscovery(url, summary)) {
      transferError.hidden = false
      return
    }
    location.assign(url)
  })

  get('[data-plan-download]').addEventListener('click', () => {
    const content: string[] = ['Elcomware', summary]
    const selected = offers.querySelectorAll('label:has(:checked)')
    if (selected.length) {
      content.push(get('.proposal h3').textContent!)
      for (const row of selected) {
        content.push(
          row.querySelector('strong')!.textContent + ' · ' + row.querySelector('bdi')!.textContent,
        )
        content.push(row.querySelector('small')!.textContent!)
      }
      content.push(
        Array.from(get('.total').children)
          .map((item) => item.textContent)
          .join(' · '),
      )
      content.push(get('[data-estimate-note]').textContent!)
    }
    if (!get('[data-unavailable]').hidden) content.push(get('[data-unavailable]').textContent!)
    const link = document.createElement('a')
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + content.join('\n\n')], { type: 'text/plain;charset=utf-8' }),
    )
    link.href = url
    link.download = 'elcomware-' + (lang === 'fr' ? 'plan-identite' : 'identity-plan') + '.txt'
    plan.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  })
}

const root = document.querySelector<HTMLElement>('[data-discover]')
if (root) mount(root)
