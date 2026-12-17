import test from 'node:test'
import assert from 'node:assert/strict'
import {
  firstPlan,
  areas,
  upgradeStrategy,
  stakeResult,
  initialPlan,
  portfolio,
  strategyView,
  strategyWrite,
  validStrategy,
} from './strategy.mjs'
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
test('existing profit goals keep their IDs, targets and history under Purpose', () => {
  const state = fixture()
  const s = state.strategy
  s.goals[3].area = 'Profit'
  s.goals[3].title = 'Sustain investment in support'
  s.goals[3].measure = 'Contribution margin on work delivered'
  delete s.stakeholders
  const before = structuredClone(s)
  upgradeStrategy(state)
  assert.deepEqual(areas, ['People', 'Process', 'Purpose'])
  assert.equal(s.goals.length, 4)
  assert.deepEqual(s.goals[3], { ...before.goals[3], area: 'Purpose' })
  assert.deepEqual(s.updates, before.updates)
  assert.equal(s.stakeholders.groups.length, 7)
  s.stakeholders.groups[0].name = 'Local partners'
  upgradeStrategy(state)
  assert.equal(s.stakeholders.groups[0].name, 'Local partners')
  assert.ok(validStrategy(state))
  const custom = fixture()
  delete custom.strategy.stakeholders
  custom.strategy.goals[0].title = 'Customer-defined commitment'
  upgradeStrategy(custom)
  assert.deepEqual(custom.strategy.stakeholders.groups, [])
  assert.ok(validStrategy(custom))
})
test('signed gaps, annual calculations and sources reflect the actual evidence', () => {
  const s = firstPlan()
  const [adoption, employee, leadership, shareholders, regulators, inspectors, ecology] =
    s.stakeholders.stakes
  const measure = (stake) => stakeResult(s, stake, 2026)
  assert.equal(measure(adoption).actual, 7)
  assert.equal(measure(employee).gap, -4)
  assert.equal(measure(leadership).actual, 18)
  assert.equal(measure(leadership).gap, -2)
  assert.equal(measure(shareholders).gap, -20)
  assert.equal(measure(regulators).actual, 290 / 3)
  assert.equal(measure(inspectors).target, 0)
  assert.equal(measure(inspectors).status, 'Met')
  assert.equal(measure(ecology).gap, 5)
  assert.equal(stakeResult(s, ecology, 2027).gap, null)
  assert.equal(stakeResult(s, ecology, 2027).status, 'Unreported')
  s.updates.push({
    id: 'auto',
    date: '2026-12-01',
    goalId: adoption.goalId,
    value: 3,
    by: 'm5',
    note: 'Confirmation',
  })
  assert.equal(measure(adoption).gap, 2)
  assert.equal(measure(adoption).records.at(-1).note, 'Confirmation')
})
test('stake evidence is restricted to strategy and assigned reporting leads', () => {
  const state = fixture()
  const assigned = strategyView(state, employee).strategy.stakeholders
  assert.ok(!JSON.stringify(assigned).includes('Dividend'))
  assert.deepEqual(initialPlan(employee).stakeholders, assigned)
  assert.equal(strategyView(state, peer).strategy.stakeholders.groups.length, 0)
  const report = (data) =>
    data.strategy.stakeholders.readings.push({
      id: 'test',
      stakeId: 'interest-4',
      date: '2026-10-01',
      value: 100,
      by: 'm2',
      note: 'Documented monthly return',
    })
  assert.equal(write(state, peer, report), null)
  const after = write(state, employee, report)
  assert.equal(after.strategy.stakeholders.readings.at(-1).by, 'm2')
  assert.equal(
    after.strategy.stakeholders.readings.length,
    state.strategy.stakeholders.readings.length + 1,
  )
  assert.equal(
    write(after, employee, (d) => (d.strategy.stakeholders.readings.at(-1).value = 1)),
    null,
  )
  assert.equal(
    write(after, employee, (d) => (d.strategy.stakeholders.groups[0].name = 'Rewritten')),
    null,
  )
  assert.equal(
    write(after, employee, (d) => {
      report(d)
      d.strategy.stakeholders.readings.at(-1).id = 'test2'
      d.strategy.stakeholders.readings.at(-1).by = 'm6'
    }),
    null,
  )
  assert.equal(
    write(after, strategy, (d) => (d.strategy.stakeholders.stakes[0].goalId = 'wrong')),
    null,
  )
  assert.equal(
    write(after, strategy, (d) => (d.strategy.stakeholders.readings.at(-1).date = '2031-12-01')),
    null,
  )
  assert.equal(
    write(after, strategy, (d) => (d.strategy.stakeholders.readings.at(-1).note = ' ')),
    null,
  )
  assert.equal(
    write(after, strategy, (d) => d.strategy.stakeholders.stakes[0].targets.pop()),
    null,
  )
})
