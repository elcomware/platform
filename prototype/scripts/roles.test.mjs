import { startSession } from './sessions.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { validMenus } from './site.mjs'
import { defaultMenus } from '../src/site/menus.ts'
import { api } from './api.mjs'
import { allowed, demoTeam } from './roles.mjs'

const when = '2026-12-15'
const copy = { title: 'Our work', summary: 'Hello', body: 'Read more' }
const live = { en: copy, fr: copy, image: 'studio', price: 123, service: 'identity' }
const page = { id: 'one', kind: 'work', draft: live, published: live, history: [], updated: when }
const offer = { ...page, id: 'offer', kind: 'offer', draft: { ...live, price: 456 } }
const project = {
  id: 'p',
  leadId: 'first',
  name: 'Example',
  client: 'Academy',
  owner: 'm2',
  due: when,
  description: 'Private project scope',
  stage: 'Discover',
  sprint: 'Sprint 1',
  sprintGoal: 'Clarify requirements',
  clientAccess: false,
  versions: [],
}
const task = {
  id: 't1',
  title: 'Proofread',
  description: 'Review the draft',
  projectId: 'p',
  sprint: 'Sprint 1',
  priority: 'High',
  status: 'To do',
  assignee: 'm7',
  due: when,
  points: 2,
  blocked: '',
}
const lead = {
  id: 'lead',
  name: 'Test',
  organisation: 'Studio',
  contact: 'test@example.org',
  preferred: 'email',
  objective: 'Clarify',
  budget: '',
  timeframe: '',
  goal: '',
  source: '',
  created: when,
  owner: 'm4',
  nextAction: '',
  followUp: when,
  service: 'identity',
  stage: 'Proposal',
  activities: [],
}
const quote = {
  id: 'q',
  leadId: 'lead',
  title: 'New site',
  created: when,
  validUntil: when,
  notes: '',
  items: [],
  status: 'Shared',
}
const invoice = { id: 'i', projectId: 'p', title: 'Invoice', due: when, status: 'Issued', amount: 3000 }
const seed = {
  members: demoTeam,
  entries: [page, offer],
  projects: [project],
  invoices: [invoice],
  leads: [lead],
  quotes: [quote],
  tasks: [task, { ...task, id: 't2', assignee: 'm1' }],
  messages: [],
  tickets: [],
  campaigns: [],
  events: [],
  integrations: { github: false },
}
function demo(initial = seed) {
  let saved = { rev: 1, state: structuredClone(initial) }
  const store = {
    async read() {
      return structuredClone(saved)
    },
    async write(rev, state) {
      if (saved.rev !== rev) return false
      saved = { rev: rev + 1, state: structuredClone(state) }
      return true
    },
  }
  const request = async (as, body, path = 'state') =>
    api(
      new Request('https://elcomware.invalid/api/' + path, {
        headers: {
          'Content-Type': 'application/json',
          ...(as || path === 'portal'
            ? {
                'X-Workspace-Session': (
                  await startSession(
                    store,
                    path === 'portal' ? 'client' : 'staff',
                    path === 'portal' ? 'p' : as,
                  )
                ).token,
              }
            : {}),
        },
        method: path === 'reset' ? 'POST' : body ? 'PUT' : 'GET',
        body: body && JSON.stringify(body),
      }),
      store,
      seed,
    )
  const read = async (id) => {
    const res = await request(id)
    assert.equal(res.status, 200)
    return res.json()
  }
  return { request, read }
}

test('office access requires a selected seat and reads its role from stored records', async () => {
  const { read, request } = demo()
  assert.equal((await request()).status, 403)
  assert.equal((await request('invalid')).status, 403)
  const volunteer = await read('m7')
  volunteer.state.members[6].role = 'Executive Director'
  assert.equal((await request('m7', volunteer)).status, 403)
  assert.equal((await request('m2', { rev: 1 }, 'reset')).status, 403)
  assert.equal((await request('m1', { rev: 1 }, 'reset')).status, 200)
  assert.equal((await read('m7')).state.members[6].role, 'Volunteer')
})

test('volunteers see and update only their assignments without replacing unseen work', async () => {
  const { read, request } = demo()
  const snapshot = await read('m7')
  const { state } = snapshot
  assert.deepEqual(state.tasks, [task])
  for (const domain of ['leads', 'invoices', 'projects', 'entries', 'messages', 'quotes', 'events'])
    assert.deepEqual(state[domain], [])
  state.tasks[0].assignee = 'm2'
  assert.equal((await request('m7', snapshot)).status, 403)
  state.tasks[0].assignee = 'm7'
  state.tasks[0].blocked = 'Waiting for instructions'
  state.tasks[0].status = 'In progress'
  const result = await request('m7', snapshot)
  assert.equal(result.status, 200)
  assert.deepEqual((await result.json()).state.invoices, [])
  const { state: owner } = await read('m1')
  assert.equal(owner.tasks.length, 2)
  assert.equal(owner.tasks[0].status, 'In progress')
  assert.equal(owner.tasks[0].blocked, state.tasks[0].blocked)
  assert.deepEqual(owner.invoices, [invoice])
  assert.deepEqual(owner.entries, seed.entries)
  assert.equal(owner.events[0].author, 'Sena Dovi')
})

test('marketing edits, draft prices, and finance remain separate', async () => {
  const { read, request } = demo()
  const marketing = await read('m3')
  assert.deepEqual(marketing.state.entries, [page])
  assert.ok(['pages', 'menus', 'locales'].every((v) => allowed('Marketing Officer', v)))
  assert.equal(allowed('Marketing Officer', 'offers'), false)
  marketing.state.entries[0].draft.en.title = 'New draft'
  marketing.state.invoices.push(invoice)
  assert.equal((await request('m3', marketing)).status, 403)
  marketing.state.invoices = []
  assert.equal((await request('m3', marketing)).status, 200)
  const revenue = await read('m6')
  assert.deepEqual(revenue.state.entries, [offer])
  revenue.state.entries[0].draft.price = 200
  revenue.state.invoices[0].status = 'Paid'
  assert.equal((await request('m6', revenue)).status, 200)
  const sales = await read('m4')
  assert.equal(sales.state.entries[0].draft.price, 123)
  sales.state.entries[0].draft.price = 1
  assert.equal((await request('m4', sales)).status, 403)
  const { state } = await read('m1')
  assert.equal(state.entries[0].draft.en.title, 'New draft')
  assert.equal(state.entries[1].draft.price, 200)
  assert.equal(state.invoices[0].status, 'Paid')
})

test('delivery officers plan work but only technology controls integration simulations', async () => {
  const { read, request } = demo()
  const ops = await read('m5')
  assert.deepEqual(ops.state.leads, [])
  assert.deepEqual(ops.state.invoices, [])
  ops.state.integrations.github = true
  assert.equal((await request('m5', ops)).status, 403)
  ops.state.integrations = {}
  ops.state.tasks[1].assignee = 'm7'
  assert.equal((await request('m5', ops)).status, 200)
  const technology = await read('m2')
  technology.state.integrations.github = true
  assert.equal((await request('m2', technology)).status, 200)
  const volunteer = await read('m7')
  assert.equal(volunteer.state.tasks.length, 2)
  volunteer.state.tasks[1].status = 'Done'
  assert.equal((await request('m7', volunteer)).status, 200)
  assert.equal((await read('m2')).state.events[0].author, 'GitHub')
  assert.deepEqual((await read('m7')).state.events, [])
})

test('sales opens a project on acceptance but cannot reassign delivery tasks', async () => {
  const { read, request } = demo()
  const sales = await read('m4')
  assert.equal(sales.state.projects[0].description, '')
  sales.state.leads[0].stage = 'Won'
  sales.state.quotes[0].status = 'Accepted'
  sales.state.projects.unshift({ ...project, id: 'p2', leadId: 'lead', owner: 'm4' })
  for (const id of ['x1', 'x2', 'x3'])
    sales.state.tasks.push({ ...task, id, projectId: 'p2', assignee: 'm4' })
  assert.equal((await request('m4', sales)).status, 200)
  const loaded = await read('m4')
  loaded.state.tasks[0].assignee = 'm4'
  assert.equal((await request('m4', loaded)).status, 403)
  assert.equal((await read('m2')).state.projects[0].description, project.description)
})

test('a role change takes effect on the next read and invalidates stale edits', async () => {
  const { read, request } = demo()
  const prior = await read('m6')
  const settings = await read('m1')
  settings.state.members.find((m) => m.id === 'm6').role = 'Volunteer'
  assert.equal((await request('m1', settings)).status, 200)
  assert.equal((await request('m6', prior)).status, 409)
  assert.deepEqual((await read('m6')).state.invoices, [])
  prior.rev = 2
  assert.equal((await request('m6', prior)).status, 403)
})

test('upgrading four legacy seats preserves names, custom members and task edits', async () => {
  const roles = ['Project lead', 'Engineer', 'Designer', 'Client relations']
  const members = demoTeam.slice(0, 4).map((m, i) => ({ ...m, role: roles[i] }))
  members[0].name = 'Existing demo lead'
  members.push({ id: 'other', name: 'Contributor', role: 'Helper' })
  const { read } = demo({ ...seed, members })
  const { state } = await read('m1')
  assert.equal(state.members.length, demoTeam.length + 1)
  assert.equal(state.members[0].name, 'Existing demo lead')
  assert.equal(state.members[0].role, 'Executive Director')
  assert.equal(state.members.find((m) => m.id === 'other').role, 'Volunteer')
  assert.deepEqual(state.tasks, seed.tasks)
})

test('demo sign-in lists only seat labels and picks up role changes', async () => {
  const { request, read } = demo()
  const directory = async () => (await request(null, undefined, 'demo-team')).json()
  assert.deepEqual(await directory(), { members: demoTeam })
  const edit = await read('m1')
  edit.state.members[6].role = 'Marketing Officer'
  assert.equal((await request('m1', edit)).status, 200)
  assert.equal((await directory()).members[6].role, 'Marketing Officer')
})

const deliverable = {
  id: 'file-one',
  title: 'Letterhead',
  url: '/letterhead',
  description: 'Design proof',
  created: when,
  shared: true,
  status: 'Pending',
  comments: [],
}
const portalSeed = {
  ...seed,
  projects: [
    {
      ...project,
      clientAccess: true,
      leadId: lead.id,
      versions: [{ ...deliverable, id: 'file-two', shared: false, title: 'Private draft' }, deliverable],
    },
    { ...project, id: 'closed', name: 'Internal project' },
  ],
  messages: [
    {
      id: 'old',
      at: when,
      body: 'Can you share the document?',
      leadId: lead.id,
      from: 'team',
      read: true,
    },
  ],
  invoices: [invoice, { ...invoice, id: 'draft', status: 'Draft' }],
  tickets: [
    {
      id: 'one',
      projectId: 'p',
      owner: 'm2',
      title: 'Letterhead',
      body: 'Help',
      at: when,
      status: 'Resolved',
    },
  ],
}

test('client projection excludes office and closed project records, for the selected project', async () => {
  const { request } = demo(portalSeed)
  const { state } = await (await request('m1', undefined, 'portal')).json()
  assert.deepEqual(Object.keys(state).sort(), [
    'invoices',
    'leads',
    'members',
    'messages',
    'projects',
    'tasks',
    'tickets',
  ])
  assert.deepEqual(state.leads, [{ id: lead.id }])
  assert.deepEqual(state.members, [{ id: 'm2', name: demoTeam[1].name }])
  assert.deepEqual(state.invoices, [invoice])
  assert.equal(state.projects.length, 1)
  assert.equal(state.projects[0].description, undefined)
  assert.deepEqual(state.projects[0].versions, [deliverable])
  assert.deepEqual(state.tasks[0], { projectId: 'p', status: 'To do' })
})

test('client writes append one message, approved file comment or support request at a time', async () => {
  const { request, read } = demo(portalSeed)
  const get = async () => (await request(null, undefined, 'portal')).json()
  const save = async (snapshot) => request(null, snapshot, 'portal')
  const initial = await get()
  const first = structuredClone(initial)
  first.state.messages.push({
    id: 'new',
    at: when,
    body: 'Thanks',
    from: 'client',
    read: false,
    leadId: lead.id,
  })
  const response = await save(first)
  assert.equal(response.status, 200)
  const second = await response.json()
  assert.deepEqual(second.state, first.state)
  assert.equal((await save(initial)).status, 409)
  const file = second.state.projects[0].versions[0]
  file.status = 'Approved'
  file.comments.push({ id: 'confirmation', author: project.client, at: when, body: 'Approved' })
  assert.equal((await save(second)).status, 200)
  const third = await get()
  const ticket = third.state.tickets[0]
  ticket.replies.push({ id: 'follow-up', author: project.client, at: when, body: 'One more question' })
  ticket.status = 'Open'
  assert.equal((await save(third)).status, 200)
  const fourth = await get()
  fourth.state.tickets.unshift({
    id: 'more',
    owner: 'm2',
    projectId: 'p',
    title: 'Layout',
    body: 'Help',
    status: 'Open',
    at: when,
    replies: [],
  })
  assert.equal((await save(fourth)).status, 200)
  const { state } = await read('m1')
  assert.equal(state.messages[1].body, 'Thanks')
  assert.equal(state.projects[0].versions[1].status, 'Approved')
  assert.deepEqual(state.projects[0].versions[0], portalSeed.projects[0].versions[0])
  assert.equal(state.tickets[0].title, 'Layout')
  assert.equal(state.tickets[1].status, 'Open')
  assert.equal(state.tickets[1].replies[0].body, 'One more question')
  assert.deepEqual(state.leads, seed.leads)
  assert.deepEqual(state.entries, seed.entries)
})

test('client projection rejects staff changes, forged posts and private records atomically', async () => {
  const { request, read } = demo(portalSeed)
  const original = await read('m1')
  for (const change of [
    (s) => {
      s.projects[0].stage = 'Complete'
    },
    (s) => {
      s.projects[0].versions[0].status = 'Approved'
    },
    (s) => {
      s.tickets[0].status = 'Open'
    },
    (s) => {
      s.messages[0].body = 'Edited'
    },
    (s) => {
      s.messages[1].from = 'team'
    },
    (s) => {
      s.messages[1].leadId = 'hidden'
    },
    (s) => {
      s.members.push(demoTeam[0])
    },
    (s) => {
      s.invoices[0].amount = 0
    },
    (s) => {
      s.messages[1].extra = 'Ignore me'
    },
    (s) => {
      s.projects[0].versions[0].comments.push({
        id: 'extra',
        at: when,
        body: 'extra',
        author: project.client,
      })
    },
  ]) {
    const snapshot = await (await request(null, undefined, 'portal')).json()
    snapshot.state.messages.push({
      id: 'new',
      at: when,
      body: 'Hello',
      from: 'client',
      read: false,
      leadId: lead.id,
    })
    change(snapshot.state)
    assert.equal((await request('m1', snapshot, 'portal')).status, 403)
  }
  assert.deepEqual(await read('m1'), original)
})

test('a draft save preserves the previous public publication date', async () => {
  const { request, read } = demo()
  const draft = await read('m3')
  const entry = draft.state.entries[0]
  entry.updated = '2026-12-16T12:05:00Z'
  entry.publishedAt = 'invalid'
  assert.equal((await request('m3', draft)).status, 400)
  entry.publishedAt = when
  assert.equal((await request('m3', draft)).status, 200)
  const published = await (await request(null, undefined, 'public')).json()
  assert.equal(published.entries.find((item) => item.id === entry.id).updated, when)
})

test('commercial documents receive only published public fields and cannot change them', async () => {
  const contact = {
    organisation: 'Demo Institution',
    address: 'Lomé',
    email: 'team@example.org',
    phone: '',
    linkedin: '[LinkedIn]',
  }
  const menu = {
    contact,
    header: [],
    footer: [],
    tagline: { en: 'A', fr: 'B' },
    cta: { id: 'start', en: 'Start', fr: 'Contact', href: '/en/contact/', icon: 'mail', hidden: false },
  }
  const { request, read } = demo({
    ...seed,
    menus: { draft: { ...menu, contact: { ...contact, email: 'draft@example.org' } }, published: menu },
  })
  for (const id of ['m4', 'm6']) {
    const scoped = await read(id)
    assert.equal(scoped.state.menus, undefined)
    assert.deepEqual(scoped.state.documentContact, {
      organisation: contact.organisation,
      address: contact.address,
      email: contact.email,
      phone: '',
    })
    scoped.state.documentContact.phone = '+228 12345678'
    assert.equal((await request(id, scoped)).status, 403)
  }
  const marketing = await read('m3')
  assert.equal(marketing.state.menus.draft.contact.email, 'draft@example.org')
  marketing.state.menus.published.contact.email = ''
  assert.equal((await request('m3', marketing)).status, 200)
  assert.equal((await read('m6')).state.documentContact.email, '')
  assert.equal((await read('m1')).state.menus.draft.contact.email, 'draft@example.org')
})

test('the default header and footer can be saved as drafts and published together', () => {
  assert.equal(validMenus(defaultMenus, false), true)
  assert.equal(validMenus(defaultMenus), true)
  const duplicate = structuredClone(defaultMenus)
  duplicate.footer[0].id = duplicate.header[0].id
  assert.equal(validMenus(duplicate), false)
})
