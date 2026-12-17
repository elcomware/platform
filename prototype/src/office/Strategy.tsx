import { HelpTip } from './HelpTip'
import { useState, type SubmitEvent } from 'react'
import {
  ArrowUpRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  NotebookPen,
  FileText,
  Plus,
  Target,
  ArrowRight,
} from 'lucide-react'
import { areas, choices, firstPlan, initialPlan, methods, portfolio } from '../../scripts/strategy.mjs'
import { DataTable } from './DataTable'
import { money, today, uid, type PanelProps, type State } from './model'
import { prepareDocument } from './documentBrand'
import {
  Stakeholders,
  StakeholderSummary,
  stakeRows,
  stakeholderReport,
  type Register,
} from './Stakeholders'
import './strategy.css'

type Plan = { id: string; name: string; start: number; end: number; approach: string; intent: string }
export type Goal = {
  id: string
  planId: string
  title: string
  area: string
  unit: string
  owner: string
  measure: string
  symbol: string
  audience?: string
  baseline: number
  lower: boolean
  method: string
  annual: { year: number; target: number; task: string }[]
}
type Update = { id: string; goalId: string; date: string; value: number; by: string; note: string }
type Position = { id: string; planId: string; offer: string; approach: string; reason: string }
type Check = {
  id: string
  offer: string
  date: string
  quality: number
  revenue: number
  cost: number
  note: string
  by: string
}
export type StrategyState = {
  plans: Plan[]
  goals: Goal[]
  updates: Update[]
  positions: Position[]
  checks: Check[]
  stakeholders?: Register
}
export type StrategyMetrics = {
  lines: {
    year: number
    offer: string
    service: string
    value: number
    quantity: number
    status: string
  }[]
}
const number = (n: number) => new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(n)
export const planning = (s: State, who?: string): StrategyState =>
  s.strategy ?? ((who ? initialPlan(s.members.find((m) => m.id === who)) : firstPlan()) as StrategyState)
const yearNow = () => +today().slice(0, 4)
const annualYears = (p: Plan) => Array.from({ length: p.end - p.start + 1 }, (_, i) => p.start + i)
const thisYear = (p: Plan) => Math.min(Math.max(p.start, yearNow()), p.end)
export const formData = (event: SubmitEvent<HTMLFormElement>) => {
  event.preventDefault()
  const data = new FormData(event.currentTarget)
  return (key: string) => String(data.get(key) ?? '').trim()
}
export const viewPlan = (s: StrategyState) =>
  s.plans.find((p) => p.start <= yearNow() && yearNow() <= p.end) ?? s.plans[0]
const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const clamp = (value: number) => Math.max(0, Math.min(100, value))

export function annualResult(g: Goal, s: StrategyState, year: number) {
  const records = s.updates
    .filter((u) => u.goalId === g.id && +u.date.slice(0, 4) === year)
    .sort((a, b) => a.date.localeCompare(b.date))
  const values = records.map((u) => u.value)
  const actual = !values.length
    ? null
    : g.method === 'Average'
      ? avg(values)
      : g.method === 'Total'
        ? values.reduce((a, b) => a + b, 0)
        : values.at(-1)!
  const annual = g.annual.find((a) => a.year === year)!
  const progress =
    actual === null ? null : Math.round(((actual - g.baseline) * 100) / (annual.target - g.baseline))
  return { ...g, ...annual, records, actual, progress }
}
type Result = ReturnType<typeof annualResult>
function Meter({ value }: { value: number | null }) {
  return (
    <div className="str-meter">
      <span aria-hidden="true">
        <i style={{ width: clamp(value ?? 0) + '%' }} />
      </span>
      <strong>{value === null ? 'No data' : number(value) + '%'}</strong>
    </div>
  )
}
function Indicators({
  rows,
  commitments,
}: {
  rows: Result[]
  commitments: ReturnType<typeof stakeRows>
}) {
  return (
    <div className="str-indicators">
      {areas.map((area, i) => {
        const group = rows.filter((r) => r.area === area)
        const stakes = commitments.filter((r) => r.goal.area === area)
        const logged = group.filter((r) => r.progress !== null)
        const level = logged.length ? Math.round(avg(logged.map((r) => clamp(r.progress!)))) : null
        return (
          <div key={area}>
            <div className="suite-head">
              <span>{area}</span>
              <small>
                {logged.length}/{group.length} reported
              </small>
            </div>
            <Meter value={level} />
            <span className="suite-muted">
              <span className="str-caption">
                {
                  ['Capability and wellbeing', 'Reliability and delivery', 'Outcomes for stakeholders'][
                    i
                  ]
                }
              </span>
              {stakes.length > 0 && (
                <span className="stake-count">
                  {stakes.filter((r) => r.status === 'Met').length} of {stakes.length} commitments met
                </span>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
export function StrategyPulse({ state, go, member }: PanelProps) {
  const plan = planning(state, member),
    p = viewPlan(plan),
    year = thisYear(p)
  const commitments = stakeRows(plan, p.id, year)
  const rows = plan.goals.filter((g) => g.planId === p.id).map((g) => annualResult(g, plan, year))
  return (
    <section className="suite suite-card str-pulse">
      <div className="suite-head">
        <div className="suite-row">
          <h3>Strategy · {year}</h3>
          <HelpTip label="Strategy progress">
            Each percentage averages reported objectives in that area. Progress runs from 0% at the
            baseline to 100% at the annual target. Each objective contributes at most 100%.
          </HelpTip>
        </div>
        <button className="suite-btn" onClick={() => go('strategy')}>
          Annual scorecard <ArrowRight size={15} />
        </button>
      </div>
      <Indicators rows={rows} commitments={commitments} />
      <StakeholderSummary rows={commitments} open={() => go('strategy', 'stakeholders')} />
    </section>
  )
}
const units = [
  'Executive',
  'Strategy',
  'People',
  'Technology',
  'Operations',
  'Revenue',
  'Sales',
  'Finance',
  'Marketing',
  'Communications',
]
function Trend({ row }: { row: Result }) {
  if (!row.records.length) return <p className="suite-muted">Record a measurement to see a trend.</p>
  const series = row.records.slice(-12)
  const max = Math.max(1, ...series.map((r) => r.value), row.target)
  return (
    <figure className="str-chart">
      <figcaption>
        {row.measure} · {row.symbol}
      </figcaption>
      <div className="str-bars">
        {series.map((u) => (
          <div key={u.id} title={u.note}>
            <small>{number(u.value)}</small>
            <div>
              <i style={{ height: (u.value / max) * 100 + '%' }} />
            </div>
            <small>{u.date.slice(5)}</small>
          </div>
        ))}
      </div>
      <figcaption className="suite-muted">
        Last {series.length} individual measurement{series.length === 1 ? '' : 's'} · {row.method} for
        the year
      </figcaption>
    </figure>
  )
}

export function Strategy(props: PanelProps) {
  const { state, update, member, go } = props
  const me = state.members.find((m) => m.id === member)
  const admin = ['Strategy Officer', 'Executive Director'].includes(me?.role ?? '')
  const moneyAccess = admin || ['Sales Officer', 'Revenue Officer'].includes(me?.role ?? '')
  const s = planning(state, member)
  const [targetGoal, targetYear] = (props.id ?? '').split('~')
  const linkedGoal = s.goals.find((g) => g.id === targetGoal)
  const [planId, setPlan] = useState(linkedGoal?.planId ?? viewPlan(s).id)
  const p = s.plans.find((x) => x.id === planId) ?? viewPlan(s)
  const [year, setYear] = useState(
    linkedGoal?.annual.find((a) => a.year === +targetYear)?.year ?? thisYear(p),
  )
  const [tab, setTab] = useState(
    linkedGoal ? 'Measurements' : targetGoal === 'stakeholders' ? 'Stakeholders' : 'Scorecard',
  )
  const [edit, setEdit] = useState('')
  const [unit, setUnit] = useState('')
  const [warning, setWarning] = useState('')
  const [selection, setSelection] = useState(linkedGoal?.id ?? '')
  const [focus, setFocus] = useState('')
  const [offerId, setOffer] = useState('')
  const all = s.goals.filter((g) => g.planId === p.id).map((g) => annualResult(g, s, year))
  const rows = all.filter((g) => !unit || unit === g.unit)
  const row = rows.find((g) => g.id === selection) ?? rows.find((g) => g.owner === member) ?? rows[0]
  const actions = (state.unitWork ?? []).filter((w) => w.year === String(year) && w.goal === row?.id)
  const commitments = stakeRows(s, p.id, year, unit)
  const goal = all.find((g) => g.id === edit)
  const person = (id: string) => state.members.find((m) => m.id === id)?.name ?? 'Unassigned'
  const note = (change: (a: StrategyState) => void, message: string) =>
    update((d) => {
      const a = planning(d, member)
      change(a)
      d.strategy = a
    }, message)
  const choose = (id: string) => {
    const plan = s.plans.find((x) => x.id === id)!
    setPlan(id)
    setYear(thisYear(plan))
    setUnit('')
    setSelection('')
    setEdit('')
    setWarning('')
  }
  const section = (name: string) => {
    if (name === 'Stakeholders') setUnit('')
    setTab(name)
    setWarning('')
    setEdit('')
  }
  const editable = (g: Goal) => admin || g.owner === member
  const metrics: StrategyMetrics = state.strategyMetrics ?? portfolio(state)
  const lines = metrics.lines.filter((x) => x.year === year)
  const wins = lines.filter((x) => x.status === 'Accepted')
  const checks = s.checks.filter((c) => +c.date.slice(0, 4) === year)
  const phases = [
    ['identity', 'Discover'],
    ['technology', 'Develop'],
    ['environment', 'Deploy'],
  ]
  const offers = state.entries
    .filter((e) => e.kind === 'offer' && e.published)
    .map((e) => {
      const linked = lines.filter((l) => l.offer === e.id),
        accepted = linked.filter((l) => l.status === 'Accepted')
      const actual = checks.filter((c) => c.offer === e.id)
      const quality = actual.length ? Math.round(avg(actual.map((a) => a.quality))) : null
      const profit = actual.reduce((n, a) => n + a.revenue - a.cost, 0)
      const pos = s.positions.find((item) => item.planId === p.id && item.offer === e.id)
      return {
        id: e.id,
        title: e.published!.en.title,
        phase: phases.find((phase) => phase[0] === e.published!.service)?.[1] ?? 'Other',
        quantity: accepted.reduce((a, l) => a + l.quantity, 0),
        demand: linked.length,
        quality,
        profit,
        actual,
        pos,
        approach: pos?.approach ?? p.approach,
      }
    })
  const offer = offers.find((e) => e.id === offerId) ?? offers[0]
  const positioning = choices.flatMap((approach) => {
    const group = offers.filter((e) => e.approach === approach)
    if (!group.length) return []
    const checks = group.flatMap((e) => e.actual)
    const quality = checks.length ? avg(checks.map((c) => c.quality)) : null
    const revenue = checks.reduce((n, c) => n + c.revenue, 0)
    const contribution = group.reduce((n, g) => n + g.profit, 0)
    const margin = revenue > 0 ? (100 * contribution) / revenue : null
    return [{ approach, count: group.length, checks: checks.length, quality, margin }]
  })
  const yearOptions = annualYears(p)
  const lineTotal = (service: string) =>
    wins.filter((l) => l.service === service).reduce((a, b) => a + b.value, 0)
  const phasesMax = Math.max(...phases.map(([service]) => lineTotal(service)), 1)
  const error = warning && (
    <p className="str-warning" role="alert">
      {warning}
    </p>
  )
  async function savePlan(event: SubmitEvent<HTMLFormElement>) {
    const get = formData(event),
      start = +get('start'),
      end = +get('end')
    if (!get('name') || !get('intent') || end < start || end > start + 9)
      return setWarning('Enter a name, intent and a period of one to ten years.')
    const data = {
      id: edit === 'plan' ? p.id : uid(),
      name: get('name'),
      intent: get('intent'),
      approach: get('approach'),
      start,
      end,
    }
    if (
      await note((d) => {
        if (edit === 'plan')
          Object.assign(
            d.plans.find((x) => x.id === p.id)!,
            data,
          )
        else d.plans.unshift(data)
      }, 'Strategic plan saved')
    ) {
      setPlan(data.id)
      setYear(thisYear(data))
      setUnit('')
      section('Annual plans')
    }
  }
  async function saveGoal(event: SubmitEvent<HTMLFormElement>) {
    const f = formData(event),
      baseline = +f('baseline'),
      lower = f('direction') === 'lower'
    const annual = yearOptions.map((n) => ({ year: n, target: +f('t' + n), task: f('w' + n) }))
    if (annual.some((a) => !a.task || (lower ? a.target >= baseline : a.target <= baseline)))
      return setWarning(
        'Each annual target must improve on the baseline in the chosen direction. Add an action for every year.',
      )
    if (!f('title') || !f('measure') || !f('symbol'))
      return setWarning('Add the objective, measure and units.')
    const data: Goal = {
      id: goal?.id ?? uid(),
      planId: p.id,
      area: f('area'),
      unit: f('unit'),
      audience: f('audience'),
      owner: f('owner'),
      title: f('title'),
      measure: f('measure'),
      symbol: f('symbol'),
      baseline,
      lower,
      method: f('method'),
      annual,
    }
    if (
      await note((d) => {
        if (goal)
          Object.assign(
            d.goals.find((g) => g.id === goal.id)!,
            data,
          )
        else d.goals.unshift(data)
      }, 'Annual targets saved')
    ) {
      setSelection(data.id)
      setUnit('')
      section('Annual plans')
    }
  }
  async function record(event: SubmitEvent<HTMLFormElement>) {
    const f = formData(event),
      form = event.currentTarget
    if (!row || !editable(row) || !f('note')) return setWarning('Add the source of this measurement.')
    const u: Update = {
      id: uid(),
      date: f('date'),
      goalId: row.id,
      by: member,
      note: f('note'),
      value: +f('value'),
    }
    if (u.date > today()) return setWarning('Use a date no later than today.')
    if (await note((d) => d.updates.push(u), 'Measurement recorded')) {
      form.reset()
      setWarning('')
    }
  }
  const see = (g: Goal, tab: string) => {
    setSelection(g.id)
    section(tab)
  }
  const planReport = () =>
    prepareDocument(go, {
      kind: 'Report',
      title: p.name + ' · ' + year,
      body: [
        p.intent,
        p.approach,
        ...rows.flatMap((g) => [
          '## ' + g.area + ' · ' + g.title,
          g.unit + ' · ' + person(g.owner) + (g.audience ? ' · ' + g.audience : ''),
          g.task,
          g.measure +
            ' · ' +
            (g.actual === null ? 'Not yet reported' : number(g.actual)) +
            ' / ' +
            number(g.target) +
            ' ' +
            g.symbol,
          ...g.records.map((r) => r.date + ' · ' + number(r.value) + ' · ' + r.note),
        ]),
        ...stakeholderReport(commitments),
      ].join('\n\n'),
    })
  const tabs = [
    'Scorecard',
    'Stakeholders',
    'Annual plans',
    'Measurements',
    ...(moneyAccess ? ['Offer performance'] : []),
  ]
  return (
    <div className="suite str-desk">
      <section className="suite-card str-banner">
        <div className="suite-head">
          <div className="suite-row str-identity">
            <h2>{p.name}</h2>
            <span className="suite-muted">
              {p.start}–{p.end} · {p.approach}
            </span>
            <details key={p.id} className="str-intent">
              <summary>Strategic intent</summary>
              <p>{p.intent}</p>
            </details>
          </div>
          <div className="suite-row">
            {admin && (
              <>
                <button
                  className="suite-btn"
                  onClick={() => {
                    setEdit('plan')
                    setWarning('')
                  }}
                >
                  Edit plan
                </button>
                <button
                  className="suite-btn primary"
                  onClick={() => {
                    setEdit('newPlan')
                    setWarning('')
                  }}
                >
                  <Plus size={15} /> New plan
                </button>
              </>
            )}
            <button className="suite-btn" onClick={planReport}>
              <FileText size={15} /> Report
            </button>
          </div>
        </div>
        <div className="str-filters">
          <label>
            Strategic plan
            <select value={p.id} onChange={(e) => choose(e.target.value)}>
              {s.plans.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reporting year
            <select
              value={year}
              onChange={(e) => {
                setYear(+e.target.value)
                setWarning('')
              }}
            >
              {yearOptions.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          {tab !== 'Offer performance' && tab !== 'Stakeholders' && (
            <label>
              Business unit
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="">All units</option>
                {units.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>
      <nav className="suite-tabs ws-view-strip" aria-label="Strategy sections">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => section(t)}>
            {t}
          </button>
        ))}
      </nav>
      {admin && ['plan', 'newPlan'].includes(edit) ? (
        <form key={edit + p.id} onSubmit={savePlan} className="suite-card suite-form">
          <h3 className="wide">{edit === 'plan' ? 'Edit strategic plan' : 'New strategic plan'}</h3>
          <label>
            Plan name
            <input name="name" required maxLength={120} defaultValue={edit === 'plan' ? p.name : ''} />
          </label>
          <label>
            Competitive strategy
            <select name="approach" defaultValue={edit === 'plan' ? p.approach : choices[0]}>
              {choices.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            First year
            <input
              name="start"
              type="number"
              min="1900"
              max="2199"
              required
              readOnly={edit === 'plan'}
              defaultValue={edit === 'plan' ? p.start : yearNow()}
            />
          </label>
          <label>
            Last year
            <input
              name="end"
              type="number"
              min="1900"
              max="2208"
              required
              readOnly={edit === 'plan'}
              defaultValue={edit === 'plan' ? p.end : yearNow() + 2}
            />
          </label>
          <label className="wide">
            What will set us apart?
            <textarea
              required
              name="intent"
              maxLength={2000}
              defaultValue={edit === 'plan' ? p.intent : ''}
            />
          </label>
          <div className="suite-row wide">
            {error}
            <button className="suite-btn primary">Save plan</button>
            <button className="suite-btn" type="button" onClick={() => section(tab)}>
              Cancel
            </button>
          </div>
        </form>
      ) : admin && edit ? (
        <form key={edit + p.id} className="suite-card suite-form" onSubmit={saveGoal}>
          <h3 className="wide">{goal ? 'Edit objective' : 'New objective'}</h3>
          <label className="wide">
            Strategic objective
            <input required name="title" maxLength={160} defaultValue={goal?.title} />
          </label>
          <label className="wide">
            Who should benefit?
            <input
              name="audience"
              maxLength={120}
              placeholder="Staff, partner institutions, learners, investors…"
              defaultValue={goal?.audience}
            />
          </label>
          <label>
            Indicator group
            <select name="area" defaultValue={goal?.area}>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Responsible unit
            <select name="unit" defaultValue={goal?.unit || unit}>
              {units.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Reporting lead
            <select name="owner" defaultValue={goal?.owner ?? member}>
              {state.members.map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name} · {m.role}
                </option>
              ))}
            </select>
          </label>
          <label>
            Measure
            <input required name="measure" maxLength={160} defaultValue={goal?.measure} />
          </label>
          <label>
            Unit of measurement
            <input
              required
              name="symbol"
              maxLength={30}
              defaultValue={goal?.symbol}
              placeholder="%, days, clients…"
            />
          </label>
          <label>
            Annual calculation
            <select name="method" defaultValue={goal?.method}>
              {methods.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label>
            Baseline
            <input
              name="baseline"
              type="number"
              min="0"
              max="1000000000000"
              step="any"
              required
              defaultValue={goal?.baseline ?? 0}
            />
          </label>
          <label>
            Improvement
            <select name="direction" defaultValue={goal?.lower ? 'lower' : 'higher'}>
              <option value="higher">Higher is better</option>
              <option value="lower">Lower is better</option>
            </select>
          </label>
          {yearOptions.map((y, i) => (
            <div key={y} className="wide str-year">
              <label>
                {y} target
                <input
                  type="number"
                  required
                  min="0"
                  max="1000000000000"
                  step="any"
                  name={'t' + y}
                  defaultValue={goal?.annual[i].target}
                />
              </label>
              <label>
                {y} action or milestone
                <input name={'w' + y} required maxLength={300} defaultValue={goal?.annual[i].task} />
              </label>
            </div>
          ))}
          <div className="wide suite-row">
            {error}
            <button className="suite-btn primary">Save objective</button>
            <button className="suite-btn" type="button" onClick={() => section(tab)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          {tab === 'Stakeholders' && (
            <Stakeholders
              key={p.id + '-' + year}
              year={year}
              rows={commitments}
              admin={admin}
              planId={p.id}
              member={member}
              note={note}
              strategy={s}
              person={person}
              objective={(g) => see(g, 'Measurements')}
            />
          )}
          {tab === 'Scorecard' && (
            <>
              <Indicators rows={rows} commitments={commitments} />
              <StakeholderSummary rows={commitments} open={() => section('Stakeholders')} />
              <div className="suite-head">
                <h3>{year} progress</h3>
                <button className="suite-btn" onClick={() => section('Measurements')}>
                  <NotebookPen size={15} /> Record a result
                </button>
              </div>
              <DataTable
                title="Annual objectives"
                help="Progress tracks the change from the baseline towards the target. Each pillar averages reported objectives, counting up to 100% per objective. Missing reports are excluded. The log identifies sample results."
                rows={rows}
                empty="No objectives for this selection."
                columns={[
                  {
                    key: 'title',
                    label: 'Objective',
                    value: (r) => r.title,
                    render: (r) => (
                      <button className="str-link" onClick={() => see(r, 'Measurements')}>
                        {r.title}
                      </button>
                    ),
                  },
                  { key: 'area', label: 'Indicator', value: (r) => r.area, filter: true },
                  { key: 'unit', label: 'Unit', value: (r) => r.unit, filter: true },
                  {
                    key: 'actual',
                    label: 'Actual',
                    value: (r) => r.actual ?? '',
                    render: (r) => (r.actual === null ? '—' : number(r.actual) + ' ' + r.symbol),
                  },
                  {
                    key: 'target',
                    label: 'Target',
                    value: (r) => r.target,
                    render: (r) => (
                      <span className="suite-row">
                        {r.lower ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                        {number(r.target)} {r.symbol}
                      </span>
                    ),
                  },
                  {
                    key: 'progress',
                    label: 'Progress',
                    value: (r) => r.progress ?? '',
                    render: (r) => <Meter value={r.progress} />,
                  },
                ]}
                actions={(g) => [
                  { label: 'View measurements', run: () => see(g, 'Measurements') },
                  { label: 'Annual plan', run: () => see(g, 'Annual plans') },
                ]}
              />
            </>
          )}
          {tab === 'Annual plans' && (
            <>
              <div className="suite-head">
                <h3>From objective to action</h3>
                {admin && (
                  <button className="suite-btn primary" onClick={() => setEdit('newGoal')}>
                    <Target size={16} /> Add objective
                  </button>
                )}
              </div>
              <DataTable
                title="Annual work plan"
                rows={rows}
                columns={[
                  {
                    key: 'title',
                    label: 'Objective',
                    value: (r) => r.title,
                    render: (r) => (
                      <button className="str-link" onClick={() => setSelection(r.id)}>
                        {r.title}
                      </button>
                    ),
                  },
                  { key: 'unit', label: 'Unit', value: (r) => r.unit, filter: true },
                  { key: 'owner', label: 'Lead', value: (r) => person(r.owner), filter: true },
                  {
                    key: 'audience',
                    label: 'Stakeholders',
                    value: (r) => r.audience || '—',
                    filter: true,
                  },
                  ...yearOptions.map((y, i) => ({
                    key: String(y),
                    label: String(y),
                    value: (r: Result) => r.annual[i].target,
                    render: (r: Result) => (
                      <span>
                        {number(r.annual[i].target)} {r.symbol}
                      </span>
                    ),
                  })),
                ]}
                actions={(g) => [
                  { label: 'View milestones', run: () => setSelection(g.id) },
                  { label: 'View results', run: () => see(g, 'Measurements') },
                  ...(admin ? [{ label: 'Edit objective', run: () => setEdit(g.id) }] : []),
                ]}
              />
              {row && (
                <section className="suite-card">
                  <div className="suite-head">
                    <h3>{row.title}</h3>
                    {admin && (
                      <button className="suite-btn" onClick={() => setEdit(row.id)}>
                        Edit objective
                      </button>
                    )}
                  </div>
                  <p>
                    {row.measure} · Baseline {number(row.baseline)} {row.symbol}
                  </p>
                  {row.annual.map((a) => (
                    <div key={a.year} className="str-year">
                      <strong>
                        {a.year} · {number(a.target)} {row.symbol}
                      </strong>
                      <span>{a.task}</span>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
          {tab === 'Measurements' &&
            (row ? (
              <>
                <label>
                  Objective
                  <select
                    value={row.id}
                    onChange={(e) => {
                      setSelection(e.target.value)
                      setWarning('')
                    }}
                  >
                    {rows.map((g) => (
                      <option value={g.id} key={g.id}>
                        {g.unit} · {g.title}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="suite-grid">
                  <div className="suite-card">
                    <h3>{row.measure}</h3>
                    <p>{row.task}</p>
                    <p className="suite-muted">Lead · {person(row.owner)}</p>
                    {row.audience && <p className="suite-muted">Beneficiaries · {row.audience}</p>}
                    <p>
                      Baseline {number(row.baseline)} → {year} target {number(row.target)} {row.symbol}
                    </p>
                    <Meter value={row.progress} />
                    <Trend row={row} />
                  </div>
                  {editable(row) ? (
                    <form className="suite-card suite-form" key={row.id + year} onSubmit={record}>
                      <h3 className="wide">Add a measurement</h3>
                      <label>
                        Observation date
                        <input
                          type="date"
                          name="date"
                          min={year + '-01-01'}
                          max={year + '-12-31'}
                          defaultValue={year === yearNow() ? today() : year + '-12-31'}
                          required
                        />
                      </label>
                      <label>
                        Result ({row.symbol})
                        <input
                          required
                          type="number"
                          name="value"
                          min="0"
                          max="1000000000000"
                          step="any"
                        />
                      </label>
                      <label className="wide">
                        Source and observations
                        <textarea name="note" required maxLength={1000} />
                      </label>
                      <div className="suite-row wide">
                        {error}
                        <button className="suite-btn primary">Save measurement</button>
                      </div>
                    </form>
                  ) : (
                    <p className="suite-card">The reporting lead and strategy team can enter results.</p>
                  )}
                </div>
                {actions.length > 0 && (
                  <DataTable
                    title="Work linked to this objective"
                    rows={actions}
                    columns={[
                      { key: 'title', label: 'Action', value: (r) => r.title },
                      { key: 'unit', label: 'Unit', value: (r) => r.unit, filter: true },
                      { key: 'owner', label: 'Lead', value: (r) => person(r.owner) },
                      { key: 'due', label: 'Due', value: (r) => r.due },
                      {
                        key: 'actual',
                        label: 'Recorded',
                        value: (r) => r.actual,
                        render: (r) => (
                          <span>
                            {number(r.actual)} / {number(r.target)} · {r.metric}
                          </span>
                        ),
                      },
                      { key: 'status', label: 'Status', value: (r) => r.status, filter: true },
                    ]}
                    actions={(r) => [
                      { label: 'View evidence and decisions', run: () => go('units', r.id) },
                    ]}
                  />
                )}
                <DataTable
                  title="Measurement log"
                  rows={[...row.records].reverse()}
                  columns={[
                    { key: 'date', label: 'Date', value: (r) => r.date },
                    { key: 'value', label: 'Result', value: (r) => r.value },
                    { key: 'by', label: 'Recorded by', value: (r) => person(r.by), filter: true },
                    { key: 'note', label: 'Evidence', value: (r) => r.note },
                  ]}
                  actions={(r) => [{ label: 'Read evidence', run: () => setFocus(r.id) }]}
                />
                {row.records
                  .filter((r) => r.id === focus)
                  .map((r) => (
                    <div className="suite-card" key={r.id}>
                      <h3>
                        {r.date} · {number(r.value)} {row.symbol}
                      </h3>
                      <p>{r.note}</p>
                    </div>
                  ))}
              </>
            ) : (
              <p className="suite-card">
                No objectives here yet. Try another unit or add an objective under Annual plans.
              </p>
            ))}
          {tab === 'Offer performance' && moneyAccess && (
            <>
              <div className="suite-grid">
                <section className="suite-card">
                  <div className="suite-row">
                    <h3>Accepted work · {year}</h3>
                    <HelpTip label="Accepted work">
                      Each accepted item counts in the year its proposal was created. Items without an
                      exact offer match still count towards a known service group.
                    </HelpTip>
                  </div>
                  {phases.map(([service, phase]) => (
                    <div key={service} className="str-phase">
                      <div className="suite-head">
                        <strong>{phase}</strong>
                        <span>{money(lineTotal(service))}</span>
                      </div>
                      <div className="str-meter">
                        <span>
                          <i style={{ width: (lineTotal(service) * 100) / phasesMax + '%' }} />
                        </span>
                      </div>
                    </div>
                  ))}
                  {lineTotal('unsure') > 0 && <p>Combined scope · {money(lineTotal('unsure'))}</p>}
                </section>
                <section className="suite-card">
                  <div className="suite-row">
                    <h3>Competitive position</h3>
                    <HelpTip label="Competitive position">
                      This compares the offers in the selected plan. Delivery checks provide the revenue,
                      direct costs and quality scores. Contribution is recorded revenue less direct
                      costs.
                    </HelpTip>
                  </div>
                  <p>
                    {p.approach} · {p.intent}
                  </p>
                  <p className="suite-muted">
                    {wins.filter((l) => !l.offer).length} accepted items without an exact offer match
                  </p>
                  {positioning.map((group) => (
                    <div className="str-phase" key={group.approach}>
                      <div className="suite-head">
                        <strong>{group.approach}</strong>
                        <span>{group.count} offers</span>
                      </div>
                      <small>Quality · {group.checks} delivery checks</small>
                      <Meter value={group.quality === null ? null : Math.round(group.quality)} />
                      <small>
                        Contribution margin ·{' '}
                        {group.margin === null ? 'No recorded revenue' : number(group.margin) + '%'}
                      </small>
                    </div>
                  ))}
                </section>
              </div>
              <DataTable
                title="Offer scorecard"
                rows={offers}
                columns={[
                  {
                    key: 'title',
                    label: 'Offer',
                    value: (r) => r.title,
                    render: (r) => (
                      <button
                        className="str-link"
                        onClick={() => {
                          setOffer(r.id)
                          setWarning('')
                        }}
                      >
                        {r.title}
                      </button>
                    ),
                  },
                  { key: 'phase', label: 'Service', value: (r) => r.phase, filter: true },
                  { key: 'approach', label: 'Strategy', value: (r) => r.approach, filter: true },
                  { key: 'demand', label: 'Quoted lines', value: (r) => r.demand },
                  { key: 'qty', label: 'Units won', value: (r) => r.quantity },
                  {
                    key: 'quality',
                    label: 'Quality',
                    value: (r) => r.quality ?? '',
                    render: (r) => <Meter value={r.quality} />,
                  },
                  {
                    key: 'profit',
                    label: 'Contribution',
                    value: (r) => (r.actual.length ? r.profit : ''),
                    render: (r) => (r.actual.length ? money(r.profit) : '—'),
                  },
                ]}
                actions={(r) => [
                  {
                    label: 'Inspect offer',
                    run: () => {
                      setOffer(r.id)
                      setWarning('')
                      document.getElementById('str-offer')?.scrollIntoView({ block: 'center' })
                    },
                  },
                ]}
              />
              {offer && (
                <section id="str-offer" className="suite suite-card" key={offer.id + p.id + year}>
                  <div className="suite-head">
                    <h3>{offer.title}</h3>
                    <span className="suite-pill">
                      {offer.phase} · {offer.approach}
                    </span>
                  </div>
                  <p>{offer.pos?.reason ?? p.intent}</p>
                  {admin && (
                    <div className="suite-grid">
                      <form
                        className="suite"
                        onSubmit={async (ev) => {
                          const f = formData(ev)
                          if (!f('reason')) return setWarning('Explain the intended impact.')
                          const pos = {
                            id: offer.pos?.id ?? uid(),
                            planId: p.id,
                            offer: offer.id,
                            approach: f('approach'),
                            reason: f('reason'),
                          }
                          const ids =
                            f('scope') === 'phase'
                              ? offers.filter((o) => o.phase === offer.phase).map((o) => o.id)
                              : [offer.id]
                          if (
                            await note((d) => {
                              for (const offerId of ids) {
                                const found = d.positions.find(
                                  (v) => v.planId === p.id && v.offer === offerId,
                                )
                                if (found)
                                  Object.assign(found, { approach: pos.approach, reason: pos.reason })
                                else d.positions.push({ ...pos, offer: offerId, id: uid() })
                              }
                            }, 'Offer strategy saved')
                          )
                            setWarning('')
                        }}
                      >
                        <label>
                          Apply to
                          <select name="scope">
                            <option value="one">This offer</option>
                            <option value="phase">All offers in {offer.phase}</option>
                          </select>
                        </label>
                        <label>
                          Competitive position
                          <select name="approach" defaultValue={offer.approach}>
                            {choices.map((a) => (
                              <option key={a}>{a}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          What should improve?
                          <textarea
                            name="reason"
                            required
                            defaultValue={offer.pos?.reason ?? p.intent}
                            maxLength={800}
                          />
                        </label>
                        <div>
                          <button className="suite-btn">Save positioning</button>
                        </div>
                      </form>
                      <form
                        className="suite-form"
                        onSubmit={async (ev) => {
                          const f = formData(ev),
                            form = ev.currentTarget
                          if (!f('note') || f('date') > today())
                            return setWarning('Enter the evidence and a valid date up to today.')
                          const check = {
                            id: uid(),
                            offer: offer.id,
                            by: member,
                            date: f('date'),
                            quality: +f('quality'),
                            cost: +f('cost'),
                            revenue: +f('revenue'),
                            note: f('note'),
                          }
                          if (await note((d) => d.checks.push(check), 'Delivery check recorded')) {
                            setWarning('')
                            form.reset()
                          }
                        }}
                      >
                        <label>
                          Completed on
                          <input
                            required
                            type="date"
                            name="date"
                            min={year + '-01-01'}
                            max={year + '-12-31'}
                            defaultValue={year === yearNow() ? today() : year + '-12-31'}
                          />
                        </label>
                        <label>
                          Quality (%)
                          <input type="number" name="quality" min="0" max="100" required />
                        </label>
                        <label>
                          Revenue (FCFA)
                          <input type="number" name="revenue" min="0" max="1000000000000" required />
                        </label>
                        <label>
                          Direct cost (FCFA)
                          <input type="number" name="cost" min="0" max="1000000000000" required />
                        </label>
                        <label className="wide">
                          Project reference and acceptance evidence
                          <textarea required name="note" maxLength={800} />
                        </label>
                        <div className="wide">
                          <button className="suite-btn primary">
                            <ChartNoAxesCombined size={16} /> Record delivery check
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                  {error}
                  {offer.actual.length > 0 && (
                    <DataTable
                      title="Delivery checks"
                      rows={offer.actual}
                      columns={[
                        { key: 'date', label: 'Date', value: (r) => r.date },
                        { key: 'quality', label: 'Quality (%)', value: (r) => r.quality },
                        {
                          key: 'value',
                          label: 'Revenue',
                          value: (r) => r.revenue,
                          render: (r) => money(r.revenue),
                        },
                        {
                          key: 'cost',
                          label: 'Cost',
                          value: (r) => r.cost,
                          render: (r) => money(r.cost),
                        },
                        { key: 'note', label: 'Evidence', value: (r) => r.note },
                      ]}
                    />
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
