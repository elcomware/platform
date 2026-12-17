import { useState } from 'react'
import { Printer, ArrowUpRight } from 'lucide-react'
import { financeSummary } from '../../scripts/finance.mjs'
import { type PanelProps, money, today } from './model'
import './reports.css'

const colours = ['#8099ad', '#437e81', '#c59442', '#589069', '#a86d61']
const stages = ['New', 'Discovery', 'Proposal', 'Won', 'Lost']
const statuses = ['Backlog', 'To do', 'In progress', 'Review', 'Done']
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

function Distribution({
  title,
  labels,
  values,
  open,
  link,
  ring = false,
}: {
  title: string
  labels: string[]
  values: string[]
  open: () => void
  link: string
  ring?: boolean
}) {
  const total = values.length
  let end = 0
  const groups = labels.map((name, i) => {
    const count = values.filter((v) => v === name).length
    const start = end
    end += total ? (count / total) * 100 : 0
    return { name, count, start, end, colour: colours[i] }
  })
  return (
    <section>
      <header>
        <h3>{title}</h3>
        <button className="op-link" onClick={open}>
          {link}
          <ArrowUpRight size={15} />
        </button>
      </header>
      <div className={ring ? 'rep-mix' : 'rep-task'}>
        {ring && (
          <div
            aria-hidden="true"
            className="rep-ring"
            style={{
              background: total
                ? 'conic-gradient(' +
                  groups.map((g) => g.colour + ' ' + g.start + '% ' + g.end + '%').join(',') +
                  ')'
                : 'var(--rule)',
            }}
          >
            <span>
              <strong>{total}</strong>Enquiries
            </span>
          </div>
        )}
        <ul>
          {groups.map((g) => (
            <li key={g.name}>
              {ring && <i style={{ background: g.colour }} />}
              <span>{g.name}</span>
              {!ring && (
                <div className="rep-track">
                  <div style={{ background: g.colour, width: g.end - g.start + '%' }} />
                </div>
              )}
              <b>{g.count}</b>
              <small>{total ? Math.round((g.count / total) * 100) + '%' : '—'}</small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function ReportCharts({
  state: s,
  go,
  hasBoard,
}: Pick<PanelProps, 'state' | 'go'> & { hasBoard: boolean }) {
  const [span, setSpan] = useState(6),
    [project, setProject] = useState('')
  const [month, setMonth] = useState('')
  const now = new Date(today())
  const months = Array.from({ length: span }, (_, n) => {
    const when = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1 - span + n, 1))
    return {
      id: when.toISOString().slice(0, 7),
      label: when.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
      issued: 0,
      collected: 0,
    }
  })
  const { ledger } = financeSummary(s, months[0].id + '-01')
  let estimated = false
  for (const row of ledger) {
    if (!row.invoiceId || (project && row.project !== project)) continue
    const bucket = months.find((m) => m.id === row.date.slice(0, 7))
    if (!bucket) continue
    if (row.kind === 'Invoice') bucket.issued += row.amount
    else if (row.kind === 'Receipt' || row.kind === 'Imported receipt') bucket.collected += row.amount
    estimated ||= row.estimated
  }
  const points = ['issued', 'collected'] as const
  const maximum = Math.max(0, ...months.flatMap((m) => [m.issued, m.collected]))
  const max = Math.max(4, Math.ceil(maximum / 4) * 4)
  const x = (i: number) => 2 + (96 * i) / (span - 1)
  const y = (n: number) => 97 - (94 * n) / max
  const selected = months.find((m) => m.id === month)
  const total = (field: (typeof points)[number]) =>
    selected ? selected[field] : months.reduce((sum, m) => sum + m[field], 0)
  return (
    <div className="rep-grid">
      <section className="rep-graph" aria-label="Billing trends">
        <header>
          <h3>Invoices and receipts</h3>
          <div>
            <select
              aria-label="Billing project"
              value={project}
              onChange={(e) => setProject(e.target.value)}
            >
              <option value="">All projects</option>
              {s.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Billing period"
              value={span}
              onChange={(e) => {
                setSpan(Number(e.target.value))
                setMonth('')
              }}
            >
              {[3, 6, 12].map((i) => (
                <option key={i} value={i}>
                  {i} months
                </option>
              ))}
            </select>
            <button className="op-btn" onClick={() => window.print()}>
              <Printer size={15} />
              Print charts
            </button>
          </div>
        </header>
        <p className="rep-legend" aria-live="polite">
          <strong>
            {selected
              ? selected.label + ' ' + selected.id.slice(0, 4)
              : months[0].id + ' – ' + months[span - 1].id}
          </strong>
          <span>
            <i />
            Invoiced <b>{money(total('issued'))}</b>
          </span>
          <span>
            <i />
            Received <b>{money(total('collected'))}</b>
          </span>
          {selected && (
            <button className="op-link" onClick={() => setMonth('')}>
              Show period
            </button>
          )}
        </p>
        <div className="rep-plot">
          {[0, 1, 2, 3, 4].map((m) => (
            <div className="rep-tick" aria-hidden="true" key={m} style={{ top: y((max * m) / 4) + '%' }}>
              <span>{compact.format((max * m) / 4)}</span>
            </div>
          ))}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
            {points.map((key, i) => {
              const line = months.map((m, i) => x(i) + ',' + y(m[key])).join(' ')
              const color = i ? 'var(--rep-teal)' : 'var(--ws-gold)'
              return (
                <g key={key}>
                  <polygon points={'2,97 ' + line + ' 98,97'} fill={color} opacity=".08" />
                  <polyline
                    points={line}
                    fill="none"
                    stroke={color}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    strokeDasharray={i ? '5 3' : undefined}
                  />
                </g>
              )
            })}
          </svg>
          {months.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-label={m.id + ' · Invoiced ' + money(m.issued) + ' · Received ' + money(m.collected)}
              aria-pressed={month === m.id}
              onClick={() => setMonth(month === m.id ? '' : m.id)}
              style={{ left: x(i) + '%', width: 'min(46px,' + 96 / span + '%)' }}
            >
              {points.map((key) => (
                <i key={key} style={{ top: y(m[key]) + '%' }} />
              ))}
              <span>{m.label}</span>
            </button>
          ))}
        </div>
        <small>
          {maximum
            ? 'Select a month for exact amounts.'
            : 'No invoice or receipt activity in this period.'}{' '}
          {estimated && 'Some imported dates are estimated.'}
        </small>
      </section>
      <Distribution
        title="Sales pipeline"
        labels={stages}
        values={s.leads.map((l) => l.stage)}
        ring
        link="CRM"
        open={() => go('crm')}
      />
      <Distribution
        title="Delivery by task"
        labels={statuses}
        values={s.tasks.map((t) => t.status)}
        link={hasBoard ? 'Sprint board' : 'Project progress'}
        open={() => go(hasBoard ? 'board' : 'projects')}
      />
    </div>
  )
}
