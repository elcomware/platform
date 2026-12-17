import { strict as assert } from 'node:assert'
import test from 'node:test'
import { financeSummary, validFinance, financeWrite, journalTypes } from './finance.mjs'
import { authorisedState, visibleState, demoTeam } from './roles.mjs'
const finance = demoTeam.find((m) => m.id === 'm9')
const director = demoTeam[0]
const rev = demoTeam.find((m) => m.id === 'm6')
const d = '2025-03-02'
const base = {
  members: demoTeam,
  projects: [{ id: 'p', name: 'Website', client: 'College', versions: [] }],
  invoices: [],
  entries: [],
  tasks: [],
  quotes: [],
  leads: [],
  messages: [],
  events: [],
  integrations: {},
  campaigns: [],
  tickets: [],
}
const bill = {
  id: 'i1',
  amount: 1200,
  due: '2025-03-20',
  issuedOn: d,
  status: 'Issued',
  projectId: 'p',
  title: 'Handover',
}
const paid = {
  id: 'receipt',
  amount: 350,
  date: '2025-03-16',
  author: 'Finance',
  reference: 'Customer deposit',
}
const entry = (id, kind, amount, fields = {}) => ({
  id,
  kind,
  amount,
  by: finance.id,
  date: d,
  memo: 'Illustrative example',
  reference: 'ref' + id,
  reverses: '',
  project: '',
  ...fields,
})
const journal = (...entries) => ({ ...base, finance: { entries } })
function balanced(s) {
  assert.equal(s.assets, s.equity + s.liabilities)
  assert.equal(s.cash, s.openingCash + s.inflow - s.outflow)
  assert.equal(s.inflow - s.outflow, s.flow.Financing + s.flow.Investing + s.flow.Operations)
  assert.equal(s.profit, s.revenue - s.expenses)
  assert.ok(s.ratios.every((r) => r.value === null || Number.isFinite(r.value)))
}
test('financial statements distinguish drafts, accrued sales, partial payments, opening receipts and project costs', () => {
  const state = journal(entry('materials', 'Paid project cost', 400, { project: 'p' }))
  state.invoices = [
    { ...bill, payments: [paid] },
    { ...bill, id: 'draft', status: 'Draft' },
  ]
  let s = financeSummary(state)
  balanced(s)
  assert.deepEqual(
    [s.cash, s.overdraft, s.receivable, s.profit, s.projectRows[0].roi],
    [-50, 50, 850, 800, 200],
  )
  assert.equal(s.projectRows[0].collected, 350)
  const later = financeSummary(state, '2025-03-10', '2025-03-31')
  balanced(later)
  assert.deepEqual(
    [later.revenue, later.profit, later.inflow, later.openingCash, later.equity],
    [0, 0, 350, -400, 800],
  )
  assert.equal(later.projectRows[0].roi, null)
  state.invoices[0].status = 'Paid'
  state.invoices[0].payments.push({ ...paid, id: 'p2', amount: 850 })
  s = financeSummary(state)
  balanced(s)
  assert.deepEqual([s.receivable, s.cash, s.profit, s.revenue], [0, 800, 800, 1200])
  s = financeSummary({ ...base, invoices: [{ ...bill, status: 'Paid', issuedOn: undefined }] })
  balanced(s)
  assert.equal(s.estimates, 2)
  assert.deepEqual([s.revenue, s.inflow, s.cash, s.receivable], [1200, 1200, 1200, 0])
  assert.equal(s.liquidity, null)
})
test('payroll recognises employer cost once on approval and leaves outstanding deductions until settlement', () => {
  const v = {
    id: 'pay',
    period: '2025-02',
    status: 'Submitted',
    cost: 800,
    net: 620,
    reference: 'PAY-01',
    trail: [{ status: 'Approved', at: d }],
  }
  const state = { ...base, payroll: { vouchers: [v] } }
  assert.equal(financeSummary(state).expenses, 0)
  v.status = 'Approved'
  let s = financeSummary(state)
  balanced(s)
  assert.deepEqual([s.expenses, s.cash, s.closing.wages, s.closing.provisions], [800, 0, 620, 180])
  v.status = 'Paid'
  v.paidOn = '2025-04-01'
  s = financeSummary(state, '', '2025-03-31')
  balanced(s)
  assert.equal(s.closing.wages, 620)
  s = financeSummary(state, '2025-04-01', '2025-04-30')
  balanced(s)
  assert.deepEqual([s.expenses, s.cash, s.closing.wages, s.closing.provisions], [0, -620, 0, 180])
  state.finance = { entries: [entry('tax', 'Settle payroll provisions', 180, { date: '2025-04-04' })] }
  s = financeSummary(state)
  balanced(s)
  assert.deepEqual([s.expenses, s.cash, s.closing.wages, s.closing.provisions], [800, -800, 0, 0])
})
test('capital, dividends, loans and capital expenditure affect financing and assets without inflating profit', () => {
  const state = journal(
    entry('a', 'Contribute capital', 1200),
    entry('b', 'Buy equipment', 500),
    entry('c', 'Short-term borrowing', 250),
    entry('d', 'Depreciate equipment', 50),
    entry('e', 'Supplier bill', 210),
    entry('f', 'Pay supplier', 100),
    entry('g', 'Pay dividend', 20),
    entry('h', 'Long-term borrowing', 300),
    entry('i', 'Buy inventory', 200),
  )
  state.invoices = [bill]
  const s = financeSummary(state)
  balanced(s)
  assert.deepEqual(
    [s.assets, s.liabilities, s.equity, s.profit, s.cash, s.fixed],
    [2780, 660, 2120, 940, 930, 450],
  )
  assert.equal(s.liquidity, 2330 / 360)
  assert.equal(s.ratios.find((r) => r.id === 'Quick ratio').value, 2130 / 360)
  assert.deepEqual(s.flow, { Operations: -300, Investing: -500, Financing: 1730 })
  assert.equal(s.ratios.length, 24)
})
test('only Finance and Executive can post, history cannot be rewritten, reversals retain the source', () => {
  const capital = entry('a', 'Contribute capital', 1000)
  const posted = journal(capital)
  assert.equal(validFinance(posted), true)
  assert.equal(financeWrite(base, posted, finance), true)
  assert.equal(financeWrite(base, posted, director), false)
  assert.equal(financeWrite(base, posted, rev), false)
  const form = structuredClone(visibleState(base, finance))
  form.finance = posted.finance
  const saved = authorisedState(base, form, finance, 'Posted capital')
  assert.ok(saved)
  assert.deepEqual(saved.finance, posted.finance)
  assert.equal(visibleState(saved, rev).finance, undefined)
  assert.equal(
    authorisedState(saved, { ...visibleState(saved, rev), finance: posted.finance }, rev, ''),
    null,
  )
  assert.equal(authorisedState(saved, { ...saved, finance: undefined }, director, ''), null)
  const reversal = entry('b', capital.kind, 1000, { reverses: 'a', by: director.id })
  const corrected = journal(capital, reversal)
  assert.equal(financeWrite(saved, corrected, director), true)
  assert.equal(financeSummary(corrected).cash, 0)
  assert.equal(financeWrite(base, corrected, director), false)
  for (const wrong of [
    { amount: 1 },
    { kind: 'Buy equipment' },
    { date: '2025-02-30' },
    { date: '2025-01-01' },
    { reference: 'refa' },
  ])
    assert.equal(validFinance(journal(capital, { ...reversal, ...wrong })), false)
  assert.equal(validFinance(journal(capital, reversal, { ...reversal, id: 'z', reference: 'z' })), false)
  assert.equal(financeWrite(base, journal(entry('x', 'Pay supplier', 100)), finance), false)
  assert.equal(financeWrite(base, journal(entry('x', 'Depreciate equipment', 100)), finance), false)
  assert.equal(validFinance(journal(entry('x', 'Paid project cost', 100, { project: 'bad' }))), false)
})
test('the complete journal catalogue reconciles with the balance sheet and cash-flow totals', () => {
  const records = journalTypes.map(([kind, debit], i) =>
    entry('m' + i, kind, 10, { project: debit === 'direct' ? 'p' : '' }),
  )
  const state = journal(...records)
  state.payroll = {
    vouchers: [
      {
        id: 'pay',
        period: '2025-03',
        status: 'Approved',
        net: 90,
        cost: 100,
        trail: [{ status: 'Approved', at: d }],
      },
    ],
  }
  assert.equal(validFinance(state), true)
  const s = financeSummary(state)
  balanced(s)
  assert.equal(s.exception, '')
  assert.equal(s.ledger.length, journalTypes.length + 2)
})
test('deposits are liabilities until issue and equipment settlements use the investing cash stream', () => {
  const state = journal(
    entry('a', 'Equipment on credit', 400),
    entry('b', 'Pay equipment supplier', 150),
  )
  state.invoices = [bill, { ...bill, id: 'early', issuedOn: '2025-04-15', payments: [paid] }]
  const before = financeSummary(state, '', '2025-03-31')
  balanced(before)
  assert.deepEqual(
    [before.receivable, before.advances, before.projectRows[0].outstanding],
    [1200, 350, 1200],
  )
  assert.deepEqual(
    [before.closing.equipmentVendor, before.flow.Investing, before.flow.Operations],
    [250, -150, 350],
  )
  const after = financeSummary(state, '', '2025-04-30')
  balanced(after)
  assert.deepEqual([after.receivable, after.advances], [2050, 0])
})
