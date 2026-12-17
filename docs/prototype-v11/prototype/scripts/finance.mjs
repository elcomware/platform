// One FCFA ledger. Only exceptional transactions are stored here. Operating documents
// post once by stable source ID so a new receipt never duplicates invoice revenue.
export const accounts = {
  cash: 'Cash and bank',
  receivable: 'Trade receivables',
  stock: 'Inventory',
  equipment: 'Equipment at cost',
  depreciation: 'Accumulated depreciation',
  vendor: 'Supplier balances',
  equipmentVendor: 'Equipment payable',
  wages: 'Net salaries payable',
  provisions: 'Payroll deductions and provisions',
  shortLoan: 'Short-term loans',
  longLoan: 'Long-term loans',
  capital: 'Contributed capital',
  drawings: 'Distributions',
  sales: 'Service revenue',
  direct: 'Direct delivery costs',
  overhead: 'Operating expenses',
  payroll: 'Staff costs',
  wear: 'Depreciation expense',
  interest: 'Interest expense',
  tax: 'Income tax expense',
}
const creditNormal = new Set([
  'depreciation',
  'vendor',
  'equipmentVendor',
  'wages',
  'provisions',
  'shortLoan',
  'longLoan',
  'capital',
  'sales',
])
// Human label, debit, credit, cash-flow group. Non-cash entries have no cash-flow group.
export const journalTypes = [
  ['Operating expense', 'overhead', 'cash', 'Operations'],
  ['Paid project cost', 'direct', 'cash', 'Operations'],
  ['Supplier bill', 'overhead', 'vendor', ''],
  ['Project supplier bill', 'direct', 'vendor', ''],
  ['Pay supplier', 'vendor', 'cash', 'Operations'],
  ['Buy equipment', 'equipment', 'cash', 'Investing'],
  ['Equipment on credit', 'equipment', 'equipmentVendor', ''],
  ['Pay equipment supplier', 'equipmentVendor', 'cash', 'Investing'],
  ['Depreciate equipment', 'wear', 'depreciation', ''],
  ['Buy inventory', 'stock', 'cash', 'Operations'],
  ['Use inventory on project', 'direct', 'stock', ''],
  ['Contribute capital', 'cash', 'capital', 'Financing'],
  ['Pay dividend', 'drawings', 'cash', 'Financing'],
  ['Short-term borrowing', 'cash', 'shortLoan', 'Financing'],
  ['Long-term borrowing', 'cash', 'longLoan', 'Financing'],
  ['Repay short-term loan', 'shortLoan', 'cash', 'Financing'],
  ['Repay long-term loan', 'longLoan', 'cash', 'Financing'],
  ['Interest payment', 'interest', 'cash', 'Operations'],
  ['Income tax payment', 'tax', 'cash', 'Operations'],
  ['Settle payroll provisions', 'provisions', 'cash', 'Operations'],
]
const kindMap = new Map(journalTypes.map((k) => [k[0], k]))
const day = () => new Date().toISOString().slice(0, 10)
const validDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d
const short = (x, max = 128) => typeof x === 'string' && x.trim().length > 0 && x.length <= max
export function validFinance(s) {
  if (s.finance === undefined) return true
  const entries = s.finance?.entries
  if (!Array.isArray(entries) || entries.length > 2500 || Object.keys(s.finance).length !== 1)
    return false
  const existing = new Map(),
    reversed = new Set(),
    refs = new Set()
  for (const e of entries) {
    if (
      !e ||
      Object.keys(e).length !== 9 ||
      !short(e.id) ||
      existing.has(e.id) ||
      !kindMap.has(e.kind) ||
      !validDate(e.date) ||
      !Number.isSafeInteger(e.amount) ||
      e.amount < 1 ||
      e.amount > 1e12 ||
      !short(e.reference, 90) ||
      !short(e.memo, 500) ||
      !short(e.by) ||
      typeof e.project !== 'string' ||
      typeof e.reverses !== 'string'
    )
      return false
    const ref = e.reference.trim().toLowerCase()
    if (refs.has(ref)) return false
    if (
      (kindMap.get(e.kind)[1] === 'direct') !== !!e.project ||
      (e.project && (!Array.isArray(s.projects) || !s.projects.some((p) => p?.id === e.project)))
    )
      return false
    if (e.reverses) {
      const original = existing.get(e.reverses)
      if (
        !original ||
        original.reverses ||
        reversed.has(original.id) ||
        e.date < original.date ||
        ['kind', 'amount', 'project'].some((k) => e[k] !== original[k])
      )
        return false
      reversed.add(original.id)
    }
    refs.add(ref)
    existing.set(e.id, e)
  }
  return true
}
// Journal corrections are append-only contra entries. Reject repayments/use in
// excess of posted balances, including changes to historical daily balances.
export function financeWrite(before, submitted, member) {
  const old = before.finance?.entries ?? [],
    rows = submitted.finance?.entries ?? []
  if (JSON.stringify(before.finance) === JSON.stringify(submitted.finance)) return true
  if (
    !['Finance Officer', 'Executive Director'].includes(member.role) ||
    !validFinance(submitted) ||
    rows.length !== old.length + 1 ||
    JSON.stringify(rows.slice(0, -1)) !== JSON.stringify(old)
  )
    return false
  const posting = rows.at(-1)
  if (posting.by !== member.id || posting.date > day()) return false
  const snapshot = financeSummary({ ...before, finance: submitted.finance })
  return !snapshot.exception
}
const total = (list, fn) => list.reduce((n, r) => n + fn(r), 0)
const ratio = (n, d, scale = 1) => (d > 0 ? (n / d) * scale : null)
const empty = () => Object.fromEntries(Object.keys(accounts).map((key) => [key, 0]))
const income = (a) => a.sales - a.direct - a.payroll - a.overhead - a.wear - a.tax - a.interest
const firstDay = (...dates) => dates.filter(validDate).sort()[0]
function sourceRows(s) {
  const rows = []
  function post(
    id,
    date,
    kind,
    reference,
    memo,
    project,
    by,
    debit,
    credit,
    amount,
    flow,
    estimated = false,
    invoiceId = '',
  ) {
    if (amount > 0)
      rows.push({
        id,
        date,
        kind,
        reference,
        memo,
        project,
        by,
        debit,
        credit,
        amount,
        flow,
        estimated,
        invoiceId,
      })
  }
  for (const i of s.invoices ?? []) {
    if (i.status === 'Draft') continue
    const payments = i.payments ?? []
    const dated = validDate(i.issuedOn)
    // Earlier versions have no issue date. Never book later than the first receipt.
    const date = dated ? i.issuedOn : firstDay(i.due, day(), ...payments.map((p) => p.date))
    post(
      'invoice-' + i.id,
      date,
      'Invoice',
      i.id,
      i.title,
      i.projectId,
      'Billing',
      'receivable',
      'sales',
      i.amount,
      '',
      !dated,
      i.id,
    )
    for (const p of payments) {
      post(
        'receipt-' + i.id + '-' + p.id,
        validDate(p.date) ? p.date : date,
        'Receipt',
        p.reference,
        i.title,
        i.projectId,
        p.author,
        'cash',
        'receivable',
        p.amount,
        'Operations',
        !validDate(p.date),
        i.id,
      )
    }
    if (i.status === 'Paid' && !payments.length)
      post(
        'legacy-' + i.id,
        date,
        'Imported receipt',
        i.id,
        i.title,
        i.projectId,
        'Billing',
        'cash',
        'receivable',
        i.amount,
        'Operations',
        true,
        i.id,
      )
  }
  for (const v of s.payroll?.vouchers ?? []) {
    if (!['Approved', 'Paid'].includes(v.status)) continue
    const approved = v.trail?.findLast((r) => r.status === 'Approved')?.at?.slice(0, 10)
    const date = firstDay(validDate(approved) ? approved : v.period + '-01', v.paidOn) ?? day()
    const memo = 'Payroll · ' + v.period
    post(
      'accrue-' + v.id,
      date,
      'Payroll',
      v.id,
      memo,
      '',
      'Payroll',
      'payroll',
      'wages',
      v.net,
      '',
      date !== approved,
    )
    post(
      'provision-' + v.id,
      date,
      'Provision',
      v.id,
      memo,
      '',
      'Payroll',
      'payroll',
      'provisions',
      v.cost - v.net,
      '',
      date !== approved,
    )
    if (v.status === 'Paid')
      post(
        'salary-' + v.id,
        v.paidOn,
        'Salary paid',
        v.reference,
        memo,
        '',
        'Payroll',
        'wages',
        'cash',
        v.net,
        'Operations',
      )
  }
  for (const e of s.finance?.entries ?? []) {
    const [label, dr, cr, flow] = kindMap.get(e.kind)
    const by = s.members?.find((m) => m.id === e.by)?.name ?? e.by
    post(
      'entry-' + e.id,
      e.date,
      e.reverses ? 'Reverse · ' + label : label,
      e.reference,
      e.memo,
      e.project,
      by,
      e.reverses ? cr : dr,
      e.reverses ? dr : cr,
      e.amount,
      flow,
    )
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}
export function financeSummary(s, from = '', to = day()) {
  const all = sourceRows(s).filter((r) => r.date <= to)
  const period = all.filter((r) => r.date >= from)
  const closing = empty(),
    movement = empty()
  const flow = { Operations: 0, Investing: 0, Financing: 0 }
  const months = new Map()
  const customerBalances = new Map()
  const funds = (r) => (r.debit === 'cash' ? 1 : r.credit === 'cash' ? -1 : 0) * r.amount
  const projects = new Map(
    (s.projects ?? []).map((p) => [
      p.id,
      { id: p.id, name: p.name, client: p.client, revenue: 0, collected: 0, cost: 0, outstanding: 0 },
    ]),
  )
  const apply = (ledger, r) => {
    ledger[r.debit] += creditNormal.has(r.debit) ? -r.amount : r.amount
    ledger[r.credit] += creditNormal.has(r.credit) ? r.amount : -r.amount
  }
  let exception = ''
  for (const [n, r] of all.entries()) {
    apply(closing, r)
    const item = projects.get(r.project)
    if (r.invoiceId) {
      const balance = customerBalances.get(r.invoiceId) ?? { open: 0, project: r.project }
      balance.open += (r.debit === 'receivable' ? 1 : -1) * r.amount
      customerBalances.set(r.invoiceId, balance)
    }
    if (!exception && all[n + 1]?.date !== r.date) {
      const invalid = [
        'shortLoan',
        'longLoan',
        'vendor',
        'equipmentVendor',
        'stock',
        'provisions',
        'equipment',
        'depreciation',
      ].find((k) => closing[k] < 0)
      if (invalid)
        exception =
          accounts[invalid] + ' would fall below zero on ' + r.date + '. Check the amount and date.'
      if (closing.depreciation > closing.equipment)
        exception = 'Depreciation would exceed equipment cost on ' + r.date + '.'
    }
    if (r.date < from) continue
    apply(movement, r)
    const net = funds(r)
    if (net) flow[r.flow] += net
    if (item) {
      if (r.credit === 'sales') item.revenue += r.amount
      if (r.credit === 'receivable') item.collected += r.amount
      item.cost += (r.debit === 'direct' ? 1 : r.credit === 'direct' ? -1 : 0) * r.amount
    }
    const key = r.date.slice(0, 7)
    const month = months.get(key) ?? { id: key, inflow: 0, outflow: 0, close: 0 }
    month.inflow += Math.max(0, net)
    month.outflow += Math.max(0, -net)
    month.close = closing.cash
    months.set(key, month)
  }
  const cash = closing.cash,
    positiveCash = Math.max(cash, 0),
    overdraft = Math.max(0, -cash)
  // A deposit on an unissued invoice is a liability. It cannot offset another customer's debt.
  let receivable = 0,
    advances = 0
  for (const { project, open } of customerBalances.values()) {
    const outstanding = Math.max(0, open)
    receivable += outstanding
    advances += Math.max(0, -open)
    const item = projects.get(project)
    if (item) item.outstanding += outstanding
  }
  const currentAssets = positiveCash + receivable + closing.stock
  const fixed = closing.equipment - closing.depreciation
  const assets = currentAssets + fixed
  const currentLiabilities =
    closing.vendor +
    closing.equipmentVendor +
    closing.shortLoan +
    closing.wages +
    closing.provisions +
    overdraft +
    advances
  const liabilities = currentLiabilities + closing.longLoan
  const equity = closing.capital - closing.drawings + income(closing)
  const debt = closing.shortLoan + closing.longLoan + overdraft
  const revenue = movement.sales,
    gross = revenue - movement.direct
  const operating = gross - movement.overhead - movement.payroll - movement.wear
  const profit = income(movement),
    expenses = revenue - profit
  const working = currentAssets - currentLiabilities
  const liquidity = ratio(currentAssets, currentLiabilities)
  const projectRows = Array.from(projects.values(), (p) => ({
    ...p,
    profit: p.revenue - p.cost,
    roi: ratio(p.revenue - p.cost, p.cost, 100),
    margin: ratio(p.revenue - p.cost, p.revenue, 100),
  }))
  const ratios = [
    ['Liquidity', 'Current ratio', 'Current assets ÷ current liabilities', liquidity, '×'],
    [
      'Liquidity',
      'Quick ratio',
      'Cash and receivables ÷ current liabilities',
      ratio(positiveCash + receivable, currentLiabilities),
      '×',
    ],
    [
      'Liquidity',
      'Cash ratio',
      'Available cash ÷ current liabilities',
      ratio(positiveCash, currentLiabilities),
      '×',
    ],
    [
      'Liquidity',
      'Cash flow coverage',
      'Operating cash flow ÷ current liabilities',
      ratio(flow.Operations, currentLiabilities),
      '×',
    ],
    ['Profitability', 'Gross margin', 'Gross profit ÷ revenue', ratio(gross, revenue, 100), '%'],
    [
      'Profitability',
      'Operating margin',
      'Operating profit ÷ revenue',
      ratio(operating, revenue, 100),
      '%',
    ],
    ['Profitability', 'Net margin', 'Net profit ÷ revenue', ratio(profit, revenue, 100), '%'],
    [
      'Profitability',
      'Return on assets',
      'Net profit ÷ closing assets',
      ratio(profit, assets, 100),
      '%',
    ],
    [
      'Profitability',
      'Return on equity',
      'Net profit ÷ closing equity',
      ratio(profit, equity, 100),
      '%',
    ],
    [
      'Solvency',
      'Debt to equity',
      'Borrowings and overdraft ÷ closing equity',
      ratio(debt, equity),
      '×',
    ],
    [
      'Solvency',
      'Liabilities to assets',
      'Total liabilities ÷ closing assets',
      ratio(liabilities, assets, 100),
      '%',
    ],
    ['Solvency', 'Equity ratio', 'Total equity ÷ closing assets', ratio(equity, assets, 100), '%'],
    [
      'Solvency',
      'Interest coverage',
      'Operating profit ÷ interest expense',
      ratio(operating, movement.interest),
      '×',
    ],
    ['Efficiency', 'Asset turnover', 'Revenue ÷ closing assets', ratio(revenue, assets), '×'],
    ['Efficiency', 'Cost to income', 'Total expenses ÷ revenue', ratio(expenses, revenue, 100), '%'],
    [
      'Efficiency',
      'Staff cost share',
      'Staff costs ÷ revenue',
      ratio(movement.payroll, revenue, 100),
      '%',
    ],
    [
      'Efficiency',
      'Operating cash margin',
      'Operating cash flow ÷ revenue',
      ratio(flow.Operations, revenue, 100),
      '%',
    ],
    [
      'Profitability',
      'Return on capital employed',
      'Operating profit ÷ (assets − current liabilities)',
      ratio(operating, assets - currentLiabilities, 100),
      '%',
    ],
    [
      'Profitability',
      'Pre-tax margin',
      'Profit before income tax ÷ revenue',
      ratio(operating - movement.interest, revenue, 100),
      '%',
    ],
    [
      'Solvency',
      'Debt to assets',
      'Borrowings and overdraft ÷ closing assets',
      ratio(debt, assets, 100),
      '%',
    ],
    ['Solvency', 'Equity multiplier', 'Closing assets ÷ closing equity', ratio(assets, equity), '×'],
    ['Efficiency', 'Fixed asset turnover', 'Revenue ÷ net equipment', ratio(revenue, fixed), '×'],
    [
      'Efficiency',
      'Working capital turnover',
      'Revenue ÷ closing working capital',
      ratio(revenue, working),
      '×',
    ],
    [
      'Liquidity',
      'Operating cash to debt',
      'Operating cash flow ÷ borrowings and overdraft',
      ratio(flow.Operations, debt, 100),
      '%',
    ],
  ].map(([group, id, formula, value, unit]) => ({ group, id, formula, value, unit }))
  return {
    cash,
    openingCash: cash - movement.cash,
    liquidity,
    working,
    positiveCash,
    overdraft,
    receivable,
    advances,
    currentAssets,
    fixed,
    assets,
    currentLiabilities,
    liabilities,
    equity,
    retained: income(closing),
    debt,
    revenue,
    expenses,
    gross,
    operating,
    profit,
    projectRows,
    ratios,
    closing,
    movement,
    flow,
    inflow: total(period, (r) => Math.max(0, funds(r))),
    outflow: total(period, (r) => Math.max(0, -funds(r))),
    months: [...months.values()],
    ledger: period.reverse(),
    exception,
    estimates: all.filter((r) => r.estimated).length,
  }
}
