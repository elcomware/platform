import { HelpTip } from './HelpTip'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  ChartNoAxesCombined,
  NotebookTabs,
  ReceiptText,
  BookOpenCheck,
  Scale,
  CirclePlus,
  CalendarDays,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Landmark,
  Layers3,
  BadgeCheck,
  Wallet,
  ChevronRight,
} from 'lucide-react'
import { accounts, journalTypes, financeSummary, financeWrite } from '../../scripts/finance.mjs'
import { DataTable } from './DataTable'
import { today, uid, money, type PanelProps } from './model'
import { prepareDocument } from './documentBrand'
import './finance.css'

type Transaction = {
  id: string
  date: string
  kind: string
  project: string
  amount: number
  memo: string
  reference: string
  by: string
  reverses: string
}
export type FinanceState = { entries: Transaction[] }
type Posting = {
  id: string
  date: string
  kind: string
  reference: string
  memo: string
  project: string
  by: string
  debit: string
  credit: string
  amount: number
  estimated: boolean
}
type Result = Omit<ReturnType<typeof financeSummary>, 'projectRows' | 'ratios' | 'ledger' | 'months'> & {
  projectRows: {
    id: string
    name: string
    client: string
    revenue: number
    collected: number
    cost: number
    profit: number
    outstanding: number
    roi: number | null
    margin: number | null
  }[]
  ratios: { group: string; id: string; formula: string; value: number | null; unit: string }[]
  ledger: Posting[]
  months: { id: string; inflow: number; outflow: number; close: number }[]
}
type Props = PanelProps & { children: ReactNode }
const names: Record<string, string> = accounts
const tabs = [
  ['Billing', ReceiptText],
  ['Financial health', Activity],
  ['Statements', NotebookTabs],
  ['Project ROI', ChartNoAxesCombined],
  ['Ratios', Scale],
  ['Journal', BookOpenCheck],
] as const
const percent = (n: number | null, suffix = '%') =>
  n === null ? '—' : n.toLocaleString('en-GB', { maximumFractionDigits: 2 }) + suffix
const shortMoney = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 0 })
const classes = (n: number) => (n < 0 ? 'fin-negative' : '')
const lineMoney = (n: number) => (n < 0 ? '(' + shortMoney(-n) + ')' : shortMoney(n))
type Line = [string, number, boolean?]
function lines(s: Result) {
  const m = s.movement,
    c = s.closing
  const balance: Line[] = [
    ['Cash and bank', s.positiveCash],
    ['Trade receivables', s.receivable],
    ['Inventory', c.stock],
    ['Current assets', s.currentAssets, true],
    ['Equipment at cost', c.equipment],
    ['Accumulated depreciation', -c.depreciation],
    ['Net equipment', s.fixed, true],
    ['Total assets', s.assets, true],
  ]
  const funds: Line[] = [
    ['Suppliers', c.vendor],
    ['Equipment payable', c.equipmentVendor],
    ['Net salaries payable', c.wages],
    ['Payroll deductions and provisions', c.provisions],
    ['Short-term loans', c.shortLoan],
    ['Cash shortfall', s.overdraft],
    ['Customer advances', s.advances],
    ['Current liabilities', s.currentLiabilities, true],
    ['Long-term loans', c.longLoan],
    ['Total liabilities', s.liabilities, true],
    ['Contributed capital', c.capital],
    ['Accumulated earnings', s.retained],
    ['Distributions', -c.drawings],
    ['Total equity', s.equity, true],
    ['Liabilities and equity', s.liabilities + s.equity, true],
  ]
  const revenue: Line[] = [
    ['Service revenue', s.revenue],
    ['Direct delivery costs', -m.direct],
    ['Gross profit', s.gross, true],
    ['Staff costs', -m.payroll],
    ['Operating expenses', -m.overhead],
    ['Depreciation', -m.wear],
    ['Operating profit', s.operating, true],
    ['Interest expense', -m.interest],
    ['Profit before tax', s.operating - m.interest, true],
    ['Income tax expense', -m.tax],
    ['Net profit', s.profit, true],
  ]
  const cash: Line[] = [
    ['Opening cash', s.openingCash, true],
    ['Cash in', s.inflow],
    ['Cash out', -s.outflow],
    ['Net movement', m.cash, true],
    ['Closing cash', s.cash, true],
  ]
  const activities: Line[] = [
    ['Operations', s.flow.Operations],
    ['Investing', s.flow.Investing],
    ['Financing', s.flow.Financing],
    ['Net movement', m.cash, true],
  ]
  return { balance, funds, revenue, cash, activities }
}
function Statement({ title, items }: { title: string; items: Line[] }) {
  return (
    <section className="suite-card fin-statement">
      <div className="suite-head">
        <h3>{title}</h3>
        <small>FCFA</small>
      </div>
      <dl>
        {items.map(([label, n, total]) => (
          <div className={total ? 'fin-total' : ''} key={label}>
            <dt>{label}</dt>
            <dd className={classes(n)}>{lineMoney(n)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
function History({ s }: { s: Result }) {
  const series = s.months.slice(-6)
  const [pin, select] = useState('')
  const current = series.find((m) => m.id === pin) ?? series.at(-1)
  const peak = Math.max(1, ...series.map((m) => Math.max(m.inflow, m.outflow)))
  const month = (iso: string) =>
    new Date(iso + '-01T12:00:00Z').toLocaleDateString('en-GB', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    })
  return (
    <section className="suite-card fin-history">
      <div className="suite-head">
        <h3>Cash movements</h3>
        <small>Last six active months · FCFA</small>
      </div>
      {current ? (
        <>
          <div className="fin-legend">
            <span>Cash in</span>
            <span>Cash out</span>
          </div>
          <div className="fin-spark">
            {series.map((m) => (
              <button
                type="button"
                key={m.id}
                aria-pressed={current.id === m.id}
                onClick={() => select(m.id)}
                onFocus={() => select(m.id)}
                aria-label={
                  month(m.id) + ' · cash in ' + money(m.inflow) + ' · cash out ' + money(m.outflow)
                }
              >
                <span className="fin-bars">
                  <i style={{ height: (m.inflow / peak) * 100 + '%' }} />
                  <i style={{ height: (m.outflow / peak) * 100 + '%' }} />
                </span>
                <small>{month(m.id)}</small>
              </button>
            ))}
          </div>
          <div className="fin-reading" aria-live="polite">
            <span>{month(current.id)}</span>
            <span>
              <ArrowUpRight size={15} />
              {shortMoney(current.inflow)} in
            </span>
            <span>
              <ArrowDownRight size={15} />
              {shortMoney(current.outflow)} out
            </span>
            <span>
              Closing <strong>{shortMoney(current.close)}</strong>
            </span>
          </div>
        </>
      ) : (
        <p>No activity recorded during this period.</p>
      )}
    </section>
  )
}
function Health({ s, jump }: { s: Result; jump: (key: string) => void }) {
  const categories: [string, number][] = [
    ['Service revenue', s.revenue],
    ['Direct costs', s.movement.direct],
    ['Operating expenses', s.movement.overhead + s.movement.payroll + s.movement.wear],
    ['Interest and tax', s.movement.interest + s.movement.tax],
    ['Net profit', s.profit],
  ]
  const max = Math.max(1, ...categories.map(([, n]) => Math.abs(n)))
  return (
    <>
      <div className="suite-stats fin-stats">
        {(
          [
            ['Net cash', s.cash, Wallet, 'Cash flow'],
            ['Working capital', s.working, Scale, 'Balance sheet'],
            ['Closing equity', s.equity, Landmark, 'Balance sheet'],
            ['Net profit', s.profit, Layers3, 'Income statement'],
          ] as const
        ).map(([label, n, Icon, page]) => (
          <button key={label} onClick={() => jump(page)} className="fin-stat">
            <span>
              <Icon size={17} />
              {label}
              <ChevronRight size={15} />
            </span>
            <strong className={classes(n)}>{shortMoney(n)}</strong>
            <small>FCFA · {page}</small>
          </button>
        ))}
      </div>
      {s.cash < 0 && (
        <p className="suite-card fin-negative">
          Cash shortfall of {money(-s.cash)}. Check opening funds and outstanding receipts before relying
          on this balance.
        </p>
      )}
      <div className="suite-grid">
        <History s={s} />
        <section className="suite-card">
          <div className="suite-head">
            <h3>Where revenue goes</h3>
            <small>FCFA</small>
          </div>
          {categories.map(([label, n], i) => (
            <div key={label} className="fin-bar">
              <div>
                {label}
                <strong className={classes(n)}>{shortMoney(n)}</strong>
              </div>
              <span>
                <i
                  className={n < 0 ? 'loss' : i === 0 || i === 4 ? 'primary' : ''}
                  style={{ width: (Math.abs(n) * 100) / max + '%' }}
                />
              </span>
            </div>
          ))}
        </section>
      </div>
      <div className="suite-grid">
        <Statement
          title="Near-term position"
          items={[
            ['Trade receivables', s.receivable],
            ['Current assets', s.currentAssets],
            ['Current liabilities', s.currentLiabilities],
            ['Working capital', s.working, true],
          ]}
        />
        <section className="suite-card">
          <div className="suite-head">
            <div className="suite-row">
              <h3>Key ratios</h3>
              <HelpTip label="Key ratios">
                The current ratio compares current assets with current liabilities. Net margin shows
                profit as a share of revenue. Debt to equity compares borrowing with equity. A dash means
                the denominator is zero or negative.
              </HelpTip>
            </div>
            <button className="suite-btn" onClick={() => jump('Ratios')}>
              All ratios <ChevronRight size={14} />
            </button>
          </div>
          {s.ratios
            .filter((v) => ['Current ratio', 'Net margin', 'Debt to equity'].includes(v.id))
            .map((v) => (
              <div className="fin-pair" key={v.id}>
                {v.id}
                <strong>{percent(v.value, v.unit)}</strong>
              </div>
            ))}
        </section>
      </div>
    </>
  )
}
function EntryForm({
  p,
  s,
  reverse,
  close,
  posted,
}: {
  p: PanelProps
  s: Result
  reverse?: Transaction
  close: () => void
  posted: (date: string) => void
}) {
  const [kind, choose] = useState(reverse?.kind ?? journalTypes[0][0])
  const [, dr, cr] = journalTypes.find((k) => k[0] === kind)!
  const [busy, setBusy] = useState(false)
  const [error, report] = useState('')
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    const field = (key: string) => String(form.get(key) ?? '').trim()
    const input: Transaction = {
      id: uid(),
      by: p.member,
      date: field('date'),
      memo: field('memo'),
      reference: field('reference'),
      kind,
      project: reverse?.project ?? field('project'),
      amount: reverse?.amount ?? Number(field('amount')),
      reverses: reverse?.id ?? '',
    }
    if (!input.memo || !input.reference) return report('Provide a reference and a description.')
    if (
      p.state.finance?.entries.some((r) => r.reference.toLowerCase() === input.reference.toLowerCase())
    )
      return report('This journal reference already exists.')
    const preview = { ...p.state, finance: { entries: [...(p.state.finance?.entries ?? []), input] } }
    if (
      !financeWrite(
        p.state,
        preview,
        p.state.members.find((m) => m.id === p.member)!,
      )
    ) {
      return report(
        financeSummary(preview).exception || 'Review the selected project, date, amount and reference.',
      )
    }
    setBusy(true)
    try {
      const ok = await p.update((d) => {
        ;(d.finance ??= { entries: [] }).entries.push(input)
      }, 'Posted journal entry · ' + input.reference)
      if (ok) posted(input.date)
      else report('The posting was not saved. Review the latest figures and retry.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="suite-card">
      <div className="suite-head">
        <h2>{reverse ? 'Reverse ' + reverse.reference : 'New journal entry'}</h2>
        <small>Closing cash · {money(s.cash)}</small>
      </div>
      <form className="suite-form fin-form" onSubmit={save}>
        <label>
          Transaction type
          <select
            value={kind}
            onChange={(e) => {
              choose(e.target.value)
              report('')
            }}
            disabled={!!reverse}
          >
            {journalTypes.map(([label]) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Posting date
          <input
            name="date"
            type="date"
            required
            defaultValue={today()}
            max={today()}
            min={reverse?.date}
          />
        </label>
        <label>
          Amount in FCFA
          <input
            name="amount"
            required
            type="number"
            min="1"
            step="1"
            max="1000000000000"
            defaultValue={reverse?.amount}
            readOnly={!!reverse}
          />
        </label>
        <label>
          Journal reference
          <input name="reference" maxLength={90} required placeholder="Unique supporting reference" />
        </label>
        {dr === 'direct' && (
          <label className="wide">
            Costed project
            <select name="project" required disabled={!!reverse} defaultValue={reverse?.project || ''}>
              <option value="">Choose a project</option>
              {p.state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} · {project.client}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="wide">
          {reverse ? 'Reason for reversal' : 'Description'}
          <input name="memo" required maxLength={500} />
        </label>
        <p className="wide">
          Debit <strong>{names[reverse ? cr : dr]}</strong> · Credit{' '}
          <strong>{names[reverse ? dr : cr]}</strong>
        </p>
        <small className="wide">
          Invoices, receipts and approved payroll enter automatically. Use this journal for other
          transactions. Correct mistakes with a reversal. No funds move.
        </small>
        {error && (
          <p className="wide fin-negative" role="alert">
            {error}
          </p>
        )}
        <div className="wide suite-row">
          <button className="suite-btn primary" disabled={busy}>
            {reverse ? 'Post reversal' : 'Post entry'}
          </button>
          <button type="button" className="suite-btn" disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}
function Ledger({ s, p, reverse }: { s: Result; p: PanelProps; reverse: (entry: Transaction) => void }) {
  const [detail, show] = useState('')
  const record = s.ledger.find((r) => r.id === detail)
  const project = (r: Posting) => p.state.projects.find((q) => q.id === r.project)?.name ?? '—'
  const entries = p.state.finance?.entries ?? []
  const manual = new Map(entries.map((e) => ['entry-' + e.id, e]))
  const cancelled = new Set(entries.map((e) => e.reverses))
  return (
    <>
      {record && (
        <section className="suite-card">
          <div className="suite-head">
            <h3>
              {record.kind} · {record.reference}
            </h3>
            <button className="suite-btn" onClick={() => show('')}>
              Close details
            </button>
          </div>
          <p>{record.memo}</p>
          <p>
            {record.date}
            {record.estimated ? ' · Estimated posting date' : ''} · {record.by} · {project(record)}
          </p>
          <p>
            Debit {names[record.debit]} · Credit {names[record.credit]} · {money(record.amount)}
          </p>
          {manual.get(record.id)?.reverses && (
            <p>Reversal of {entries.find((e) => e.id === manual.get(record.id)?.reverses)?.reference}</p>
          )}
        </section>
      )}
      <DataTable
        title="General journal"
        rows={s.ledger}
        columns={[
          {
            key: 'reference',
            label: 'Reference',
            value: (r) => r.reference,
            render: (r) => (
              <button className="fin-link" onClick={() => show(r.id)}>
                {r.reference.length > 18 ? r.reference.slice(0, 12) + '…' : r.reference}
              </button>
            ),
          },
          {
            key: 'date',
            label: 'Date',
            value: (r) => r.date,
            render: (r) => (
              <span>
                {r.date}
                {r.estimated ? ' *' : ''}
              </span>
            ),
          },
          { key: 'kind', label: 'Source', value: (r) => r.kind, filter: true },
          { key: 'debit', label: 'Debit', value: (r) => names[r.debit], filter: true },
          { key: 'credit', label: 'Credit', value: (r) => names[r.credit], filter: true },
          {
            key: 'amount',
            label: 'FCFA',
            value: (r) => r.amount,
            align: 'right',
            render: (r) => shortMoney(r.amount),
          },
          { key: 'project', label: 'Project', value: project, filter: true },
          { key: 'memo', label: 'Description', value: (r) => r.memo },
          { key: 'by', label: 'Entered by', value: (r) => r.by, filter: true },
        ]}
        actions={(r) => {
          const original = manual.get(r.id)
          return [
            { label: 'View posting', run: () => show(r.id) },
            ...(original && !original.reverses && !cancelled.has(original.id)
              ? [{ label: 'Reverse entry', run: () => reverse(original) }]
              : []),
          ]
        }}
      />
    </>
  )
}
export function FinanceDesk(p: Props) {
  const me = p.state.members.find((m) => m.id === p.member)
  if (!me || !['Executive Director', 'Finance Officer'].includes(me.role)) return <>{p.children}</>
  return <Accounts {...p} />
}
function Accounts(p: Props) {
  const [tab, setTab] = useState('Billing')
  const periods = ['All activity', 'This month', 'This quarter', 'This year', 'Custom range']
  const [period, setPeriod] = useState(periods[0])
  const [statement, setStatement] = useState('Income statement')
  const [editing, edit] = useState<Transaction | 'new'>()
  const [start, setStart] = useState(today().slice(0, 7) + '-01')
  const [end, setEnd] = useState(today())
  const cutoff = today()
  const month = Number(cutoff.slice(5, 7))
  const from = [
    '',
    cutoff.slice(0, 7) + '-01',
    cutoff.slice(0, 5) + String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, '0') + '-01',
    cutoff.slice(0, 5) + '01-01',
    start,
  ][periods.indexOf(period)]
  const to = period === 'Custom range' ? end : cutoff
  const invalid = !to || to > cutoff || from > to || (period === 'Custom range' && !start)
  const s = useMemo(() => financeSummary(p.state, from, to) as Result, [p.state, from, to])
  const reports = lines(s)
  const statementTabs = ['Income statement', 'Balance sheet', 'Cash flow']
  function jump(destination: string) {
    edit(undefined)
    if (statementTabs.includes(destination)) {
      setTab('Statements')
      setStatement(destination)
    } else setTab(destination)
  }
  const print = () =>
    prepareDocument(p.go, {
      kind: 'Report',
      title: 'Financial review · ' + to,
      recipient: 'Elcomware · Executive office',
      body: [
        'Period · ' + (from || 'Opening') + ' to ' + to + ' · FCFA',
        ...(
          [
            ['Income statement', reports.revenue],
            ['Assets', reports.balance],
            ['Liabilities and equity', reports.funds],
            ['Cash flow', reports.activities],
            ['Cash reconciliation', reports.cash],
          ] as [string, Line[]][]
        ).flatMap(([head, items]) => [
          '## ' + head,
          ...items.map(([label, n]) => label + ' · ' + lineMoney(n)),
        ]),
        '## Project returns',
        ...s.projectRows.map(
          (r) =>
            r.name +
            ' · Revenue ' +
            lineMoney(r.revenue) +
            ' · Direct cost ' +
            lineMoney(r.cost) +
            ' · ROI ' +
            percent(r.roi),
        ),
        '## Financial ratios',
        ...s.ratios.map((r) => r.id + ' · ' + percent(r.value, r.unit)),
        'Management illustration. Returns reflect the selected period and recorded expenses. A dash means no positive denominator.',
        s.estimates ? 'Some legacy posting dates are estimated.' : '',
      ].join('\n'),
    })
  return (
    <>
      <div className="suite fin-nav">
        <nav className="suite-tabs ws-view-strip" aria-label="Finance views">
          {tabs.map(([label, Icon]) => (
            <button type="button" key={label} aria-pressed={tab === label} onClick={() => jump(label)}>
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>
        {tab !== 'Billing' && (
          <div className="suite-head fin-scope">
            <div className="suite-row">
              <CalendarDays size={16} />
              <select
                aria-label="Reporting period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                {periods.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              {period === 'Custom range' ? (
                <>
                  <input
                    type="date"
                    aria-label="Period start"
                    max={cutoff}
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                  <input
                    type="date"
                    aria-label="Period end"
                    max={cutoff}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </>
              ) : (
                <small>{from ? from + ' – ' + to : 'Through ' + to}</small>
              )}
            </div>
            <div className="suite-row">
              <button className="suite-btn" disabled={invalid} type="button" onClick={print}>
                <FileText size={15} />
                Draft report
              </button>
              <button
                className="suite-btn primary"
                type="button"
                onClick={() => {
                  setTab('Journal')
                  edit('new')
                }}
              >
                <CirclePlus size={15} />
                New entry
              </button>
            </div>
          </div>
        )}
      </div>
      {tab === 'Billing' ? (
        p.children
      ) : (
        <div className="suite fin-desk">
          {editing && (
            <EntryForm
              key={typeof editing === 'string' ? 'new' : editing.id}
              p={p}
              s={s}
              reverse={editing === 'new' ? undefined : editing}
              close={() => edit(undefined)}
              posted={(date) => {
                edit(undefined)
                if (invalid || date < from || date > to) setPeriod(periods[0])
              }}
            />
          )}
          {invalid ? (
            <p role="alert" className="fin-negative">
              Choose a complete range with the start on or before the end and no future dates.
            </p>
          ) : (
            <>
              {tab === 'Financial health' && <Health s={s} jump={jump} />}
              {tab === 'Statements' && (
                <>
                  <div className="suite-tabs ws-view-strip">
                    {statementTabs.map((v) => (
                      <button
                        type="button"
                        key={v}
                        aria-pressed={statement === v}
                        onClick={() => setStatement(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  {statement === 'Income statement' ? (
                    <div className="suite-grid">
                      <Statement title="Income statement" items={reports.revenue} />
                      <section className="suite-card">
                        <h3>Performance notes</h3>
                        <p>
                          Invoiced services count as earned on issue. Receipts reduce amounts due. Drafts
                          and unbilled proposals are excluded.
                        </p>
                        <p>
                          Approved vouchers recognise staff costs once. Payment clears net salaries
                          payable. Employer benefits, contributions and deductions remain in provisions
                          until recorded as settled.
                        </p>
                        <p>
                          Gross profit reflects costs assigned to projects. Tax is included only when
                          entered in the journal.
                        </p>
                        <button className="suite-btn" onClick={() => jump('Journal')}>
                          Trace entries <ChevronRight size={15} />
                        </button>
                      </section>
                    </div>
                  ) : statement === 'Balance sheet' ? (
                    <>
                      <div className="suite-head">
                        <small>Balances at {to}, including all earlier periods</small>
                        <span className="suite-pill">
                          <BadgeCheck size={15} />
                          {s.assets === s.liabilities + s.equity
                            ? 'Assets equal liabilities and equity'
                            : 'Review the balance difference'}
                        </span>
                      </div>
                      <div className="suite-grid">
                        <Statement title="Assets" items={reports.balance} />
                        <Statement title="Liabilities and equity" items={reports.funds} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="suite-grid">
                        <Statement title="Cash reconciliation" items={reports.cash} />
                        <Statement title="Net cash by activity" items={reports.activities} />
                      </div>
                      <History s={s} />
                    </>
                  )}
                </>
              )}
              {tab === 'Project ROI' && (
                <>
                  <small className="suite-muted">
                    Direct project costs only. Shared overheads and unallocated payroll are excluded.
                  </small>
                  <DataTable
                    title="Project returns"
                    help="Subtract direct costs from invoiced revenue. Divide that result by direct costs for ROI or by revenue for margin. To see ROI, record a project cost or supplier bill in the journal. Amounts due are closing balances."
                    rows={s.projectRows}
                    columns={[
                      { key: 'name', label: 'Project', value: (r) => r.name },
                      { key: 'client', label: 'Client', value: (r) => r.client, filter: true },
                      {
                        key: 'revenue',
                        label: 'Invoiced',
                        value: (r) => r.revenue,
                        render: (r) => lineMoney(r.revenue),
                        align: 'right',
                      },
                      {
                        key: 'cost',
                        label: 'Direct cost',
                        value: (r) => r.cost,
                        render: (r) => lineMoney(r.cost),
                        align: 'right',
                      },
                      {
                        key: 'profit',
                        label: 'Contribution',
                        value: (r) => r.profit,
                        render: (r) => <span className={classes(r.profit)}>{lineMoney(r.profit)}</span>,
                        align: 'right',
                      },
                      {
                        key: 'roi',
                        label: 'ROI',
                        value: (r) => r.roi ?? '',
                        render: (r) => <strong>{percent(r.roi)}</strong>,
                        align: 'right',
                      },
                      {
                        key: 'margin',
                        label: 'Margin',
                        value: (r) => r.margin ?? '',
                        render: (r) => percent(r.margin),
                        align: 'right',
                      },
                      {
                        key: 'collected',
                        label: 'Received',
                        value: (r) => r.collected,
                        render: (r) => lineMoney(r.collected),
                        align: 'right',
                      },
                      {
                        key: 'outstanding',
                        label: 'Due',
                        value: (r) => r.outstanding,
                        render: (r) => lineMoney(r.outstanding),
                        align: 'right',
                      },
                    ]}
                    actions={(r) => [
                      { label: 'View project', run: () => p.go('projects', r.id) },
                      {
                        label: 'Project invoices',
                        run: () => {
                          jump('Billing')
                          p.go('finance', r.id)
                        },
                      },
                    ]}
                  />
                </>
              )}
              {tab === 'Ratios' && (
                <>
                  <DataTable
                    title="Financial ratios"
                    help="Ratios use activity in the selected period and balances at its close. Results are not annualised. A dash means the denominator is zero or negative."
                    rows={s.ratios}
                    columns={[
                      { key: 'id', label: 'Measure', value: (r) => r.id },
                      { key: 'group', label: 'Category', value: (r) => r.group, filter: true },
                      {
                        key: 'value',
                        label: 'Result',
                        value: (r) => (r.value === null ? '' : percent(r.value, r.unit)),
                        render: (r) => (
                          <strong className={classes(r.value ?? 0)}>{percent(r.value, r.unit)}</strong>
                        ),
                        align: 'right',
                      },
                      { key: 'formula', label: 'Calculation', value: (r) => r.formula },
                    ]}
                  />
                </>
              )}
              {tab === 'Journal' && <Ledger s={s} p={p} reverse={edit} />}
              {s.estimates > 0 && (
                <small className="fin-legacy">
                  * {s.estimates} estimated posting {s.estimates === 1 ? 'date' : 'dates'} in closing
                  balances. Older invoices use the earliest of due date, first payment or today. Imported
                  receipts use the invoice date. Missing payroll approvals use the pay month.
                </small>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
