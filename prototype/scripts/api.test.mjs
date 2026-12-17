import { startSession } from './sessions.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from './api.mjs'
import { upgrade } from './site.mjs'
import { entries } from '../src/office/content.ts'
import { defaultMenus } from '../src/site/menus.ts'

const copy = { title: 'Our work', summary: 'Hello', body: 'Read more' }
const live = { en: copy, fr: copy, image: 'studio', price: 0, service: 'identity' }
const draft = { ...live, en: { ...copy, body: 'Future copy' } }
const page = { id: 'one', kind: 'work', draft, published: live, history: [], updated: '2026-01-01' }
const seed = {
  members: [{ id: 'a', name: 'A', role: 'Executive Director' }],
  entries: [page, { ...page, id: 'two', published: null }],
  leads: [],
  projects: [],
  tasks: [],
  quotes: [],
  messages: [],
  events: [],
  integrations: {},
}
const brief = {
  id: crypto.randomUUID(),
  name: 'École Exemple',
  contact: 'demo@example.org',
  preferred: 'email',
  service: 'identity',
  objective: 'Site d’admission',
  goal: 'launch',
  timeframe: 'soon',
}

function example() {
  let current = null
  const store = {
    async read() {
      return structuredClone(current)
    },
    async write(expected, state) {
      if ((current?.rev ?? 0) !== expected) return false
      current = { rev: expected + 1, state: structuredClone(state) }
      return true
    },
  }
  return async (path = 'state', method = 'GET', data, headers = {}) =>
    api(
      new Request('https://studio.test/api/' + path, {
        method,
        body: data === undefined ? undefined : JSON.stringify(data),
        headers: {
          'content-type': 'application/json',
          'X-Workspace-Session': (await startSession(store, 'staff', 'a')).token,
          ...headers,
        },
      }),
      store,
      seed,
    )
}

test('only explicitly published content reaches the public view', async () => {
  const request = example()
  const { rev, state } = await (await request()).json()
  state.entries[0].published.en.private = 'must not leak'
  state.entries[0].history = [{ at: '2026-01-01', content: draft }]
  assert.equal((await request('state', 'PUT', { rev, state })).status, 200)
  const response = await request('public')
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(await response.json(), {
    rev: 2,
    entries: [{ id: 'one', kind: 'work', published: live, updated: page.updated }],
  })
})

test('new briefs initialise once, produce one message and survive concurrent retries', async () => {
  const request = example()
  const second = {
    ...brief,
    id: crypto.randomUUID(),
    preferred: 'whatsapp',
    contact: '+1 (202) 555-0123',
  }
  const responses = await Promise.all([brief, brief, second].map((b) => request('brief', 'POST', b)))
  for (const response of responses) assert.equal(response.status, 200)
  assert.deepEqual(await (await request('brief', 'POST', brief)).json(), { id: brief.id })
  const { rev, state } = await (await request()).json()
  assert.equal(rev, 3)
  assert.equal(state.leads.length, 2)
  assert.equal(state.messages.length, 2)
  assert.equal(state.events.length, 2)
  assert.equal(state.messages.find((m) => m.leadId === brief.id).body, brief.objective)
  const lead = state.leads.find((l) => l.id === brief.id)
  assert.equal(lead.name, brief.name)
  assert.equal(lead.stage, 'New')
  assert.equal(lead.owner, 'a')
  assert.equal(seed.leads.length, 0)
  assert.equal((await request('state', 'PUT', { rev, state })).status, 200)
})

test('stale updates and resets cannot erase a newer enquiry', async () => {
  const request = example()
  const old = await (await request()).json()
  await request('brief', 'POST', brief)
  assert.equal((await request('state', 'PUT', old)).status, 409)
  assert.equal((await request('reset', 'POST', { rev: 1 })).status, 409)
  assert.equal((await (await request()).json()).state.leads.length, 1)
  assert.deepEqual(await (await request('reset', 'POST', { rev: 2 })).json(), { rev: 3, state: seed })
})

test('reject malformed enquiries, out-of-scope requests and incomplete state', async () => {
  const request = example()
  for (const patch of [
    { preferred: 'fax' },
    { name: '  ' },
    { objective: 'x'.repeat(2501) },
    { id: 'bogus' },
    { service: 'none' },
    { contact: 'bad' },
    { goal: 'other' },
    { timeframe: 'rare' },
  ]) {
    assert.equal((await request('brief', 'POST', { ...brief, ...patch })).status, 400)
  }
  assert.equal((await request('state', 'PUT', { rev: 1, state: {} })).status, 400)
  assert.equal(
    (await request('state', 'PUT', { rev: 1, state: { ...seed, entries: [page, page] } })).status,
    400,
  )
  assert.equal((await request('brief', 'POST', brief, { origin: 'https://other.test' })).status, 403)
  assert.equal(
    (await request('state', 'GET', undefined, { 'sec-fetch-site': 'cross-site' })).status,
    403,
  )
  assert.equal((await request('brief', 'POST', brief, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await request('brief', 'POST', { ...brief, objective: 'x'.repeat(26000) })).status, 413)
  assert.equal((await request('brief')).status, 405)
  assert.equal((await request('unknown')).status, 404)
  assert.deepEqual(await (await request()).json(), { rev: 1, state: seed })
})

test('Slack preview uses only a reference and is not repeated on retry', async () => {
  const request = example()
  const initial = await (await request()).json()
  initial.state.integrations.slack = true
  assert.equal((await request('state', 'PUT', initial)).status, 200)
  for (let i = 0; i < 2; i++) await request('brief', 'POST', brief)
  const { state } = await (await request()).json()
  const alerts = state.events.filter((e) => e.author === 'Slack')
  assert.equal(alerts.length, 1)
  assert.equal(alerts[0].body, 'New enquiry • ' + brief.id)
})

test('commercial and support data stay inside the workspace and malformed values are refused', async () => {
  const request = example()
  const snapshot = await (await request()).json()
  snapshot.state.tickets = [
    {
      id: 't',
      projectId: 'p',
      title: 'Access',
      body: 'Private request',
      status: 'Open',
      owner: 'a',
      at: '2026-12-16',
      replies: [],
    },
  ]
  snapshot.state.campaigns = [
    {
      id: 'c',
      name: 'Campaign',
      articleId: 'one',
      channel: 'Email',
      due: '2026-12-20',
      status: 'Ready',
    },
  ]
  snapshot.state.invoices = [
    { id: 'i', projectId: 'p', title: 'Service', amount: 50000, due: '2026-12-31', status: 'Draft' },
  ]
  const result = await request('state', 'PUT', snapshot)
  assert.equal(result.status, 200)
  const live = await (await request('public')).json()
  assert.deepEqual(Object.keys(live).sort(), ['entries', 'rev'])
  const next = await result.json()
  next.state.invoices[0].amount = -1
  assert.equal((await request('state', 'PUT', next)).status, 400)
  next.state.invoices[0].amount = 50000
  next.state.tickets[0].replies.push({ body: 1 })
  assert.equal((await request('state', 'PUT', next)).status, 400)
})

test('HubSpot simulation records one reference when a website submission retries', async () => {
  const request = example()
  const snapshot = await (await request()).json()
  snapshot.state.integrations.hubspot = true
  await request('state', 'PUT', snapshot)
  await request('brief', 'POST', brief)
  await request('brief', 'POST', brief)
  const { state } = await (await request()).json()
  const events = state.events.filter((e) => e.author === 'HubSpot')
  assert.equal(events.length, 1)
  assert.equal(events[0].body, 'New enquiry · ' + brief.id)
})

test('a brief accepts only published offer ids and snapshots the server price', async () => {
  const request = example()
  const record = await (await request()).json()
  const published = { ...live, price: 345000 }
  record.state.entries.push({ ...page, kind: 'offer', id: 'offer-live', draft, published })
  record.state.entries.push({ ...page, kind: 'offer', id: 'offer-hidden', draft, published: null })
  assert.equal((await request('state', 'PUT', record)).status, 200)
  assert.equal((await request('brief', 'POST', { ...brief, offerIds: ['offer-hidden'] })).status, 400)
  assert.equal(
    (
      await request('brief', 'POST', {
        ...brief,
        offerIds: ['offer-live', 'offer-live'],
        requestedOffers: [{ price: 1 }],
      })
    ).status,
    200,
  )
  const data = await (await request()).json()
  assert.deepEqual(data.state.leads[0].requestedOffers, [
    { id: 'offer-live', label: 'Our work', price: 345000 },
  ])
})

test('saving a later draft does not move a published journal article to the top', async () => {
  const request = example()
  const snapshot = await (await request()).json()
  Object.assign(snapshot.state.entries[0], {
    kind: 'article',
    publishedAt: '2026-05-01T00:00:00Z',
    updated: '2026-06-01T00:00:00Z',
  })
  assert.equal((await request('state', 'PUT', snapshot)).status, 200)
  const published = await (await request('public')).json()
  assert.equal(published.entries[0].updated, '2026-05-01T00:00:00Z')
  assert.equal(published.entries[0].published.en.body, live.en.body)
  const next = await (await request()).json()
  next.state.entries[0].publishedAt = 'unknown'
  assert.equal((await request('state', 'PUT', next)).status, 400)
})

test('upgrade refreshes default services without changing editorial decisions and prices', () => {
  const fresh = {
    entries: entries.map((e) => ({ ...e, draft: structuredClone(e.published), history: [] })),
  }
  const prior = structuredClone(fresh)
  const identity = prior.entries.find((e) => e.id === 'identity')
  identity.published.en.title = 'Discover'
  identity.draft.en.title = 'Community branding'
  identity.draft.fr.title = 'Découvrir'
  const offer = prior.entries.find((e) => e.id === 'offer-identity')
  for (const key of ['before', 'deliverables', 'after']) {
    delete offer.draft.en[key]
    delete offer.published.en[key]
  }
  offer.published.price = 45678
  offer.draft.en.body = 'Custom handover'
  prior.menus = { draft: structuredClone(defaultMenus), published: structuredClone(defaultMenus) }
  prior.menus.published.header[0].columns[0].en = 'Discover'
  prior.menus.draft.header[0].columns[0].en = 'Our story'
  upgrade(prior, fresh)
  assert.equal(identity.published.en.title, 'Brand & identity')
  assert.equal(identity.draft.en.title, 'Community branding')
  assert.equal(identity.draft.fr.title, 'Marque et identité')
  assert.equal(prior.menus.published.header[0].columns[0].en, 'Brand & identity')
  assert.equal(prior.menus.draft.header[0].columns[0].en, 'Our story')
  assert.equal(offer.published.price, 45678)
  assert.ok(offer.published.en.before && offer.published.en.after && offer.published.en.deliverables)
  assert.equal(offer.draft.en.before, undefined)
  const once = structuredClone(prior)
  assert.deepEqual(upgrade(prior, fresh), once)
})

test('rejects malformed scope fields on a workspace write', async () => {
  const request = example()
  const { rev, state } = await (await request()).json()
  for (const [field, value] of [
    ['before', 'x'.repeat(501)],
    ['after', {}],
    ['deliverables', 42],
  ]) {
    state.entries[0].draft.en[field] = value
    assert.equal((await request('state', 'PUT', { rev, state })).status, 400)
    delete state.entries[0].draft.en[field]
  }
})
