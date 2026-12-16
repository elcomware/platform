import assert from 'node:assert/strict'
import test from 'node:test'
import { authorisedState, demoTeam, projectEntryStages, visibleState } from './roles.mjs'

const offer = (id, service, title) => ({ id, kind: 'offer', published: { service, en: { title } } })
const entries = [
  offer('site', 'technology', 'School website'),
  offer('install', 'environment', 'Install equipment'),
  { ...offer('draft', 'identity', 'School website'), published: null },
]
const lead = {
  id: 'lead',
  stage: 'Proposal',
  service: 'unsure',
  requestedOffers: [
    { id: 'site', label: 'Old website title', price: 500 },
    { id: 'install', label: 'Install equipment', price: 250 },
  ],
}
const quote = {
  id: 'quote',
  leadId: lead.id,
  status: 'Shared',
  items: lead.requestedOffers.map(({ label, price }) => ({ label, price, qty: 1 })),
}

test('custom proposal lines use the requested service without assuming earlier work', () => {
  const custom = { items: [{ label: 'Custom scope' }] }
  for (const [service, stage] of [
    ['identity', 'Discover'],
    ['technology', 'Develop'],
    ['environment', 'Deploy'],
  ]) {
    assert.deepEqual(projectEntryStages({ service }, custom, entries), [stage])
  }
  assert.deepEqual(projectEntryStages({ service: 'unsure' }, custom, entries), [
    'Discover',
    'Develop',
    'Deploy',
  ])
})

test('the accepted items decide what can start, including renamed offers and revisions', () => {
  assert.deepEqual(projectEntryStages(lead, quote, entries), ['Develop', 'Deploy'])
  assert.deepEqual(projectEntryStages(lead, { items: [quote.items[1]] }, entries), ['Deploy'])
  assert.deepEqual(
    projectEntryStages({ service: 'identity' }, { items: [{ label: 'School website' }] }, entries),
    ['Develop'],
  )
})

const previousProject = { id: 'existing', stage: 'Deploy', description: 'Private notes', versions: [] }
const before = {
  entries,
  members: demoTeam,
  projects: [previousProject],
  tasks: [],
  leads: [lead],
  quotes: [quote],
  events: [],
  messages: [],
  tickets: [],
  invoices: [],
}
function accept(member, stage, edit = () => {}) {
  const submitted = structuredClone(visibleState(before, member))
  submitted.leads[0].stage = 'Won'
  submitted.quotes[0].status = 'Accepted'
  submitted.projects.unshift({
    id: 'new',
    leadId: lead.id,
    owner: member.id,
    stage,
    clientAccess: false,
    versions: [],
    description: 'Agreed scope',
    sprintGoal: 'Prepare for delivery',
  })
  submitted.tasks = [1, 2, 3].map((i) => ({
    id: 'task-' + i,
    projectId: 'new',
    assignee: member.id,
    status: 'Backlog',
  }))
  edit(submitted)
  return authorisedState(before, submitted, member, 'Proposal accepted')
}

for (const member of demoTeam.filter((m) => ['m4', 'm6'].includes(m.id))) {
  test(member.role + ' can hand off only agreed work while preserving older projects', () => {
    for (const stage of ['Develop', 'Deploy']) {
      const next = accept(member, stage)
      assert.equal(next.projects[0].stage, stage)
      assert.deepEqual(next.projects[1], previousProject)
    }
    assert.equal(accept(member, 'Discover'), null)
    assert.equal(accept(member, 'Complete'), null)
    assert.equal(
      accept(member, 'Develop', (s) => {
        s.quotes[0].items.pop()
      }),
      null,
    )
    assert.equal(
      accept(member, 'Develop', (s) => {
        s.leads[0].service = 'technology'
      }),
      null,
    )
    assert.equal(
      accept(member, 'Deploy', (s) => {
        s.projects[1].stage = 'Complete'
      }),
      null,
    )
  })
}
