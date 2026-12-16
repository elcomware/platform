import test from 'node:test'
import assert from 'node:assert/strict'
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
  const request = (as, body, path = 'state') =>
    api(
      new Request('https://elcomware.invalid/api/' + path, {
        headers: { 'Content-Type': 'application/json', ...(as ? { 'X-Demo-Member': as } : {}) },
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
  assert.equal((await request('m8')).status, 403)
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
  assert.equal(state.members.length, 8)
  assert.equal(state.members[0].name, 'Existing demo lead')
  assert.equal(state.members[0].role, 'Executive Director')
  assert.equal(state.members.find((m) => m.id === 'other').role, 'Volunteer')
  assert.deepEqual(state.tasks, seed.tasks)
})
