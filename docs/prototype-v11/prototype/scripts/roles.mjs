import { financeWrite } from './finance.mjs'
import { visibleHR, applyHR, applyPayroll } from './hr.mjs'
import { strategyView, strategyWrite } from './strategy.mjs'
import { studioView, studioWrite } from './studio.mjs'
import { unitView, unitWrite } from './units.mjs'
// Demo identities are chosen explicitly by the site owner. Replace the selector
// with a trusted session before this application is opened to other accounts.
const director = 'Executive Director'
const marketing = 'Marketing Officer'
const technology = 'Technology Officer'
const operations = 'Operations Officer'
const revenue = 'Revenue Officer'
const sales = 'Sales Officer'
const volunteer = 'Volunteer'
const finance = 'Finance Officer'
const people = 'People Officer'
const strategy = 'Strategy Officer'
const comms = 'Communications Officer'

export const demoTeam = [
  { id: 'm1', name: 'Amavi Lawson', role: director },
  { id: 'm2', name: 'Koffi Mensah', role: technology },
  { id: 'm3', name: 'Inès Kossi', role: marketing },
  { id: 'm4', name: 'Afi Johnson', role: sales },
  { id: 'm5', name: 'Elom Agbéko', role: operations },
  { id: 'm6', name: 'Abla Amouzou', role: revenue },
  { id: 'm7', name: 'Sena Dovi', role: volunteer },
  { id: 'm8', name: 'Mina Agbo', role: people },
  { id: 'm9', name: 'Sam Nartey', role: finance },
  { id: 'm10', name: 'Nadia Ali', role: strategy },
  { id: 'm11', name: 'Yao Dossou', role: comms },
]

const delivery = ['control', 'projects', 'documents', 'support', 'board', 'team', 'client', 'portal']
const commercial = ['crm', 'contacts', 'proposals', 'inbox', 'projects']
const profiles = {
  [director]: {
    title: 'Executive overview',
    summary: 'Manage the full workspace, approve commercial terms and assign team access.',
    views: ['*'],
  },
  [marketing]: {
    title: 'Publishing and campaigns',
    summary: 'Manage the website, menus, languages and campaigns. The revenue team sets prices.',
    views: ['marketing', 'cms', 'pages', 'menus', 'locales'],
  },
  [technology]: {
    title: 'Technology delivery',
    summary: 'Manage delivery, review files, resolve support requests and test integrations.',
    views: [...delivery, 'integrations'],
  },
  [operations]: {
    title: 'Delivery and support',
    summary: 'Plan sprints, assign work, manage shared documents and handle client requests.',
    views: delivery,
  },
  [revenue]: {
    title: 'Revenue and proposals',
    summary: 'Manage pricing, sales, proposals, invoices and reports. Project progress is read-only.',
    views: [...commercial, 'finance', 'reports', 'offers'],
  },
  [sales]: {
    title: 'Sales and enquiries',
    summary:
      'Manage clients and proposals, then hand accepted work to delivery. Project progress is read-only.',
    views: commercial,
  },
  [finance]: {
    title: 'Finance desk',
    summary: 'Review approved work, reconcile payments and authorise payroll vouchers.',
    views: ['finance', 'projects'],
  },
  [people]: {
    title: 'People and culture',
    summary: 'Manage hiring, employment records, payroll preparation and review cycles.',
    views: ['team'],
  },
  [strategy]: {
    title: 'Strategy and impact',
    summary: 'Set annual targets and review results by service and business unit.',
    views: [],
  },
  [comms]: {
    title: 'Communications desk',
    summary: 'Maintain letterheads, publish resources and prepare campaigns.',
    views: ['marketing', 'cms', 'pages', 'menus', 'locales'],
  },
  Employee: {
    title: 'Employee workspace',
    summary: 'Review your work, leave, personal objectives and approved payslips.',
    views: [],
  },
  [volunteer]: {
    title: 'My assignments',
    summary:
      'Only tasks assigned to you appear here. Update their status or tell the team what is blocking you.',
    views: [],
  },
}

export const roleNames = Object.keys(profiles)
export const profile = (role) => (Object.hasOwn(profiles, role) ? profiles[role] : profiles[volunteer])
export const allowed = (role, view) =>
  [
    'overview',
    'mine',
    'people',
    'payroll',
    'reviews',
    'strategy',
    'studio',
    'units',
    'careers',
  ].includes(view) ||
  role === director ||
  profile(role).views.includes(view)

// Upgrade the original four demo seats exactly once. Never overwrite a custom
// name or promote a member who had been added with a free-form job title.
export function upgradeTeam(s, seed) {
  if (
    s.members.find((m) => m.id === 'm1')?.role === director &&
    seed.members.some((m) => m.id === 'm11')
  ) {
    for (const seat of demoTeam.slice(7))
      if (!s.members.some((m) => m.id === seat.id)) s.members.push({ ...seat })
  }
  if (s.members.find((m) => m.id === 'm1')?.role !== 'Project lead') return
  const oldRoles = ['Project lead', 'Engineer', 'Designer', 'Client relations']
  for (const [i, seat] of demoTeam.entries()) {
    const person = s.members.find((m) => m.id === seat.id)
    if (!person) s.members.push({ ...seat })
    else if (person.role === oldRoles[i]) person.role = seat.role
  }
  for (const member of s.members) {
    if (!roleNames.includes(member.role)) member.role = volunteer
  }
  for (const task of seed.tasks.filter((t) => ['m5', 'm6', 'm7'].includes(t.assignee))) {
    if (!s.tasks.some((t) => t.id === task.id) && s.projects.some((p) => p.id === task.projectId)) {
      s.tasks.push(structuredClone(task))
    }
  }
}

const providers = ['HubSpot', 'Slack', 'WhatsApp', 'GitHub', 'Asana']
const siteFields = ['menus', 'pages', 'locales']
const forCampaigns = (entry) => entry.kind !== 'offer'
const isOffer = (entry) => entry.kind === 'offer'
export function equal(a, b) {
  if (a === b) return true
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]))
  )
}

// Construct the response from permitted records. Unknown future collections
// are private by default. The directory supports the demo role switcher.
export function visibleState(state, member) {
  const { role, id } = member
  if (role === director) return state
  const has = (view) => allowed(role, view)
  const take = (view, key) => (has(view) ? (state[key] ?? []) : [])
  const entries = [marketing, comms].includes(role)
    ? state.entries.filter(forCampaigns)
    : role === revenue
      ? state.entries.filter(isOffer)
      : role === sales || role === strategy
        ? state.entries
            .filter((e) => isOffer(e) && e.published)
            .map((e) => ({ ...e, draft: e.published, history: [] }))
        : []
  const projects = has('board')
    ? state.projects
    : has('projects')
      ? state.projects.map((p) => ({ ...p, versions: [], description: '', sprintGoal: '' }))
      : []
  const tasks =
    has('board') || has('projects') ? state.tasks : state.tasks.filter((t) => t.assignee === id)
  const view = {
    ...visibleHR(state, member),
    ...strategyView(state, member),
    ...studioView(state, member),
    ...unitView(state, member),
    ...(role === finance && state.finance !== undefined ? { finance: state.finance } : {}),
    ...(has('control') && state.controls ? { controls: state.controls } : {}),
    members: state.members,
    entries,
    tasks,
    projects,
    leads: take('crm', 'leads'),
    messages: take('inbox', 'messages'),
    quotes:
      role === finance
        ? state.quotes.filter((q) => q.status === 'Accepted')
        : take('proposals', 'quotes'),
    campaigns: take('marketing', 'campaigns'),
    tickets: has('reports')
      ? (state.tickets ?? []).map((t) => ({ ...t, body: '', replies: [] }))
      : take('support', 'tickets'),
    invoices: take('finance', 'invoices'),
    events: has('integrations') ? state.events.filter((e) => providers.includes(e.author)) : [],
    integrations: has('integrations') ? state.integrations : {},
  }
  if ([marketing, comms].includes(role))
    for (const key of siteFields) if (state[key]) view[key] = state[key]
  const contact = state.menus?.published?.contact
  if (contact && (role === sales || role === revenue)) {
    // Commercial documents use only these read-only, published fields.
    view.documentContact = Object.fromEntries(
      ['organisation', 'address', 'phone', 'email']
        .filter((key) => typeof contact[key] === 'string')
        .map((key) => [key, contact[key]]),
    )
  }
  return view
}

const serviceStages = new Map([
  ['identity', 'Discover'],
  ['technology', 'Develop'],
  ['environment', 'Deploy'],
])

// Quote lines can be added or removed after an enquiry. Match the agreed
// lines first, using the original offer ID if its title has since changed.
// A mixed or unclassified brief needs an explicit choice at acceptance.
export function projectEntryStages(lead, quote, entries) {
  const offers = entries.filter((entry) => isOffer(entry) && entry.published)
  const stages = new Set()
  for (const { label } of quote.items) {
    const requested = lead.requestedOffers?.filter((item) => item.label === label) ?? []
    const linked = offers.filter((offer) => requested.some((item) => item.id === offer.id))
    const matches = linked.length ? linked : offers.filter((o) => o.published.en.title === label)
    for (const offer of matches) {
      const stage = serviceStages.get(offer.published.service)
      if (stage) stages.add(stage)
    }
  }
  if (stages.size) return [...stages]
  const fallback = serviceStages.get(lead.service)
  return fallback ? [fallback] : [...serviceStages.values()]
}

function acceptedHandoff(next, before, submitted) {
  // Commercial staff may open one new project and its three starter tasks
  // on acceptance. Existing project scope and sprint plans stay read-only.
  const added = submitted.projects.filter((p) => !before.projects.some((x) => x.id === p.id))
  if (!added.length) return true
  if (added.length !== 1) return false
  const [p] = added
  const starters = submitted.tasks.filter((t) => t.projectId === p.id)
  const lead = submitted.leads.find((l) => l.id === p.leadId && l.stage === 'Won')
  const accepted = submitted.quotes.find((q) => q.leadId === p.leadId && q.status === 'Accepted')
  const original = before.leads.find((l) => l.id === p.leadId)
  const shared = before.quotes.find(
    (q) => q.id === accepted?.id && q.leadId === p.leadId && q.status === 'Shared',
  )
  if (
    !lead ||
    !accepted ||
    !original ||
    !shared ||
    !equal(accepted, { ...shared, status: 'Accepted' }) ||
    lead.service !== original.service ||
    !equal(lead.requestedOffers, original.requestedOffers) ||
    p.clientAccess ||
    p.versions.length ||
    !projectEntryStages(original, shared, before.entries).includes(p.stage) ||
    before.projects.some((project) => project.leadId === p.leadId) ||
    starters.length !== 3 ||
    starters.some((t) => t.assignee !== p.owner || !['To do', 'Backlog'].includes(t.status))
  )
    return false
  next.projects = [p, ...before.projects]
  // The handoff contains the agreed scope for the delivery team. Compare
  // subsequent changes against the same read-only summary Sales receives.
  submitted.projects = submitted.projects.map((row) =>
    row.id === p.id ? { ...row, description: '', sprintGoal: '' } : row,
  )
  next.tasks.push(...starters)
  return true
}

// Change only the granted fields, then compare a fresh projection with the
// submitted snapshot. Attempts to edit hidden, read-only or foreign records
// fail atomically. Never replace a complete workspace with a partial view.
export function authorisedState(before, submitted, member, note) {
  const { role, id } = member
  const selected = visibleState(before, member)
  if ([director, finance].includes(role) && !financeWrite(before, submitted, member)) return null
  if (role === director) {
    if (
      !submitted.members.some((m) => m.id === id && m.role === director) ||
      !submitted.members.some((m) => m.id === before.members[0].id && m.role === director) ||
      !submitted.members.every((m) => roleNames.includes(m.role)) ||
      !unitWrite(before, submitted, member, {}) ||
      !applyPayroll({ ...before }, before, submitted, member)
    )
      return null
    return submitted
  }
  const next = { ...before }
  if (
    !applyHR(next, before, submitted, member) ||
    !strategyWrite(before, submitted, member, next) ||
    !studioWrite(before, submitted, member, next) ||
    !unitWrite(before, submitted, member, next)
  )
    return null
  if (allowed(role, 'board')) {
    if (submitted.controls) next.controls = submitted.controls
    next.projects = submitted.projects
    next.tasks = submitted.tasks
    next.tickets = submitted.tickets
  } else {
    const mine = new Map(submitted.tasks.map((task) => [task.id, task]))
    next.tasks = before.tasks.map((task) => {
      const edit = mine.get(task.id)
      return task.assignee === id && edit
        ? { ...task, status: edit.status, blocked: edit.blocked }
        : task
    })
  }
  if (allowed(role, 'crm')) {
    next.leads = submitted.leads
    next.quotes = submitted.quotes
    next.messages = submitted.messages
    if (!acceptedHandoff(next, before, submitted)) return null
  }
  if (role === revenue || [marketing, comms].includes(role)) {
    const writable = [marketing, comms].includes(role) ? forCampaigns : isOffer
    const pending = new Map(submitted.entries.filter(writable).map((entry) => [entry.id, entry]))
    const original = before.entries.filter(writable)
    // Keep the ordering of other departments' content and preserve their drafts.
    if (!original.every((e) => pending.has(e.id))) return null
    next.entries = [
      ...[...pending.values()].filter((e) => !original.some((x) => x.id === e.id)),
      ...before.entries.map((e) => (writable(e) ? pending.get(e.id) : e)),
    ]
  }
  if ([marketing, comms].includes(role)) {
    next.campaigns = submitted.campaigns
    for (const key of siteFields) if (submitted[key]) next[key] = submitted[key]
  }
  if (role === revenue || role === finance) next.invoices = submitted.invoices
  if (role === finance && submitted.finance !== undefined) next.finance = submitted.finance
  if (role === technology) {
    next.integrations = submitted.integrations
    // Allow a single simulated integration test, never rewriting the log.
    if (submitted.events.length === selected.events.length + 1) {
      const first = submitted.events[0]
      if (
        !providers.includes(first.author) ||
        !first.body.startsWith('Test · ') ||
        !before.integrations[first.author.toLowerCase()]
      )
        return null
      next.events = [first, ...before.events]
    }
  }
  if (!equal(visibleState(next, member), submitted)) return null
  next.events = [
    {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      author: member.name,
      body: note || 'Workspace updated',
    },
    ...next.events,
  ].slice(0, 250)
  return next
}
