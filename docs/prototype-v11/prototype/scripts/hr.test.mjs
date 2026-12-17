import assert from 'node:assert/strict'
import test from 'node:test'
import { calculatePay, visibleHR, validHR, applyHR } from './hr.mjs'
import { seedPeople, publicJobs, submitApplication } from './careers.mjs'
const hr = { id: 'm8', role: 'People Officer' },
  finance = { id: 'm9', role: 'Finance Officer' },
  employee = { id: 'm3', role: 'Marketing Officer' }
const contract = {
  id: 'c1',
  employee: 'm3',
  status: 'Signed',
  starts: '2026-09-15',
  expires: '',
  email: 'member@example.org',
  category: 'Design',
  terms: 'Sample',
  base: 400000,
  allowance: 25000,
  insurance: 5,
  companyInsurance: 7,
  tax: 10,
  benefit: 12000,
  deduction: 5000,
  leave: 23,
}
function fixture() {
  const x = seedPeople({})
  x.people.contracts.push({ ...contract })
  return x
}
const voucher = {
  id: 'v1',
  employee: 'm3',
  period: '2026-12',
  contract,
  name: 'Reviewer',
  role: 'Marketing',
  bonus: 10000,
  review: 'ac1',
  net: 366500,
  cost: 475000,
  status: 'Submitted',
  createdBy: 'm8',
  notes: 'Confidential review',
  approvedBy: '',
  reference: '',
  comment: '',
  paidOn: '',
  trail: [{ by: 'm8', at: '2026-12-16', status: 'Submitted', note: 'Internal' }],
}
function provision(original, actor, edit) {
  const next = { ...original }
  const submitted = structuredClone(visibleHR(original, actor))
  edit(submitted)
  if (!validHR(submitted) || !applyHR(next, original, submitted, actor)) return null
  assert.deepEqual(visibleHR(next, actor), submitted)
  return next
}
test('careers lists active jobs only and accepts one application per job and address', () => {
  const data = fixture()
  assert.deepEqual(seedPeople(structuredClone(data)), data)
  const post = data.people.jobs[0]
  data.people.jobs.push(
    { ...post, id: 'draft', status: 'Draft' },
    { ...post, id: 'closed', status: 'Closed' },
    { ...post, id: 'expired', closing: '2001-01-01' },
  )
  post.internal = 'Never public'
  const [job, ...others] = publicJobs(data)
  assert.deepEqual(others, [])
  assert.equal(job.internal, undefined)
  const row = {
    name: 'Test candidate',
    email: 'a@example.org',
    note: 'Work reviewed by peers.',
    job: post.id,
    demo: true,
  }
  for (const patch of [
    { name: '' },
    { email: 'invalid' },
    { note: ' ' },
    { demo: false },
    { job: 'draft' },
    { job: 'expired' },
    { job: 'closed' },
  ])
    assert.equal(submitApplication(data, { ...row, ...patch }), false)
  assert.equal(submitApplication(data, row), true)
  assert.equal(submitApplication(data, { ...row, email: 'A@example.org' }), false)
  assert.ok(validHR(data))
  const candidate = visibleHR(data, hr).people.candidates[0]
  assert.equal(candidate.note, row.note)
  for (const member of [employee, finance]) {
    const visible = visibleHR(data, member)
    assert.equal(visible.people.candidates.length, 0)
    assert.ok(validHR(visible))
  }
  assert.equal(visibleHR(data, finance).people.contracts.length, 0)
})
test('payroll uses configured input amounts and distinguishes employer spending from net cash', () => {
  assert.deepEqual(calculatePay(contract, 10000), {
    gross: 435000,
    insurance: 20000,
    contribution: 28000,
    withheld: 43500,
    net: 366500,
    cost: 475000,
  })
  for (const patch of [
    { net: 1 },
    { cost: -3 },
    { period: '2026-08' },
    { period: '2026-40' },
    { contract: { ...contract, tax: 101 } },
    { status: 'Paid' },
  ])
    assert.equal(validHR({ payroll: { vouchers: [{ ...voucher, ...patch }] } }), false)
  assert.equal(validHR({ payroll: { vouchers: [voucher, { ...voucher, id: 'double' }] } }), false)
  assert.equal(
    validHR({
      payroll: { vouchers: [voucher, { ...voucher, id: 'duplicateAward', period: '2027-01' }] },
    }),
    false,
  )
})
test('People prepares a voucher and Finance controls approval and payment', () => {
  const submitted = provision(fixture(), hr, (s) => {
    s.payroll = { vouchers: [structuredClone(voucher)] }
  })
  assert.ok(submitted)
  assert.equal(visibleHR(submitted, employee).payroll.vouchers.length, 0)
  const decide = (s, status, actor) => {
    const v = s.payroll.vouchers[0]
    v.status = status
    v.approvedBy = actor.id
    v.trail.push({ status, by: actor.id, note: 'Checked', at: '2026-12-17' })
  }
  assert.equal(
    provision(submitted, hr, (s) => decide(s, 'Approved', hr)),
    null,
  )
  assert.equal(
    provision(submitted, finance, (s) => {
      decide(s, 'Approved', finance)
      s.payroll.vouchers[0].name = 'Another employee'
    }),
    null,
  )
  const approved = provision(submitted, finance, (s) => decide(s, 'Approved', finance))
  const slip = visibleHR(approved, employee).payroll.vouchers[0]
  assert.equal(slip.net, 366500)
  assert.equal(slip.notes, '')
  assert.equal(slip.trail.length, 0)
  assert.equal(visibleHR(approved, { ...employee, id: 'm2' }).payroll.vouchers.length, 0)
  assert.equal(
    provision(approved, hr, (s) => s.payroll.vouchers.splice(0)),
    null,
  )
  const paid = provision(approved, finance, (s) => {
    decide(s, 'Paid', finance)
    Object.assign(s.payroll.vouchers[0], { paidOn: '2026-12-17', reference: 'Demo TX' })
  })
  assert.equal(visibleHR(paid, hr).payroll.vouchers[0].status, 'Paid')
  assert.ok(validHR(visibleHR(paid, employee)))
})
test('an employee may request leave but cannot grant it or read another request', () => {
  const leave = {
    id: 'l1',
    employee: 'm3',
    days: 4,
    from: '2026-12-18',
    to: '2026-12-23',
    reason: 'Handover agreed',
    status: 'Requested',
    note: '',
    reviewer: '',
  }
  const requested = provision(fixture(), employee, (s) => s.people.leave.unshift(leave))
  assert.equal(
    provision(requested, employee, (s) => {
      s.people.leave[0].status = 'Approved'
    }),
    null,
  )
  assert.equal(
    provision(requested, employee, (s) => s.people.leave.unshift({ ...leave, id: 'overlap' })),
    null,
  )
  assert.equal(visibleHR(requested, finance).people.leave.length, 0)
  assert.equal(
    provision(requested, hr, (s) => {
      s.people.leave[0].status = 'Approved'
    }).people.leave[0].status,
    'Approved',
  )
})

test('no one can approve a voucher they prepared or one payable to them, including the director', () => {
  const executive = { role: 'Executive Director', id: 'm1' }
  const from = provision(fixture(), executive, (s) => {
    const v = structuredClone(voucher)
    v.createdBy = executive.id
    v.trail[0].by = executive.id
    s.payroll = { vouchers: [v] }
  })
  assert.ok(from)
  for (const who of [executive, { ...finance, id: voucher.employee }, finance]) {
    const decided = provision(from, who, (s) => {
      const v = s.payroll.vouchers[0]
      v.status = 'Approved'
      v.approvedBy = who.id
      v.trail.push({ at: '2026-12-17', by: who.id, status: v.status, note: 'Review' })
    })
    assert.equal(!!decided, who === finance)
  }
})

import { onboardingPlan, seedOnboarding } from './hr.mjs'
import { demoTeam } from './roles.mjs'

function joinFixture() {
  const x = fixture()
  x.members = structuredClone(demoTeam)
  x.people.staff = [
    {
      id: 'm3',
      name: 'New starter',
      role: 'Analyst',
      unit: 'Marketing',
      team: 'Research',
      branch: 'Elcomware',
      location: 'Lomé',
      manager: 'm4',
    },
  ]
  x.people.onboarding = [onboardingPlan(x.members, 'm3', 'm5', '2026-12-31', 'm4')]
  return x
}
test('onboarding assigns the owner, manager, technology and the starter across the first month', () => {
  const x = joinFixture()
  const [plan] = x.people.onboarding
  assert.deepEqual(
    plan.tasks.map((t) => t.assignee),
    ['m5', 'm2', 'm3', 'm4', 'm5', 'm4'],
  )
  assert.equal(plan.tasks.at(-1).due, '2027-01-30')
  assert.equal(visibleHR(x, finance).people.onboarding.length, 0)
  assert.equal(visibleHR(x, { id: 'm2' }).people.onboarding[0].tasks.length, 1)
  for (const id of ['m3', 'm4', 'm5']) {
    assert.equal(visibleHR(x, { id }).people.onboarding[0].tasks.length, 6)
  }
  assert.ok(validHR(x))
  for (const change of [
    (plan) => (plan.owner = 'm3'),
    (plan) => (plan.owner = 'missing'),
    (plan) => (plan.tasks[0].assignee = 'missing'),
    (plan) => (plan.tasks[0].status = 'Done'),
    (plan) => (plan.tasks[0].status = 'Blocked'),
    (plan) => (plan.tasks[0].due = '2027-02-29'),
    (plan) => plan.tasks.push({ ...plan.tasks[0] }),
  ]) {
    const broken = structuredClone(x)
    change(broken.people.onboarding[0])
    assert.equal(validHR(broken), false)
  }
})
test('assigned work can be updated without exposing or erasing the rest of the plan', () => {
  const x = joinFixture()
  const tech = x.members.find((m) => m.id === 'm2')
  const ready = provision(x, tech, (s) => {
    const [task] = s.people.onboarding[0].tasks
    Object.assign(task, {
      status: 'Done',
      completedBy: tech.id,
      completedOn: new Date().toISOString().slice(0, 10),
      note: 'Laptop tested.',
    })
  })
  assert.equal(ready.people.onboarding[0].tasks.length, 6)
  assert.equal(ready.people.onboarding[0].tasks[1].note, 'Laptop tested.')
  assert.equal(x.people.onboarding[0].tasks[1].note, '')
  for (const patch of [
    (p) => (p.owner = 'm2'),
    (p) => (p.tasks[0].assignee = 'm5'),
    (p) => (p.tasks[0].title = 'New name'),
    (p) => (p.tasks[0].completedBy = 'm5'),
    (p) => (p.tasks[0].due = '2026-01-01'),
    (p) => p.tasks.push({ ...p.tasks[0], id: 'another' }),
  ])
    assert.equal(
      provision(ready, tech, (s) => patch(s.people.onboarding[0])),
      null,
    )
  const own = provision(ready, employee, (s) => {
    const t = s.people.onboarding[0].tasks[2]
    t.status = 'Blocked'
    t.note = 'I need access to the team channel.'
  })
  assert.equal(own.people.onboarding[0].tasks[2].status, 'Blocked')
  assert.equal(
    provision(ready, employee, (s) => (s.people.onboarding[0].tasks[0].note = 'Forbidden')),
    null,
  )
  const owner = x.members.find((m) => m.id === 'm5')
  const coordinated = provision(ready, owner, (s) => {
    s.people.onboarding[0].tasks.push({ ...s.people.onboarding[0].tasks[0], id: 'new', assignee: 'm9' })
  })
  assert.equal(coordinated.people.onboarding[0].tasks.length, 7)
  assert.equal(visibleHR(coordinated, finance).people.onboarding[0].tasks.length, 1)
  assert.equal(
    provision(ready, owner, (s) => s.people.onboarding[0].tasks.pop()),
    null,
  )
  assert.equal(
    provision(ready, owner, (s) => (s.people.onboarding[0].owner = 'm4')),
    null,
  )
})
test('sample onboarding is idempotent and leaves custom plans alone', () => {
  const x = joinFixture()
  delete x.people.onboarding
  seedOnboarding(x)
  const [plan] = x.people.onboarding
  assert.equal(plan.employee, 'm7')
  assert.equal(plan.owner, 'm8')
  assert.equal(plan.tasks.filter((t) => t.status === 'Done').length, 3)
  assert.ok(validHR(x))
  plan.owner = 'm2'
  seedOnboarding(x)
  assert.equal(x.people.onboarding[0].owner, 'm2')
  x.people.onboarding = []
  seedOnboarding(x)
  assert.deepEqual(x.people.onboarding, [])
})
