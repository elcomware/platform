import { account } from './account.mjs'
import { validControls } from './valid-controls.mjs'
import { publicJobs, submitApplication, seedPeople } from './careers.mjs'
import { accounts, session, startSession } from './sessions.mjs'
import { validHR, seedOnboarding } from './hr.mjs'
import { validStudio } from './studio.mjs'
import { validStrategy } from './strategy.mjs'
import { validUnits } from './units.mjs'
import { upgradeStrategy } from './strategy.mjs'
import { validFinance } from './finance.mjs'
import { upgradeTeam, visibleState, authorisedState, allowed } from './roles.mjs'
import { portalState, portalUpdate } from './portal.mjs'
import { upgrade, validSite, publicSite } from './site.mjs'

// Shared by the loopback server and the private preview Worker. The host controls access.
// This demo has one workspace. store.write(rev, state) must be atomic and increment rev.
const MAX_STATE = 1_500_000
const encoder = new TextEncoder()
const routes = new Map([
  ['/api/jobs', ['GET']],
  ['/api/apply', ['POST']],
  ['/api/accounts', ['GET']],
  ['/api/login', ['POST']],
  ['/api/account', ['GET', 'POST']],
  ['/api/logout', ['POST']],
  ['/api/state', ['GET', 'PUT']],
  ['/api/public', ['GET']],
  ['/api/demo-team', ['GET']],
  ['/api/portal', ['GET', 'PUT']],
  ['/api/brief', ['POST']],
  ['/api/reset', ['POST']],
])

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  })
}

const error = (status, message) => json({ error: message }, status)
const conflict = () => error(409, 'The workspace changed. Refresh and try again.')
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const strings = (v, keys) => object(v) && keys.split(' ').every((key) => typeof v[key] === 'string')
const list = (v, check) => Array.isArray(v) && v.every(check)
const price = (n) => Number.isFinite(n) && n >= 0
const service = (v) => ['identity', 'technology', 'environment', 'unsure'].includes(v)
const scopeKeys = ['before', 'deliverables', 'after']
const copy = (v) =>
  strings(v, 'title summary body') &&
  scopeKeys.every((key) => v[key] === undefined || (typeof v[key] === 'string' && v[key].length <= 500))
const content = (v) =>
  strings(v, 'image') &&
  (v.heroStyle === undefined || ['film', 'gallery', 'split', 'cover'].includes(v.heroStyle)) &&
  (v.heroShade === undefined ||
    (Number.isInteger(v.heroShade) && v.heroShade >= 30 && v.heroShade <= 85)) &&
  (v.icon === undefined || typeof v.icon === 'string') &&
  (v.category === undefined ||
    ['identity', 'website', 'technology', 'environment'].includes(v.category)) &&
  service(v.service) &&
  price(v.price) &&
  copy(v.en) &&
  copy(v.fr)
const activity = (v) => strings(v, 'id at body author')

function records(rows, check) {
  return (
    list(rows, (item) => strings(item, 'id') && item.id.length > 0 && check(item)) &&
    new Set(rows.map((item) => item.id)).size === rows.length
  )
}

// Reject malformed workspace replacements before they can break other views.
function validState(s) {
  return (
    object(s) &&
    validSite(s) &&
    validHR(s) &&
    validFinance(s) &&
    validStudio(s) &&
    validStrategy(s) &&
    validUnits(s) &&
    (s.controls === undefined ||
      (Array.isArray(s.projects) &&
        Array.isArray(s.tasks) &&
        validControls(s.controls, s.projects, s.tasks))) &&
    records(s.members, (m) => strings(m, 'name role')) &&
    s.members.length > 0 &&
    records(
      s.entries,
      (e) =>
        ['home', 'story', 'service', 'offer', 'work', 'article'].includes(e.kind) &&
        strings(e, 'updated') &&
        (e.publishedAt === undefined ||
          (typeof e.publishedAt === 'string' && Number.isFinite(Date.parse(e.publishedAt)))) &&
        content(e.draft) &&
        (e.published === null || content(e.published)) &&
        list(e.history, (item) => strings(item, 'at') && content(item.content)),
    ) &&
    records(
      s.leads,
      (l) =>
        strings(
          l,
          'name organisation contact preferred objective budget timeframe goal source created owner nextAction followUp',
        ) &&
        service(l.service) &&
        (l.requestedOffers === undefined ||
          records(l.requestedOffers, (item) => strings(item, 'label') && price(item.price))) &&
        ['New', 'Discovery', 'Proposal', 'Won', 'Lost'].includes(l.stage) &&
        list(l.activities, activity),
    ) &&
    records(
      s.quotes,
      (q) =>
        strings(q, 'leadId title created validUntil notes') &&
        ['Draft', 'Shared', 'Accepted', 'Declined'].includes(q.status) &&
        list(
          q.items,
          (i) => strings(i, 'label') && price(i.price) && Number.isFinite(i.qty) && i.qty > 0,
        ),
    ) &&
    records(
      s.projects,
      (p) =>
        strings(p, 'leadId name client owner due description sprint sprintGoal') &&
        ['Discover', 'Develop', 'Deploy', 'Complete'].includes(p.stage) &&
        typeof p.clientAccess === 'boolean' &&
        records(
          p.versions,
          (v) =>
            strings(v, 'title url description created') &&
            typeof v.shared === 'boolean' &&
            ['Pending', 'Changes requested', 'Approved'].includes(v.status) &&
            list(v.comments, activity),
        ),
    ) &&
    records(
      s.tasks,
      (t) =>
        strings(t, 'projectId title description assignee due sprint blocked') &&
        price(t.points) &&
        ['Low', 'Medium', 'High'].includes(t.priority) &&
        ['Backlog', 'To do', 'In progress', 'Review', 'Done'].includes(t.status),
    ) &&
    records(
      s.messages,
      (m) =>
        strings(m, 'leadId at body') &&
        ['client', 'team'].includes(m.from) &&
        typeof m.read === 'boolean',
    ) &&
    (s.invoices === undefined ||
      records(
        s.invoices,
        (i) =>
          strings(i, 'projectId due title') &&
          (i.issuedOn === undefined ||
            (/^\d{4}-\d{2}-\d{2}$/.test(i.issuedOn) && Number.isFinite(Date.parse(i.issuedOn)))) &&
          price(i.amount) &&
          (i.payments === undefined ||
            (records(
              i.payments,
              (p) =>
                strings(p, 'date reference author') && Number.isSafeInteger(p.amount) && p.amount > 0,
            ) &&
              i.payments.reduce((sum, p) => sum + p.amount, 0) <= i.amount &&
              (i.status !== 'Draft' || i.payments.length === 0) &&
              (i.status !== 'Paid' || i.payments.reduce((sum, p) => sum + p.amount, 0) === i.amount))) &&
          ['Draft', 'Issued', 'Paid'].includes(i.status),
      )) &&
    (s.tickets === undefined ||
      records(
        s.tickets,
        (t) =>
          strings(t, 'projectId title body at owner') &&
          ['Open', 'In progress', 'Resolved'].includes(t.status) &&
          (t.replies === undefined || list(t.replies, activity)),
      )) &&
    (s.campaigns === undefined ||
      records(
        s.campaigns,
        (c) =>
          strings(c, 'name articleId channel due') &&
          ['Planned', 'Ready', 'Complete'].includes(c.status),
      )) &&
    list(s.events, activity) &&
    object(s.integrations) &&
    Object.values(s.integrations).every((v) => typeof v === 'boolean')
  )
}

function publicEntries(entries) {
  // Explicit projection prevents draft, history or contact fields leaking into a published page.
  const language = (copy, kind) => {
    const { title, summary, body } = copy
    const publicCopy = { title, summary, body }
    if (kind === 'offer')
      for (const key of scopeKeys) if (typeof copy[key] === 'string') publicCopy[key] = copy[key]
    return publicCopy
  }
  return entries
    .filter((item) => item.published)
    .map(({ id, kind, published, updated, publishedAt }) => ({
      id,
      kind,
      updated: publishedAt ?? updated,
      published: {
        en: language(published.en, kind),
        fr: language(published.fr, kind),
        image: published.image,
        ...(kind === 'home' && (published.heroStyle || published.heroShade)
          ? { heroStyle: published.heroStyle, heroShade: published.heroShade }
          : {}),
        icon: published.icon,
        category: published.category,
        price: published.price,
        service: published.service,
      },
    }))
}

function briefFields(body) {
  const keys = [
    'id',
    'name',
    'organisation',
    'contact',
    'preferred',
    'service',
    'objective',
    'budget',
    'timeframe',
    'goal',
  ]
  const b = {}
  for (const key of keys) {
    const optional = key === 'organisation' || key === 'budget'
    const input = optional && body[key] === undefined ? '' : body[key]
    if (typeof input !== 'string' || input.length > (key === 'objective' ? 2500 : 254)) return null
    b[key] = input.trim()
    if (!optional && !b[key]) return null
  }
  if (
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(b.id) ||
    !service(b.service) ||
    !['launch', 'upgrade', 'unsure'].includes(b.goal) ||
    !['soon', 'quarter', 'later', 'flexible'].includes(b.timeframe) ||
    !['email', 'phone', 'whatsapp'].includes(b.preferred)
  )
    return null
  if (body.offerIds !== undefined) {
    if (
      !list(body.offerIds, (id) => typeof id === 'string' && /^offer-[a-zA-Z0-9-]{1,80}$/.test(id)) ||
      body.offerIds.length > 50
    )
      return null
    b.offerIds = Array.from(new Set(body.offerIds))
  }
  const validContact =
    b.preferred === 'email'
      ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.contact)
      : /^\+?[\d\s().-]+$/.test(b.contact) && /^\d{7,15}$/.test(b.contact.replace(/\D/g, ''))
  return validContact ? b : null
}

async function load(store, seed) {
  const current = await store.read()
  if (current) {
    // Upgrade an existing private preview without replacing any edits. Only link
    // the additional examples to demo projects that are still present.
    const s = current.state
    if (seed.members.some((m) => m.id === 'm11')) {
      seedPeople(s)
      seedOnboarding(s)
    }
    // Refresh the default home only when the previous demo copy is untouched.
    const home = s.entries.find((row) => row.kind === 'home')
    const fresh = seed.entries.find((row) => row.kind === 'home')
    if (
      home &&
      fresh &&
      !home.history.length &&
      home.updated === '2026-12-16T10:00:00Z' &&
      home.published?.image === 'school' &&
      home.published.en.summary === 'We build customised solutions that help people work better.' &&
      JSON.stringify(home.draft) === JSON.stringify(home.published)
    ) {
      home.published.image = home.draft.image = fresh.published.image
      home.published.en.summary = home.draft.en.summary = fresh.published.en.summary
      if (home.published.fr.summary === 'Nous créons des solutions sur mesure pour mieux travailler.')
        home.published.fr.summary = home.draft.fr.summary = fresh.published.fr.summary
    }
    for (const key of ['tickets', 'invoices', 'campaigns']) {
      if (s[key] === undefined && seed[key])
        s[key] = structuredClone(
          seed[key].filter((row) =>
            row.projectId
              ? s.projects.some((p) => p.id === row.projectId)
              : s.entries.some((e) => e.id === row.articleId),
          ),
        )
    }
    upgradeTeam(s, seed)
    upgradeStrategy(s)
    upgrade(s, seed)
    return current
  }
  const initial = structuredClone(seed)
  upgradeStrategy(initial)
  if (seed.members.some((m) => m.id === 'm11')) {
    seedPeople(initial)
    seedOnboarding(initial)
  }
  if (await store.write(0, initial)) return { rev: 1, state: initial }
  return store.read()
}

const tooLarge = (state) => encoder.encode(JSON.stringify(state)).length > MAX_STATE

async function submit(store, seed, brief) {
  // A simultaneous CMS save should never be overwritten by an incoming enquiry.
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await load(store, seed)
    if (!current) continue
    const { rev, state } = current
    if (state.leads.some((lead) => lead.id === brief.id)) return json({ id: brief.id })
    const at = new Date().toISOString()
    const event = {
      id: crypto.randomUUID(),
      at,
      author: 'Website',
      body: 'New brief from ' + (brief.organisation || brief.name),
    }
    // The browser sends IDs only. The CRM records the published scope and price
    // at submission so a later catalogue revision cannot silently change a quote.
    const { offerIds = [], ...fields } = brief
    const requestedOffers = offerIds.flatMap((id) => {
      const item = state.entries.find((row) => row.kind === 'offer' && row.id === id)?.published
      return item ? [{ id, label: item.en.title, price: item.price }] : []
    })
    if (requestedOffers.length !== offerIds.length)
      return error(400, 'Please refresh the available offers.')
    const lead = {
      ...fields,
      ...(requestedOffers.length ? { requestedOffers } : {}),
      source: 'Website',
      created: at,
      stage: 'New',
      owner: state.members[0].id,
      nextAction: 'Confirm the requested work with the client',
      followUp: at.slice(0, 10),
      activities: [event],
    }
    const message = {
      id: crypto.randomUUID(),
      leadId: brief.id,
      at,
      body: brief.objective,
      from: 'client',
      read: false,
    }
    const next = {
      ...state,
      leads: [lead, ...state.leads],
      messages: [...state.messages, message],
      events: [event, ...state.events],
    }
    if (state.integrations.hubspot)
      next.events.unshift({
        id: crypto.randomUUID(),
        at,
        author: 'HubSpot',
        body: 'New enquiry · ' + lead.id,
      })
    if (state.integrations.slack) {
      next.events.unshift({
        id: crypto.randomUUID(),
        at,
        author: 'Slack',
        body: 'New enquiry • ' + lead.id,
      })
    }
    if (tooLarge(next)) return error(413, 'Demo workspace is full.')
    if (await store.write(rev, next)) return json({ id: brief.id })
  }
  return conflict()
}

async function parse(req, max) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || ''))
    return error(415, 'Expected JSON.')
  const oversized = () => error(413, 'Payload too large.')
  if (Number(req.headers.get('content-length')) > max) return oversized()
  if (!req.body) return error(400, 'Missing JSON body.')
  const reader = req.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let body = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return oversized()
    }
    body += decoder.decode(value, { stream: true })
  }
  try {
    const parsed = JSON.parse(body + decoder.decode())
    if (object(parsed)) return parsed
  } catch {
    /* Do not echo sensitive input in a parse error. */
  }
  return error(400, 'Expected a JSON object.')
}

export async function api(request, store, seed) {
  try {
    const { origin, pathname } = new URL(request.url)
    const source = request.headers.get('origin')
    const site = request.headers.get('sec-fetch-site')
    // An upstream preview may rewrite the host. Browsers supply Sec-Fetch-Site before that rewrite.
    if (
      site === 'cross-site' ||
      site === 'same-site' ||
      (source && source !== origin && site !== 'same-origin')
    )
      return error(403, 'Same-origin requests only.')
    const methods = routes.get(pathname)
    if (!methods) return error(404, 'Unknown endpoint.')
    if (!methods.includes(request.method)) return error(405, 'Method not allowed.')
    const portal = pathname === '/api/portal'
    if (pathname === '/api/logout') {
      await session(store, request, true)
      return json({ signedOut: true })
    }
    if (pathname === '/api/accounts' || pathname === '/api/login') {
      const current = await load(store, seed)
      if (!current) return conflict()
      if (request.method === 'GET')
        return json({
          accounts: accounts(current.state, new URL(request.url).searchParams.get('scope')),
        })
      const body = await parse(request, 2048)
      if (body instanceof Response) return body
      const match = accounts(current.state, body.scope).find(
        (a) => a.email === String(body.email).trim().toLowerCase() && a.password === body.password,
      )
      if (!match) return error(401, 'Check your email, password and sign-in page.')
      if (body.scope === 'staff' && store.accountRead) {
        const denied = await account(store, match.id, { action: 'login', code: body.code }, json)
        if (denied) return denied
      }
      return json(await startSession(store, body.scope, match.id))
    }
    const who = await session(store, request)
    if (pathname === '/api/account') {
      if (who?.scope !== 'staff') return error(403, 'Team sign-in required.')
      const body = request.method === 'GET' ? { action: 'read' } : await parse(request, 115000)
      if (body instanceof Response) return body
      if (!object(body) || body.action === 'login') return error(400, 'Invalid action.')
      return account(store, who.id, body, json, who)
    }
    const demoMember = who?.scope === 'staff' ? who.id : undefined
    if (portal && who?.scope !== 'client') return error(403, 'Client sign-in required.')
    const denied = () => error(403, 'This action is unavailable for the selected demo member.')
    if (request.method === 'GET') {
      const current = await load(store, seed)
      if (!current) return conflict()
      if (pathname === '/api/jobs') return json({ jobs: publicJobs(current.state) })
      if (pathname === '/api/demo-team')
        return json({ members: current.state.members.map(({ id, role, name }) => ({ id, role, name })) })
      if (portal) return json({ rev: current.rev, state: portalState(current.state, who.id) })
      if (pathname === '/api/public')
        return json({
          rev: current.rev,
          entries: publicEntries(current.state.entries),
          ...publicSite(current.state),
        })
      const member = current.state.members.find((m) => m.id === demoMember)
      if (!member) return denied()
      return json({ rev: current.rev, state: visibleState(current.state, member) })
    }
    const body = await parse(request, portal || pathname === '/api/state' ? MAX_STATE + 2048 : 24_000)
    if (body instanceof Response) return body
    if (pathname === '/api/apply') {
      const current = await load(store, seed)
      if (!current) return conflict()
      if (!submitApplication(current.state, body) || !validState(current.state))
        return error(400, 'Check the vacancy and your application details.')
      if (tooLarge(current.state)) return error(413, 'Demo workspace is full.')
      if (!(await store.write(current.rev, current.state))) return conflict()
      return json({ ok: true })
    }
    if (pathname === '/api/brief') {
      const brief = briefFields(body)
      if (!brief) return error(400, 'Please check your brief and contact details.')
      return await submit(store, seed, brief)
    }
    const { rev } = body
    if (!Number.isSafeInteger(rev) || rev < 1) return error(400, 'A valid revision is required.')
    const current = await load(store, seed)
    if (!current || current.rev !== rev) return conflict()
    const member = current.state.members.find((m) => m.id === demoMember)
    if (!portal && !member) return denied()
    const reset = pathname === '/api/reset'
    if (reset && !allowed(member.role, 'settings')) return denied()
    const state = reset ? structuredClone(seed) : body.state
    if (reset && seed.members.some((m) => m.id === 'm11')) {
      seedPeople(state)
      seedOnboarding(state)
    }
    if (reset) upgradeStrategy(state)
    if (!portal && !validState(state)) return error(400, 'Invalid workspace data.')
    const changed = portal
      ? portalUpdate(current.state, state, who.id)
      : reset
        ? state
        : authorisedState(
            current.state,
            state,
            member,
            typeof body.note === 'string' ? body.note.slice(0, 180) : '',
          )
    if (!changed) return denied()
    if (!reset) {
      providerEvents(current.state, changed)
      changed.events = changed.events.slice(0, 250)
    }
    if (!validState(changed)) return error(400, 'Invalid workspace data.')
    if (tooLarge(changed)) return error(413, 'Demo workspace is full.')
    if (!(await store.write(rev, changed))) return conflict()
    return json({
      rev: rev + 1,
      state: portal ? portalState(changed, who.id) : visibleState(changed, member),
    })
  } catch {
    return error(503, 'Workspace unavailable. Please try again.')
  }
}

function providerEvents(old, s) {
  const emit = (author, body) =>
    s.events.unshift({ id: crypto.randomUUID(), author, body, at: new Date().toISOString() })
  if (s.integrations.asana)
    for (const p of s.projects)
      if (!old.projects.some((x) => x.id === p.id)) emit('Asana', 'Project created · ' + p.name)
  if (s.integrations.hubspot)
    for (const l of s.leads)
      if (!old.leads.some((x) => x.id === l.id)) emit('HubSpot', 'New enquiry · ' + l.id)
  if (s.integrations.slack)
    for (const l of s.leads)
      if (!old.leads.some((x) => x.id === l.id)) emit('Slack', 'New enquiry · ' + l.id)
  if (s.integrations.github)
    for (const t of s.tasks)
      if (t.status === 'Done' && !old.tasks.some((x) => x.id === t.id && x.status === 'Done'))
        emit('GitHub', 'Completed · ' + t.title)
  if (s.integrations.whatsapp)
    for (const m of s.messages)
      if (m.from === 'team' && !old.messages.some((x) => x.id === m.id))
        emit('WhatsApp', 'Team reply · ' + m.id)
}
