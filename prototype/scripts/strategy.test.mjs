import test from 'node:test'
import assert from 'node:assert/strict'
import { firstPlan, portfolio, strategyView, strategyWrite, validStrategy } from './strategy.mjs'
const employee = { id: 'm2', role: 'Technology Officer' }
const peer = { id: 'm3', role: 'Marketing Officer' }
const manager = { id: 'm5', role: 'Operations Officer' }
const strategy = { id: 'm10', role: 'Strategy Officer' }
const hr = { id: 'm8', role: 'People Officer' }
const at = '2026-06-26T16:00:00Z'
const fixture = () => ({
  entries: [],
  leads: [],
  quotes: [],
  strategy: firstPlan(),
  reviews: {
    cycles: [
      {
        id: 'cycle',
        name: 'Annual',
        employee: employee.id,
        employeeName: 'A',
        manager: manager.id,
        peer: peer.id,
        year: 2026,
        deadline: '2026-12-31',
        ratings: [],
        goals: [
          {
            id: 'objective',
            goalId: 'goal-1',
            title: 'Lead time',
            result: 'Review queue weekly',
            weight: 100,
          },
        ],
        labels: ['A', 'B', 'C', 'D', 'E'],
        weights: [20, 20, 60],
        phase: 'Self',
        decisions: [],
        acknowledged: '',
        evidence: [
          {
            id: 'proof',
            objective: 'objective',
            by: employee.id,
            at,
            shared: false,
            note: 'Private',
            ref: 'Work sample',
          },
        ],
      },
    ],
  },
})
function write(state, actor, change) {
  const next = structuredClone(state)
  const data = structuredClone(strategyView(state, actor))
  change(data)
  if (!validStrategy(data) || !strategyWrite(state, data, actor, next)) return null
  assert.deepEqual(strategyView(next, actor), data)
  return next
}
const score = (role, actor, next) => (data) => {
  const r = data.reviews.cycles[0]
  r.ratings.push({
    id: role,
    by: actor.id,
    at,
    answers: [{ id: 'objective', score: 4, note: 'Consistent progress' }],
  })
  r.phase = next
}

test('the strategy desk aggregates approved lines and keeps client details out of its response', () => {
  const state = fixture()
  state.entries = [
    {
      kind: 'offer',
      id: 'a',
      published: { service: 'identity', en: { title: 'New name' }, fr: { title: 'Nom' } },
    },
  ]
  state.leads = [
    { id: 'l', organisation: 'Private school', requestedOffers: [{ id: 'a', label: 'Original' }] },
  ]
  state.quotes = [
    { leadId: 'l', status: 'Accepted', created: at, items: [{ label: 'Original', qty: 3, price: 100 }] },
  ]
  assert.deepEqual(portfolio(state).lines, [
    { year: 2026, offer: 'a', service: 'identity', value: 300, quantity: 3, status: 'Accepted' },
  ])
  assert.equal(JSON.stringify(strategyView(state, strategy)).includes('Private school'), false)
  assert.equal(strategyView(state, employee).strategyMetrics, undefined)
})
test('a reporting owner appends measurements without seeing or replacing offer costs', () => {
  const state = fixture()
  state.strategy.checks.push({
    id: 'check',
    date: '2026-05-05',
    offer: 'a',
    quality: 90,
    by: 'm1',
    cost: 5000,
    revenue: 10500,
    note: 'Test',
  })
  assert.deepEqual(strategyView(state, employee).strategy.checks, [])
  assert.equal(strategyView(state, strategy).strategy.checks.length, 1)
  const report = (data) =>
    data.strategy.updates.push({
      id: 'a',
      goalId: 'goal-1',
      date: '2026-07-30',
      value: 12,
      by: 'm2',
      note: 'Weekly log',
    })
  assert.equal(write(state, peer, report), null)
  const saved = write(state, employee, report)
  assert.equal(saved.strategy.updates.at(-1).value, 12)
  assert.equal(saved.strategy.checks[0].cost, 5000)
  assert.equal(
    write(state, employee, (data) => {
      data.strategy.goals[1].title = 'Replacement'
    }),
    null,
  )
  assert.equal(
    write(state, strategy, (data) => {
      data.strategy.goals[0].annual[0].target = 0
    }),
    null,
  )
})
test('only assigned participants can rate, each in turn, without seeing confidential evidence', () => {
  const state = fixture()
  assert.equal(strategyView(state, peer).reviews.cycles[0].evidence.length, 0)
  assert.deepEqual(strategyView(state, strategy).reviews.cycles, [])
  assert.equal(write(state, peer, score('Peer', peer, 'Manager')), null)
  const first = write(state, employee, score('Self', employee, 'Peer'))
  assert.equal(strategyView(first, peer).reviews.cycles[0].ratings.length, 0)
  assert.equal(
    write(first, employee, (data) => {
      data.reviews.cycles[0].ratings[0].answers[0].score = 5
    }),
    null,
  )
  const second = write(first, peer, (data) => {
    data.reviews.cycles[0].evidence.push({
      id: 'proof2',
      objective: 'objective',
      by: 'm3',
      at,
      shared: true,
      note: 'Public sample',
      ref: 'A',
    })
  })
  const third = write(second, peer, score('Peer', peer, 'Manager'))
  assert.equal(strategyView(third, manager).reviews.cycles[0].ratings.length, 2)
  const final = write(third, manager, score('Manager', manager, 'Moderation'))
  assert.equal(final.reviews.cycles[0].ratings.length, 3)
  assert.equal(final.reviews.cycles[0].evidence.length, 2)
  assert.equal(
    write(final, employee, (data) => {
      data.reviews.cycles[0].phase = 'Released'
    }),
    null,
  )
  const released = write(final, hr, (data) => {
    const r = data.reviews.cycles[0]
    r.phase = 'Released'
    r.decisions.push({
      id: 'd',
      by: hr.id,
      at,
      reason: 'Verified quality',
      reference: 'Annual checks',
      level: 4,
      bonus: 35000,
      leave: 18,
      next: 'Lead a group',
      message: 'Good progress',
    })
  })
  assert.equal(strategyView(released, employee).reviews.cycles[0].decisions[0].bonus, 35000)
  assert.equal(strategyView(released, peer).reviews.cycles[0].decisions.length, 0)
  const ack = write(released, employee, (data) => {
    const r = data.reviews.cycles[0]
    r.phase = 'Acknowledged'
    r.acknowledged = at
  })
  assert.equal(ack.reviews.cycles[0].phase, 'Acknowledged')
})
test('inconsistent reviewer weights, duplicate annual decisions and malformed evidence are rejected', () => {
  const state = fixture()
  assert.equal(validStrategy(state), true)
  const r = state.reviews.cycles[0]
  r.weights = [20, 10, 60]
  assert.equal(validStrategy(state), false)
  r.weights = [20, 20, 60]
  r.evidence[0].file = { name: 'note.txt', data: 'dGVzdA==' }
  assert.equal(validStrategy(state), true)
  r.evidence[0].file.name = 'not-allowed.html'
  assert.equal(validStrategy(state), false)
  delete r.evidence[0].file
  state.reviews.cycles.push({ ...r, id: 'another' })
  assert.equal(validStrategy(state), false)
})
