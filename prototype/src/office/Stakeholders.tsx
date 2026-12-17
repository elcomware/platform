import { HelpTip } from './HelpTip'
import { useState, type SubmitEvent } from 'react'
import { ArrowLeft, ArrowRight, ChartColumn, Plus, UsersRound } from 'lucide-react'
import { methods, stakeResult } from '../../scripts/strategy.mjs'
import type { Goal, StrategyState } from './Strategy'
import { DataTable } from './DataTable'
import { today, uid } from './model'

type Group = { id: string; planId: string; name: string }
type Stake = {
  id: string
  groupId: string
  goalId: string
  title: string
  source: 'Direct' | 'Objective'
  measure: string
  method: string
  symbol: string
  lower: boolean
  targets: { year: number; value: number }[]
}
type Reading = { id: string; by: string; date: string; value: number; note: string }
export type Register = { groups: Group[]; stakes: Stake[]; readings: (Reading & { stakeId: string })[] }
type Result = {
  goal: Goal
  records: Reading[]
  measure: string
  symbol: string
  method: string
  lower: boolean
  target: number
  actual: number | null
  gap: number | null
  status: 'Met' | 'Shortfall' | 'Unreported'
}
type Row = Result & { id: string; group: string; stake: Stake }
const empty: Register = { groups: [], stakes: [], readings: [] }
const number = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 3 })
const amount = (value: number | null, unit: string) => {
  if (value === null) return '—'
  const label =
    Math.abs(value) === 1 &&
    /^(teams|days|hours|months|projects|clients|years|weeks|points|units)$/i.test(unit)
      ? unit.slice(0, -1)
      : unit
  return number(value) + (label === '%' ? '' : ' ') + label
}
function difference(r: Row) {
  if (r.gap === null) return '—'
  if (r.gap === 0) return 'On target'
  return (r.gap > 0 ? '+' : '−') + amount(Math.abs(r.gap), r.symbol === '%' ? 'pp' : r.symbol)
}
export function stakeRows(s: StrategyState, planId: string, year: number, unit = ''): Row[] {
  const book = s.stakeholders ?? empty
  const groups = new Map(book.groups.filter((g) => g.planId === planId).map((g) => [g.id, g.name]))
  return book.stakes
    .filter((x) => groups.has(x.groupId))
    .map((stake) => {
      const result = stakeResult(s, stake, year) as Result
      return { id: stake.id, group: groups.get(stake.groupId)!, stake, ...result }
    })
    .filter((row) => !unit || row.goal.unit === unit)
}
export function stakeholderReport(rows: Row[]) {
  if (!rows.length) return []
  return [
    '## Stakeholder outcomes',
    ...rows.flatMap((r) => [
      r.group + ' · ' + r.stake.title,
      r.measure +
        ' · ' +
        amount(r.actual, r.symbol) +
        ' / ' +
        amount(r.target, r.symbol) +
        ' · ' +
        r.status +
        ' · ' +
        difference(r),
      ...(r.records.length ? [r.records.at(-1)!.date + ' · ' + r.records.at(-1)!.note] : []),
    ]),
  ]
}
export function StakeholderSummary({ rows, open }: { rows: Row[]; open?: () => void }) {
  const counts = ['Met', 'Shortfall', 'Unreported'].map((label) => ({
    label,
    count: rows.filter((x) => x.status === label).length,
  }))
  if (!rows.length) return null
  return (
    <div className="stake-pulse">
      <div className="stake-label">
        <UsersRound size={16} /> Stakeholder commitments
      </div>
      <div className="stake-band" aria-hidden="true">
        {counts.map((x, i) => (
          <i key={i} style={{ flexGrow: x.count }} />
        ))}
      </div>
      <span className="stake-legend">
        {counts.map((c) => (
          <span key={c.label}>
            {c.label} <b>{c.count}</b>
          </span>
        ))}
      </span>
      {open && (
        <button className="suite-btn" onClick={open}>
          Review stakes <ArrowRight size={14} />
        </button>
      )}
    </div>
  )
}
function Trend({ row }: { row: Row }) {
  const { records, method, symbol, target } = row
  if (!records.length) return <p className="suite-muted">The first observation will start the trend.</p>
  let sum = 0
  const values = records
    .map((r, i) => {
      sum += r.value
      return {
        id: r.id,
        date: r.date,
        value: method === 'Latest' ? r.value : method === 'Average' ? sum / (i + 1) : sum,
      }
    })
    .slice(-12)
  const high = Math.max(...values.map((r) => r.value), target, 1) * 1.08
  const y = (n: number) => 116 - (108 * n) / high
  const x = (i: number) => (values.length === 1 ? 240 : 12 + (456 * i) / (values.length - 1))
  const label =
    'Target ' +
    amount(target, symbol) +
    '. ' +
    values.map((r) => r.date + ' · ' + amount(r.value, symbol)).join(', ')
  return (
    <figure className="stake-trend">
      <figcaption className="suite-head">
        <span className="stake-label">
          <ChartColumn size={16} />
          {method} · {row.measure}
        </span>
        <small>Target {amount(target, symbol)}</small>
      </figcaption>
      <svg role="img" aria-label={label} viewBox="0 0 480 128">
        {[8, 44, 80, 116].map((n) => (
          <line key={n} x1="6" y1={n} x2="474" y2={n} stroke="var(--rule)" opacity=".65" />
        ))}
        <line
          x1="6"
          y1={y(target)}
          x2="474"
          y2={y(target)}
          stroke="var(--accent)"
          strokeDasharray="6 4"
          strokeWidth="1.6"
        />
        <polyline
          points={values.map((r, i) => x(i) + ',' + y(r.value)).join(' ')}
          stroke="var(--ink)"
          fill="none"
          strokeWidth="2.4"
        />
        {values.map((r, i) => (
          <circle
            key={r.id}
            cx={x(i)}
            cy={y(r.value)}
            r="4"
            fill="var(--surface)"
            stroke="var(--ink)"
            strokeWidth="2"
          >
            <title>
              {r.date} · {amount(r.value, symbol)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="suite-head">
        <small>{values[0].date}</small>
        <small>{values.length > 1 ? values.at(-1)!.date : 'One result'}</small>
      </div>
    </figure>
  )
}
interface Props {
  strategy: StrategyState
  year: number
  planId: string
  rows: Row[]
  admin: boolean
  member: string
  person: (id: string) => string
  objective: (g: Goal) => void
  note: (change: (d: StrategyState) => void, message: string) => Promise<boolean>
}
function values(e: SubmitEvent<HTMLFormElement>) {
  e.preventDefault()
  const data = new FormData(e.currentTarget)
  return (k: string) => String(data.get(k) ?? '').trim()
}
export function Stakeholders({
  strategy: s,
  year,
  planId,
  rows,
  admin,
  member,
  person,
  objective,
  note,
}: Props) {
  const book = s.stakeholders ?? empty
  const groups = book.groups.filter((g) => g.planId === planId)
  const goals = s.goals.filter((g) => g.planId === planId)
  const [groupId, chooseGroup] = useState('')
  const group = groups.find((g) => g.id === groupId)
  const [stage, setStage] = useState<'list' | 'group' | 'form' | 'detail' | 'record'>('list')
  const [id, pick] = useState('')
  const active = rows.find((r) => r.id === id)
  const stake = active?.stake
  const [source, setSource] = useState<Stake['source']>('Direct')
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  const [goalId, link] = useState('')
  const goal = goals.find((g) => g.id === goalId) ?? goals[0]
  const historical = !!stake && book.readings.some((r) => r.stakeId === stake.id)
  const names = groups.map((g) => g.name.toLocaleLowerCase())
  const [rename, setRename] = useState(false)
  const selected = rows.filter((r) => !groupId || r.stake.groupId === groupId)
  function open(next: typeof stage, item?: Row) {
    setStage(next)
    pick(item?.id ?? '')
    warn('')
    if (next === 'form') {
      setSource(item?.stake.source ?? 'Direct')
      link(item?.goal.id ?? '')
      if (item) chooseGroup(item.stake.groupId)
    }
  }
  async function commit(change: (b: Register) => void, message: string, done: () => void) {
    setBusy(true)
    try {
      const ok = await note((d) => {
        const b = (d.stakeholders ??= { groups: [], stakes: [], readings: [] })
        change(b)
      }, message)
      if (ok) done()
      else warn('The change could not be saved. Check the latest version and retry.')
    } finally {
      setBusy(false)
    }
  }
  function saveGroup(e: SubmitEvent<HTMLFormElement>) {
    const f = values(e),
      name = f('name')
    if (
      !name ||
      names.some((n, i) => n === name.toLocaleLowerCase() && (!rename || groups[i].id !== groupId))
    )
      return warn('Enter a unique stakeholder group name.')
    const key = rename ? groupId : uid()
    void commit(
      (b) => {
        if (rename) b.groups.find((g) => g.id === key)!.name = name
        else b.groups.push({ id: key, planId, name })
      },
      'Stakeholder group saved',
      () => {
        chooseGroup(key)
        open(!rename && goals.length ? 'form' : 'list')
      },
    )
  }
  function saveStake(e: SubmitEvent<HTMLFormElement>) {
    const f = values(e)
    const key = stake?.id ?? uid()
    const item: Stake = {
      id: key,
      groupId: f('group'),
      goalId: goal.id,
      title: f('title'),
      source,
      measure: historical ? stake!.measure : f('measure'),
      symbol: historical ? stake!.symbol : f('symbol'),
      lower: historical ? stake!.lower : f('direction') === 'lower',
      method: historical ? stake!.method : f('method') || 'Latest',
      targets: goal.annual.map((a) => ({ year: a.year, value: +f('t' + a.year) })),
    }
    if (!item.title || (source === 'Direct' && (!item.measure || !item.symbol)))
      return warn('Describe the interest and the way it will be measured.')
    void commit(
      (b) => {
        if (stake)
          Object.assign(
            b.stakes.find((x) => x.id === key)!,
            item,
          )
        else b.stakes.push(item)
      },
      'Stake saved',
      () => {
        chooseGroup(item.groupId)
        open('list')
      },
    )
  }
  function record(e: SubmitEvent<HTMLFormElement>) {
    const f = values(e)
    if (!active || !f('note') || f('date') > today())
      return warn('Use a date up to today and give the source of the observation.')
    const reading = {
      id: uid(),
      stakeId: id,
      by: member,
      value: +f('value'),
      date: f('date'),
      note: f('note'),
    }
    void commit(
      (b) => b.readings.push(reading),
      'Stakeholder result saved',
      () => open('detail', active),
    )
  }
  const warning = error && (
    <p className="str-warning wide" role="alert">
      {error}
    </p>
  )
  const back = (
    <button type="button" className="suite-btn" onClick={() => open('list')}>
      <ArrowLeft size={15} /> Stakeholder register
    </button>
  )
  const controls = (label: string) => (
    <div className="suite-row wide">
      <button className="suite-btn primary" disabled={busy}>
        {label}
      </button>
      {back}
    </div>
  )
  const addGroup = (
    <button
      className="suite-btn"
      onClick={() => {
        setRename(false)
        open('group')
      }}
    >
      <UsersRound size={15} />
      Add group
    </button>
  )
  const addStake = (
    <button
      className="suite-btn primary"
      disabled={!groups.length || !goals.length}
      onClick={() => open('form')}
    >
      <Plus size={15} />
      Add stake
    </button>
  )
  if (admin && stage === 'group')
    return (
      <form className="suite-card suite-form" onSubmit={saveGroup}>
        <h3 className="wide">{rename ? 'Rename group' : 'New stakeholder group'}</h3>
        <label className="wide">
          Group name
          <input
            name="name"
            defaultValue={rename ? group?.name : ''}
            required
            maxLength={120}
            placeholder="For example, partner institutions"
          />
        </label>
        {warning}
        {controls('Save group')}
      </form>
    )
  if (admin && stage === 'form' && goal)
    return (
      <form className="suite-card suite-form" onSubmit={saveStake}>
        <h3 className="wide">{active ? 'Edit stakeholder interest' : 'New stakeholder interest'}</h3>
        <label>
          Stakeholder group
          <select name="group" required defaultValue={stake?.groupId || groupId || groups[0]?.id}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Linked objective
          <select value={goal.id} onChange={(e) => link(e.target.value)} disabled={historical}>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.area} · {g.title}
              </option>
            ))}
          </select>
        </label>
        <label className="wide">
          What matters to this group?
          <input
            required
            name="title"
            maxLength={240}
            defaultValue={stake?.title}
            placeholder="For example, receiving the agreed dividend per share"
          />
        </label>
        <label>
          Source of results
          <select
            value={source}
            disabled={historical}
            onChange={(e) => setSource(e.target.value as Stake['source'])}
          >
            <option value="Direct">Record separate observations</option>
            <option value="Objective">Use objective results automatically</option>
          </select>
        </label>
        <div>
          <small>Reporting lead</small>
          <p>
            {person(goal.owner)} · {goal.unit}
          </p>
        </div>
        {source === 'Objective' ? (
          <p className="wide suite-muted">
            {goal.measure} · {goal.method} · {year} target{' '}
            {amount(goal.annual.find((a) => a.year === year)!.target, goal.symbol)}. Every new objective
            measurement updates this commitment.
          </p>
        ) : (
          <>
            <label>
              Measure
              <input
                name="measure"
                required
                maxLength={140}
                disabled={historical}
                defaultValue={stake?.measure}
                placeholder="Dividend per share"
              />
            </label>
            <label>
              Unit
              <input
                name="symbol"
                required
                maxLength={24}
                disabled={historical}
                defaultValue={stake?.symbol}
                placeholder="FCFA, %, points, days…"
              />
            </label>
            <label>
              Annual calculation
              <select name="method" disabled={historical} defaultValue={stake?.method}>
                {methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Improvement
              <select
                name="direction"
                disabled={historical}
                defaultValue={stake?.lower ? 'lower' : 'higher'}
              >
                <option value="higher">Higher is better</option>
                <option value="lower">Lower is better</option>
              </select>
            </label>
            <div className="wide stake-years">
              {goal.annual.map((a, i) => (
                <label key={a.year}>
                  {a.year} target
                  <input
                    required
                    type="number"
                    min="0"
                    max="1000000000000"
                    step="any"
                    name={'t' + a.year}
                    defaultValue={stake?.targets[i].value}
                  />
                </label>
              ))}
            </div>
            {historical && (
              <small className="wide">
                The measure is locked to preserve its history. Add a separate stake to change the units
                or calculation.
              </small>
            )}
          </>
        )}
        {warning}
        {controls('Save stake')}
      </form>
    )
  if (active && ['record', 'detail'].includes(stage)) {
    const linked = active.stake.source === 'Objective'
    const report = admin || member === active.goal.owner
    const later = year > +today().slice(0, 4)
    return (
      <>
        <div className="suite-head">
          {back}
          <div className="suite-row">
            {admin && (
              <button className="suite-btn" onClick={() => open('form', active)}>
                Edit stake
              </button>
            )}
            <button className="suite-btn" onClick={() => objective(active.goal)}>
              View objective <ArrowRight size={15} />
            </button>
            {report && !linked && stage !== 'record' && (
              <button
                className="suite-btn primary"
                disabled={later}
                onClick={() => open('record', active)}
              >
                Record result
              </button>
            )}
          </div>
        </div>
        <div className="suite-grid">
          <section className="suite-card">
            <div className="suite-head">
              <strong>{active.group}</strong>
              <span className="suite-pill">{active.status}</span>
            </div>
            <h3>{active.stake.title}</h3>
            <p>
              {active.goal.area} · {active.goal.title}
            </p>
            <small>
              {active.goal.unit} · {person(active.goal.owner)}
            </small>
            <div className="stake-kpis">
              {[
                ['Result', amount(active.actual, active.symbol)],
                ['Target', amount(active.target, active.symbol)],
                ['Gap', difference(active)],
              ].map(([k, v]) => (
                <span key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </span>
              ))}
            </div>
            <small>
              {active.lower ? 'Lower' : 'Higher'} is better.{' '}
              {linked
                ? 'Measurements sync with the objective.'
                : later
                  ? 'Reporting opens in ' + year + '.'
                  : 'The latest supporting records appear below.'}
            </small>
          </section>
          <div className="suite-card">
            <Trend row={active} />
          </div>
        </div>
        {stage === 'record' && report && !later && !linked && (
          <form className="suite-card suite-form" onSubmit={record}>
            <label>
              Observation date
              <input
                name="date"
                type="date"
                min={year + '-01-01'}
                max={year + '-12-31' < today() ? year + '-12-31' : today()}
                required
                defaultValue={year + '-12-31' < today() ? year + '-12-31' : today()}
              />
            </label>
            <label>
              Result ({active.symbol})
              <input required type="number" min="0" max="1000000000000" step="any" name="value" />
            </label>
            <label className="wide">
              Evidence and source
              <textarea
                required
                name="note"
                maxLength={1500}
                placeholder="Reference a dated survey, inspection, meeting or audit record."
              />
            </label>
            {warning}
            <div className="suite-row wide">
              <button disabled={busy} className="suite-btn primary">
                Save result
              </button>
              <button className="suite-btn" type="button" onClick={() => open('detail', active)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        <DataTable
          title="Evidence history"
          pageSize={5}
          rows={[...active.records].reverse()}
          columns={[
            { key: 'date', label: 'Date', value: (r) => r.date },
            {
              key: 'value',
              label: 'Reading',
              value: (r) => r.value,
              render: (r) => amount(r.value, active.symbol),
            },
            { key: 'author', label: 'Recorded by', value: (r) => person(r.by) },
            { key: 'source', label: 'Evidence', value: (r) => r.note },
          ]}
        />
      </>
    )
  }
  return (
    <>
      <div className="suite-head">
        <div>
          <div className="suite-row">
            <h3>Who benefits from better work?</h3>
            <HelpTip label="Stakeholder commitments">
              Link each group’s interest to an annual objective. For example, record dividends as a
              shareholder outcome and review the underlying statements in Finance.
            </HelpTip>
          </div>
        </div>
        {admin && (
          <div className="suite-row">
            {addGroup}
            {addStake}
          </div>
        )}
      </div>
      <div className="suite-row">
        <label>
          Stakeholder group
          <select value={groupId} onChange={(e) => chooseGroup(e.target.value)}>
            <option value="">All groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        {group && admin && (
          <button
            className="suite-btn"
            onClick={() => {
              setRename(true)
              open('group')
            }}
          >
            Rename group
          </button>
        )}
        <small>
          {admin
            ? 'These commitments are visible to Strategy, the Executive Director and each assigned lead.'
            : 'Your assigned objectives only.'}
        </small>
      </div>
      <StakeholderSummary rows={selected} />
      <DataTable
        title="Stakeholder interests"
        help="A positive gap means the result exceeded the target, including measures where lower is better. Percentage gaps use percentage points (pp). A result of 81% against an 85% minimum is 4 pp short."
        rows={selected}
        empty={
          !goals.length
            ? 'Create an objective in Annual plans to link a commitment.'
            : 'No commitments for this selection.'
        }
        columns={[
          { key: 'group', label: 'Group', value: (r) => r.group },
          {
            key: 'stake',
            label: 'Interest',
            value: (r) => r.stake.title,
            render: (r) => (
              <button className="str-link" onClick={() => open('detail', r)}>
                {r.stake.title}
              </button>
            ),
          },
          { key: 'pillar', label: 'Pillar', value: (r) => r.goal.area, filter: true },
          {
            key: 'actual',
            label: 'Result',
            value: (r) => r.actual ?? '',
            render: (r) => amount(r.actual, r.symbol),
          },
          {
            key: 'target',
            label: 'Target',
            value: (r) => r.target,
            render: (r) => amount(r.target, r.symbol),
          },
          {
            key: 'gap',
            label: 'Gap',
            value: (r) => r.gap ?? '',
            render: (r) => <strong data-outcome={r.status}>{difference(r)}</strong>,
          },
          { key: 'status', label: 'Status', value: (r) => r.status, filter: true },
        ]}
        actions={(r) => [
          { label: 'Review evidence', run: () => open('detail', r) },
          { label: 'View objective', run: () => objective(r.goal) },
          ...(r.stake.source === 'Direct' &&
          (admin || member === r.goal.owner) &&
          year <= +today().slice(0, 4)
            ? [{ label: 'Record result', run: () => open('record', r) }]
            : []),
          ...(admin ? [{ label: 'Edit stake', run: () => open('form', r) }] : []),
        ]}
      />
    </>
  )
}
