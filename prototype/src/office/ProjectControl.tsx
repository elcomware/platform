import { HelpTip } from './HelpTip'
import { useState, useRef, useLayoutEffect, type ReactNode, type SubmitEvent } from 'react'
import {
  Activity,
  Archive,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  GitBranch,
  Gauge,
  Kanban,
  ListChecks,
  Rows3,
  ShieldAlert,
} from 'lucide-react'
import { DataTable } from './DataTable'
import { money, now, today, uid, type State, type Project, type PanelProps, type Task } from './model'
import {
  approvedBase,
  cyclic,
  days,
  initialBase,
  measures,
  openItems,
  planFor,
  points,
  scheduling,
  shift,
  type Baseline,
  type Cell,
  type Change,
  type Plan,
  type Risk,
} from './projectMeasures'
import './project-control.css'
export type { ControlState } from './projectMeasures'

const tabs = [
  'Plan & charter',
  'Gantt',
  'Forecast',
  'Risks & changes',
  'Control matrix',
  'Sprint review',
  'Handover',
] as const
const icons = [ClipboardList, CalendarDays, Gauge, ShieldAlert, Rows3, GitBranch, Archive]
type Tab = (typeof tabs)[number]
type Write = (msg: string, fn: (plan: Plan, draft: State, project: Project) => void) => Promise<boolean>
type Context = PanelProps & {
  plan: Plan
  project: Project
  tasks: Task[]
  baseline: Baseline
  can: boolean
  write: Write
  tab: (t: Tab) => void
}
const num = (f: FormData, key: string) => Number(f.get(key))
const txt = (f: FormData, key: string) => String(f.get(key) ?? '').trim()
const fmt = (date: string) =>
  new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
const role = (p: PanelProps) => p.state.members.find((m) => m.id === p.member)?.role
const person = (s: State, id: string) => s.members.find((m) => m.id === id)?.name ?? 'Unassigned'
function Owner({ state, id, label = 'Owner' }: { state: State; id: string; label?: string }) {
  return (
    <label>
      {label}
      <select name="owner" defaultValue={id} required>
        {state.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </label>
  )
}
function SaveForm({
  children,
  submit,
  button,
  readOnly = false,
}: {
  children: ReactNode
  submit: (f: FormData) => Promise<boolean | string>
  button: string
  readOnly?: boolean
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || readOnly) return
    const form = e.currentTarget,
      data = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const ok = await submit(data)
      if (ok === true) form.reset()
      else setError(typeof ok === 'string' ? ok : 'Please check your entries and try again.')
    } catch {
      setError('Could not save. Check your inputs and connection.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={save}>
      <fieldset className="suite-form" disabled={busy || readOnly}>
        {children}
        {!readOnly && (
          <div className="wide suite-row">
            <button type="submit" className="suite-btn primary">
              {busy ? 'Saving…' : button}
            </button>
            {error && (
              <p role="alert" className="pc-alert">
                {error}
              </p>
            )}
          </div>
        )}
      </fieldset>
    </form>
  )
}
function Box({ title, children, help }: { title: string; children: ReactNode; help?: string }) {
  return (
    <section className="suite-card pc-box">
      {help ? (
        <div className="suite-row">
          <h3>{title}</h3>
          <HelpTip label={title}>{help}</HelpTip>
        </div>
      ) : (
        <h3>{title}</h3>
      )}
      {children}
    </section>
  )
}
function Stat({
  label,
  value,
  hint,
  help,
}: {
  label: string
  value: ReactNode
  hint: string
  help: string
}) {
  return (
    <div>
      <small>
        {label} <HelpTip label={label}>{help}</HelpTip>
      </small>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  )
}
function BaseFields({ base, locked = false }: { base: Baseline; locked?: boolean }) {
  return (
    <>
      <label>
        Start date
        <input
          required
          type="date"
          name="start"
          defaultValue={base.start}
          min="1900-01-01"
          max="2200-12-31"
        />
      </label>
      <label>
        Delivery target
        <input
          required
          type="date"
          name="finish"
          defaultValue={base.finish}
          min="1900-01-01"
          max="2200-12-31"
        />
      </label>
      <label>
        Cost ceiling · FCFA
        <input required type="number" name="budget" min={0} max={1e12} defaultValue={base.budget} />
      </label>
      <label>
        Labour cost per hour · FCFA
        <input required type="number" name="rate" min={1} max={1e7} defaultValue={base.rate} />
      </label>
      <label>
        Hours per point
        <input
          required
          type="number"
          name="hours"
          min={0.25}
          max={48}
          step={0.25}
          defaultValue={base.hours}
        />
      </label>
      <label>
        Team hours per calendar day
        <input required type="number" name="daily" min={1} max={500} defaultValue={base.daily} />
      </label>
      <label>
        Review effort · % of build hours
        <input required type="number" name="review" min={0} max={100} defaultValue={base.review} />
      </label>
      <label>
        Acceptance target · % passed
        <input required type="number" name="quality" min={1} max={100} defaultValue={base.quality} />
      </label>
      {locked && (
        <small className="wide">
          The original plan is preserved. Record scope, budget or delivery changes in Risks &amp;
          changes.
        </small>
      )}
    </>
  )
}
function Charter(c: Context) {
  const { project, baseline, plan, can, state, write } = c
  const base = plan.baseline ?? baseline
  const quote =
    project.leadId && state.quotes.find((q) => q.status === 'Accepted' && q.leadId === project.leadId)
  return (
    <>
      <div className="pc-charter">
        <div className="pc-log">
          <Box title="Project charter">
            <p>{project.description || 'Add the project brief in the overview.'}</p>
            <div className="suite-head">
              <span>Accountable lead</span>
              <b>{person(state, project.owner)}</b>
            </div>
            <div className="suite-head">
              <span>Project due date</span>
              <b>{project.due || 'Unscheduled'}</b>
            </div>
            {quote && (
              <div>
                <p>Approved proposal · {money(quote.items.reduce((n, i) => n + i.qty * i.price, 0))}</p>
                {quote.items.map((item, i) => (
                  <small key={i}>
                    {item.qty} × {item.label}
                  </small>
                ))}
              </div>
            )}
            <small>
              {plan.baseline
                ? 'Baseline signed on ' + base.approved.slice(0, 10)
                : 'Planning assumptions are editable. The suggested cost uses task points and a sample labour rate. Set your own internal ceiling before saving.'}
            </small>
          </Box>
          <details className="pc-sequence suite-card">
            <summary>Delivery sequence</summary>
            {[
              ['Plan & charter', base.approved ? 'Baseline recorded' : 'Agree the scope and target'],
              ['Gantt', c.tasks.length + ' tasks · ' + plan.milestones.length + ' milestones'],
              ['Forecast', plan.checks.length + ' delivery logs'],
              [
                'Risks & changes',
                plan.risks.filter((r) => r.status === 'Open').length + ' open risks or issues',
              ],
              [
                'Handover',
                plan.closure
                  ? 'Signed by ' + plan.closure.recipient
                  : project.versions.filter((v) => v.status === 'Approved').length +
                    ' approved versions',
              ],
            ].map(([t, detail]) => (
              <button key={t} className="pc-link" onClick={() => c.tab(t as Tab)}>
                <b>{t}</b>
                <small>{detail}</small>
                <ArrowRight size={15} />
              </button>
            ))}
          </details>
        </div>
        <Box title={base.approved ? 'Original baseline' : 'Set the delivery baseline'}>
          <SaveForm
            key={base.approved}
            readOnly={!can || !!base.approved}
            button="Save baseline"
            submit={async (f) => {
              if (txt(f, 'start') > txt(f, 'finish')) return 'Delivery must be on or after the start.'
              if (!txt(f, 'acceptance') || !txt(f, 'outcome') || !txt(f, 'sponsor'))
                return 'Enter a sponsor, outcome and acceptance criteria.'
              return write('Baseline recorded and project date aligned', (p, _s, project) => {
                p.baseline = {
                  start: txt(f, 'start'),
                  finish: txt(f, 'finish'),
                  budget: num(f, 'budget'),
                  rate: num(f, 'rate'),
                  hours: num(f, 'hours'),
                  daily: num(f, 'daily'),
                  review: num(f, 'review'),
                  quality: num(f, 'quality'),
                  sponsor: txt(f, 'sponsor'),
                  outcome: txt(f, 'outcome'),
                  acceptance: txt(f, 'acceptance'),
                  approved: now(),
                }
                project.due = p.baseline.finish
              })
            }}
          >
            <label className="wide">
              Sponsor or decision maker
              <input required name="sponsor" maxLength={150} defaultValue={base.sponsor} />
            </label>
            <label>
              Outcome
              <textarea required name="outcome" maxLength={3000} defaultValue={base.outcome} rows={3} />
            </label>
            <label>
              Acceptance criteria
              <textarea
                name="acceptance"
                required
                maxLength={1600}
                defaultValue={base.acceptance}
                rows={3}
                placeholder="What will the client test before signing off?"
              />
            </label>
            <BaseFields base={base} locked={!!base.approved} />
          </SaveForm>
        </Box>
      </div>
    </>
  )
}
function ViewOptions({
  current,
  items,
  choose,
  label,
}: {
  current: string
  items: string[]
  choose: (name: string) => void
  label: string
}) {
  return (
    <div className="pc-options" role="group" aria-label={label}>
      {items.map((item) => (
        <button type="button" key={item} aria-pressed={current === item} onClick={() => choose(item)}>
          {item}
        </button>
      ))}
    </div>
  )
}

function Gantt(c: Context) {
  const { tasks, project, plan, baseline: base, can, write, go, state } = c
  const [selected, setSelected] = useState('')
  const [sprint, setSprint] = useState('*')
  const [view, setView] = useState('Timeline')
  const [zoom, setZoom] = useState('Fit')
  const scroll = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(700)
  const work = scheduling(tasks, plan, base, today())
  const subset = work.filter((t) => sprint === '*' || t.sprint === sprint)
  const active = subset.find((t) => t.id === selected)
  useLayoutEffect(() => {
    const node = scroll.current
    if (!node) return
    const update = () => setAvailable(node.clientWidth)
    const observer = new ResizeObserver(update)
    observer.observe(node)
    update()
    return () => observer.disconnect()
  }, [view])
  useLayoutEffect(() => {
    if (!selected || view !== 'Timeline') return
    const bar = scroll.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (bar && scroll.current) {
      const top = bar.offsetTop,
        scroller = scroll.current
      if (top - 40 < scroller.scrollTop || top + 40 > scroller.scrollTop + scroller.clientHeight)
        scroller.scrollTop = Math.max(0, top - 80)
    }
    if (panel.current && panel.current.getBoundingClientRect().top > window.innerHeight - 210)
      panel.current.scrollIntoView({ block: 'nearest' })
  }, [selected, view])
  const all = [
    base.start,
    base.finish,
    ...subset.flatMap((t) => [t.start, t.end]),
    ...plan.milestones.map((m) => m.due),
  ].sort()
  const min = all[0],
    max = all[all.length - 1],
    span = days(min, max) + 1
  const x = (d: string) => (days(min, d) / span) * 100
  const rows = [
    ...subset.map((t) => ({ ...t, milestone: false })),
    ...plan.milestones.map((m) => ({
      id: m.id,
      start: m.due,
      end: m.due,
      predecessor: '',
      title: m.name,
      status: m.done ? 'Done' : 'Milestone',
      warnings: [] as string[],
      milestone: true,
    })),
  ]
  const labelWidth = available < 430 ? 112 : available < 680 ? 152 : 194
  const chartWidth = Math.max(
    248,
    available - labelWidth,
    zoom === 'Fit' ? 0 : Math.min(3800, span * (zoom === 'Days' ? 88 : 18)),
  )
  const ticks = Math.max(1, Math.min(span, Math.floor(chartWidth / 84)))
  const height = 38
  const links = rows.flatMap((r, i) => {
    const p = rows.findIndex((t) => r.predecessor === t.id)
    if (p === -1) return []
    return [
      {
        i,
        p,
        from: ((x(rows[p].end) + 100 / span) * chartWidth) / 100,
        to: (x(r.start) * chartWidth) / 100,
      },
    ]
  })
  return (
    <>
      <div className="suite-head pc-bar-tools">
        <ViewOptions
          label="Schedule view"
          items={['Timeline', 'Register', 'Milestones']}
          current={view}
          choose={setView}
        />
        {view !== 'Milestones' && (
          <div className="suite-row">
            {view === 'Timeline' && (
              <ViewOptions
                label="Timeline scale"
                items={['Fit', 'Weeks', 'Days']}
                current={zoom}
                choose={setZoom}
              />
            )}
            <select
              aria-label="Schedule scope"
              value={sprint}
              onChange={(e) => {
                setSprint(e.target.value)
                setSelected('')
              }}
            >
              <option value="*">All sprints</option>
              {Array.from(new Set(tasks.map((t) => t.sprint))).map((t) => (
                <option key={t} value={t}>
                  {t || 'Unscheduled'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {view === 'Timeline' && (
        <div className="pc-gantt" data-inspect={!!active}>
          <div className="suite-card pc-schedule">
            <div className="suite-head">
              <div className="suite-row">
                <h3>Gantt schedule</h3>
                <HelpTip label="Gantt schedule">
                  Select a row to inspect its dates. Lines connect each predecessor to the next task. A
                  late predecessor shifts the start to the following day. Task points and daily capacity
                  determine effort. Missing due dates use the project target.
                </HelpTip>
              </div>
              <small>
                {fmt(min)} – {fmt(max)} · {span} days · {subset.filter((t) => t.warnings.length).length}{' '}
                to review
              </small>
            </div>
            <div
              className="pc-scroll"
              ref={scroll}
              role="region"
              aria-label="Project Gantt"
              tabIndex={0}
            >
              <div
                className="pc-sheet"
                style={
                  {
                    width: chartWidth + labelWidth,
                    '--label-width': labelWidth + 'px',
                    '--track-height': height + 'px',
                  } as React.CSSProperties
                }
              >
                <div className="pc-ticks">
                  <b>Task or milestone</b>
                  <div>
                    {Array.from({ length: ticks }, (_, i) => (
                      <span key={i} style={{ left: (100 * i) / ticks + '%' }}>
                        {fmt(shift(min, Math.floor((span * i) / ticks)))}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pc-axis" style={{ width: chartWidth }}>
                  {Array.from({ length: ticks }, (_, i) => (
                    <i key={i} style={{ left: (100 * i) / ticks + '%' }} />
                  ))}
                  {today() >= min && today() <= max && (
                    <i className="pc-today" style={{ left: x(today()) + '%' }} title="Today" />
                  )}
                  <svg aria-hidden="true" width={chartWidth} height={rows.length * height}>
                    {links.map(({ i, p, from, to }) => (
                      <path
                        key={i}
                        d={`M${from} ${p * height + height / 2}h5V${i * height + 5}H${to + 2}v14`}
                        fill="none"
                        stroke={to < from ? '#c57458' : 'var(--quiet)'}
                        strokeWidth="1.5"
                      />
                    ))}
                  </svg>
                </div>
                {rows.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    className="pc-track"
                    aria-pressed={t.id === active?.id}
                    aria-label={t.milestone ? 'Review milestone ' + t.title : t.title}
                    onClick={() => (t.milestone ? setView('Milestones') : setSelected(t.id))}
                    title={t.title + ' · ' + t.start + ' to ' + t.end}
                  >
                    <span>
                      {t.milestone ? '◆ ' : ''}
                      {t.title}
                    </span>
                    <span>
                      <i
                        data-state={t.status}
                        className={
                          t.milestone ? 'pc-diamond' : t.warnings.length ? 'pc-bar pc-warn' : 'pc-bar'
                        }
                        style={{
                          left: x(t.start) + '%',
                          width: t.milestone
                            ? undefined
                            : Math.max(0.6, ((days(t.start, t.end) + 1) / span) * 100) + '%',
                        }}
                      />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {!rows.length && <p>Add a task on the sprint board or create your first milestone.</p>}
            <div className="pc-keys">
              <small>
                <i />
                Scheduled
              </small>
              <small>
                <i />
                Complete
              </small>
              <small>
                <i />
                Check dates
              </small>
              <small>◆ Milestone</small>
              <small>┄ Today</small>
            </div>
          </div>
          {active && (
            <div ref={panel} className="suite-card pc-inspector">
              <div className="suite-head">
                <small>Task schedule</small>
                <button
                  className="suite-btn"
                  type="button"
                  onClick={() => {
                    setSelected('')
                    scroll.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
                  }}
                >
                  Close
                </button>
              </div>
              <h3>{active.title}</h3>
              <SaveForm
                key={active.id + active.start + active.end + active.predecessor}
                readOnly={!can}
                button="Save schedule"
                submit={async (f) => {
                  const start = txt(f, 'start'),
                    end = txt(f, 'end'),
                    pred = txt(f, 'pred')
                  if (start > end) return 'Choose a finish on or after the start.'
                  if (cyclic(plan.schedule, active.id, pred))
                    return 'These tasks would depend on each other. Choose another predecessor.'
                  return write('Task schedule and dependency saved', (p, d) => {
                    p.schedule = p.schedule
                      .filter((x) => x.id !== active.id)
                      .concat({ id: active.id, start, predecessor: pred })
                    d.tasks.find((t) => t.id === active.id)!.due = end
                  })
                }}
              >
                <label>
                  Task start
                  <input type="date" name="start" defaultValue={active.start} required />
                </label>
                <label>
                  Task finish
                  <input type="date" name="end" defaultValue={active.end} required />
                </label>
                <label>
                  Predecessor
                  <select name="pred" defaultValue={active.predecessor}>
                    <option value="">None</option>
                    {work
                      .filter((t) => t.id !== active.id)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </label>
                <div>
                  <small>
                    {active.span} days estimated · {person(state, active.assignee)}
                  </small>
                  <p className="pc-alert">{active.warnings.join(' · ')}</p>
                </div>
              </SaveForm>
              {can && (
                <button className="suite-btn" onClick={() => go('board', 'task-' + active.id)}>
                  Edit task on board
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {view === 'Register' && (
        <DataTable
          title="Schedule register"
          rows={subset}
          columns={[
            { key: 'task', label: 'Task', value: (t) => t.title },
            { key: 'person', label: 'Owner', value: (t) => person(state, t.assignee), filter: true },
            { key: 'status', label: 'Status', value: (t) => t.status, filter: true },
            { key: 'start', label: 'Start', value: (t) => t.start },
            { key: 'due', label: 'Due', value: (t) => t.due || 'Unset' },
            { key: 'expected', label: 'Projected finish', value: (t) => t.expected },
            { key: 'after', label: 'After', value: (t) => t.previous || '—' },
            { key: 'warning', label: 'Checks', value: (t) => t.warnings.join(' · ') || 'Clear' },
          ]}
          actions={(row) => [
            {
              label: 'Show on chart',
              run: () => {
                setSelected(row.id)
                setView('Timeline')
              },
            },
            ...(can ? [{ label: 'Edit task', run: () => go('board', 'task-' + row.id) }] : []),
          ]}
          bulk={
            can
              ? [
                  {
                    label: 'Assign to me',
                    run: (rows) => {
                      void write('Task owners updated', (_, d) => {
                        for (const task of d.tasks)
                          if (rows.some((r) => r.id === task.id)) task.assignee = c.member
                      })
                    },
                  },
                  {
                    label: 'Move into current sprint',
                    run: (rows) => {
                      void write('Tasks added to sprint', (_, d) => {
                        for (const task of d.tasks)
                          if (rows.some((r) => r.id === task.id)) task.sprint = project.sprint
                      })
                    },
                  },
                ]
              : []
          }
        />
      )}
      <div hidden={view !== 'Milestones'}>
        <Box title="Milestones">
          {can && (
            <SaveForm
              button="Add milestone"
              submit={async (f) =>
                txt(f, 'name')
                  ? write('Milestone added', (p) => {
                      p.milestones.push({
                        id: uid(),
                        name: txt(f, 'name'),
                        owner: txt(f, 'owner'),
                        due: txt(f, 'due'),
                        done: false,
                      })
                    })
                  : 'Enter a milestone.'
              }
            >
              <label>
                Milestone name
                <input required name="name" maxLength={150} />
              </label>
              <label>
                Milestone date
                <input required type="date" name="due" defaultValue={base.finish} />
              </label>
              <Owner state={state} id={project.owner} />
            </SaveForm>
          )}
          {plan.milestones.map((m) => (
            <div key={m.id} className="pc-line suite-head">
              <span>
                {m.name} · {m.due} · {person(state, m.owner)}
              </span>
              <button
                className="suite-btn"
                disabled={!can}
                aria-pressed={m.done}
                onClick={() =>
                  void write('Milestone updated', (p) => {
                    p.milestones.find((k) => k.id === m.id)!.done = !m.done
                  })
                }
              >
                {m.done ? 'Completed' : 'Mark complete'}
              </button>
            </div>
          ))}
        </Box>
      </div>
    </>
  )
}
function ValueBar({
  title,
  total,
  value,
  unit = '',
  caption,
}: {
  title: string
  total: number
  value: number
  unit?: string
  caption: string
}) {
  const per = total ? Math.round((100 * value) / total) : 0
  return (
    <div className="pc-value">
      <div className="suite-head">
        <span>{title}</span>
        <b>
          {Math.round(value).toLocaleString('en')} / {total.toLocaleString('en')} {unit}
        </b>
      </div>
      <div className="pc-meter">
        <i style={{ width: Math.min(100, per) + '%' }} data-over={value > total} />
      </div>
      <small>{caption}</small>
    </div>
  )
}
function Forecast(c: Context) {
  const { baseline: base, tasks, plan, write, can, state, member } = c
  const [page, setPage] = useState('Scenario')
  const [trial, setTrial] = useState(base)
  const initial = measures(tasks, plan, base, today()),
    sim = measures(tasks, plan, trial, today())
  const [change, setChange] = useState('')
  const [period, setPeriod] = useState<'Cost' | 'Quality'>('Cost')
  const historic = Array.from(new Set(plan.checks.map((k) => k.day)))
    .sort()
    .map((day) => {
      const entries = plan.checks.filter((k) => k.day <= day)
      const metrics = measures(tasks, { ...plan, checks: entries }, base, day)
      return { day, metric: period === 'Cost' ? metrics.actual : metrics.quality }
    })
  const max = period === 'Cost' ? Math.max(1, base.budget, ...historic.map((x) => x.metric ?? 0)) : 100
  const target = period === 'Cost' ? base.budget : base.quality
  const ratio = (n: number | null) => (n === null ? 'Not measured' : n.toFixed(2))
  const net = sim.estimatedCost - initial.estimatedCost
  const delta = days(initial.forecast, sim.forecast)
  const diff = (n: number) => (n > 0 ? '+' : '') + n
  const daysAvailable = Math.max(
    0,
    days(trial.start > today() ? trial.start : today(), trial.finish) + 1,
  )
  const maxBudget = Math.min(1e12, Math.max(base.budget * 2, initial.estimatedCost * 2, 100000))
  const logged = plan.checks.length > 0
  function slider(
    key: 'budget' | 'daily' | 'review' | 'hours',
    title: string,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) {
    return (
      <label className="pc-slider">
        <span className="suite-head">
          {title}
          <b>
            {trial[key].toLocaleString('en')} {unit}
          </b>
        </span>
        <input
          type="range"
          aria-label={title}
          value={trial[key]}
          min={min}
          max={max}
          step={step}
          onChange={(e) => setTrial({ ...trial, [key]: +e.target.value })}
        />
      </label>
    )
  }
  return (
    <>
      <ViewOptions
        label="Forecast view"
        items={['Scenario', 'Performance', 'Delivery log']}
        current={page}
        choose={setPage}
      />
      {page === 'Scenario' && (
        <>
          <div className="suite-grid">
            <Box
              title="Time, cost and quality"
              help="Adjust these assumptions to compare possible outcomes. The approved budget and deadline stay in place until a change request is approved."
            >
              {slider('budget', 'Cost ceiling', 0, maxBudget, 1, 'FCFA')}
              {slider('daily', 'Team capacity', 1, Math.max(40, base.daily), 1, 'h / day')}
              {slider('hours', 'Build time per point', 0.25, Math.max(10, base.hours), 0.25, 'hours')}
              {slider('review', 'Review allowance', 0, 100, 1, '%')}
              <label>
                Target finish
                <input
                  type="date"
                  value={trial.finish}
                  min={base.start}
                  max="2300-12-31"
                  onChange={(e) => {
                    if (e.target.validity.valid && e.target.value)
                      setTrial({ ...trial, finish: e.target.value })
                  }}
                />
              </label>
              <button className="suite-btn" onClick={() => setTrial(base)}>
                Reset scenario
              </button>
            </Box>
            <Box
              title="Scenario impact"
              help="Forecast cost includes logged costs and estimated remaining labour. Available time includes weekends. The maximum review allowance reflects the tighter of the budget and time limits."
            >
              <div role="status" className="pc-box">
                <ValueBar
                  title="Forecast cost"
                  total={trial.budget}
                  value={sim.estimatedCost}
                  unit="FCFA"
                  caption={
                    money(Math.abs(sim.remainingCost)) +
                    (sim.remainingCost < 0 ? ' over' : ' remaining') +
                    ' · ' +
                    diff(net) +
                    ' FCFA vs plan forecast'
                  }
                />
                <ValueBar
                  title="Delivery effort"
                  total={sim.capacity}
                  value={sim.required}
                  unit="h"
                  caption={
                    daysAvailable +
                    ' days available · forecast ' +
                    sim.forecast +
                    ' (' +
                    diff(delta) +
                    ' days vs plan forecast)'
                  }
                />
                <ValueBar
                  title="Review hours"
                  total={Math.max(0, Math.floor(Math.min(sim.affordable, sim.capacity) - sim.effort))}
                  value={sim.required - sim.effort}
                  unit="h"
                  caption={
                    sim.effort
                      ? 'Maximum review allowance within both limits is ' + sim.maxReview + '%.'
                      : 'Estimate outstanding work in points to test a review allowance.'
                  }
                />
                <p className={sim.remainingCost < 0 || sim.dayDelta > 0 ? 'pc-alert' : 'suite-muted'}>
                  {sim.dayDelta > 0
                    ? sim.dayDelta + ' days late. '
                    : Math.abs(sim.dayDelta) + ' days of schedule margin. '}
                  {sim.remainingCost < 0 ? 'Revise the cost ceiling or scope. ' : ''}
                  {sim.maxReview < trial.review && sim.effort > 0
                    ? 'Review time is constrained. Revisit the deadline or resources before reducing checks.'
                    : ''}
                </p>
              </div>
              {can && plan.baseline && (
                <button
                  className="suite-btn"
                  onClick={() =>
                    setChange(
                      'Review ' +
                        trial.review +
                        '% of build hours at ' +
                        trial.daily +
                        ' team hours/day and ' +
                        trial.hours +
                        ' h/point. Estimated cost ' +
                        money(sim.estimatedCost) +
                        '. Finish ' +
                        sim.forecast +
                        '.',
                    )
                  }
                >
                  Prepare change request
                </button>
              )}
            </Box>
          </div>
          {can && change && (
            <Box title="Propose a revised ceiling or deadline">
              <ChangeForm
                c={c}
                defaults={{
                  reason: change,
                  budget: trial.budget - base.budget,
                  days: days(base.finish, trial.finish),
                }}
                saved={() => {
                  setChange('')
                  c.tab('Risks & changes')
                }}
              />
              <small>
                Resource assumptions stay local. Approval updates the cost ceiling and target date only.
              </small>
            </Box>
          )}
        </>
      )}
      {page === 'Performance' && (
        <Box title="Delivery performance">
          <div className="suite-stats">
            <Stat
              label="Earned value"
              help="The budget multiplied by the share of work completed. If the project has no task points, the calculation uses task counts."
              value={money(initial.earned)}
              hint={initial.delivered + '% of task points complete'}
            />
            <Stat
              label="Cost index"
              help="Earned value divided by actual costs. Below 1 means the work completed so far cost more than planned."
              value={ratio(initial.cpi)}
              hint={'Spend · ' + (logged ? money(initial.actual) : 'No records')}
            />
            <Stat
              label="Schedule index"
              help="Earned value divided by planned value. A result below 1 means less work is complete than expected. Planned value spreads the budget evenly across calendar days."
              value={ratio(initial.spi)}
              hint={'Planned value · ' + money(initial.planned)}
            />
            <Stat
              label="Quality"
              help="The share of logged checks that passed. Changing the review allowance changes estimated effort, not the recorded results."
              value={initial.quality === null ? 'Untested' : initial.quality.toFixed(1) + '%'}
              hint={
                initial.passed + ' / ' + initial.tested + ' checks passed · target ' + base.quality + '%'
              }
            />
          </div>
        </Box>
      )}
      <div className="pc-log" hidden={page !== 'Delivery log'}>
        <Box title="Delivery log">
          {can && (
            <SaveForm
              button="Record delivery log"
              submit={async (f) => {
                if (!txt(f, 'title')) return 'Enter an activity.'
                if (num(f, 'passed') > num(f, 'tested')) return 'Passed checks cannot exceed checks run.'
                if (!num(f, 'actual') && !num(f, 'tested')) return 'Enter a cost or checks run.'
                return write('Delivery log recorded', (p) => {
                  p.checks.unshift({
                    id: uid(),
                    member,
                    title: txt(f, 'title'),
                    day: txt(f, 'day'),
                    actual: num(f, 'actual'),
                    tested: num(f, 'tested'),
                    passed: num(f, 'passed'),
                  })
                })
              }}
            >
              <label>
                Work or test run
                <input required name="title" maxLength={250} />
              </label>
              <label>
                Log date
                <input type="date" required name="day" max={today()} defaultValue={today()} />
              </label>
              <label>
                New cost · FCFA
                <input name="actual" type="number" min={0} max={1e12} defaultValue="0" required />
              </label>
              <div className="suite-grid">
                <label>
                  Checks run
                  <input type="number" name="tested" min="0" max="100000" defaultValue="0" required />
                </label>
                <label>
                  Checks passed
                  <input type="number" name="passed" min="0" max="100000" defaultValue="0" required />
                </label>
              </div>
            </SaveForm>
          )}
          {logged && (
            <>
              <div className="suite-head">
                <b>Cumulative results</b>
                <div className="suite-tabs">
                  {(['Cost', 'Quality'] as const).map((n) => (
                    <button key={n} aria-pressed={n === period} onClick={() => setPeriod(n)}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div
                className="pc-history"
                role="img"
                aria-label={period + ' by date with dashed target marker'}
              >
                {historic.map((item) => (
                  <div key={item.day}>
                    <b>
                      {item.metric === null
                        ? '—'
                        : period === 'Quality'
                          ? item.metric.toFixed(1) + '%'
                          : money(item.metric)}
                    </b>
                    <span>
                      <i style={{ height: (100 * (item.metric ?? 0)) / max + '%' }} />
                      <em style={{ bottom: (100 * target) / max + '%' }} />
                    </span>
                    <small>{fmt(item.day)}</small>
                  </div>
                ))}
              </div>
            </>
          )}
        </Box>
        <DataTable
          title="Actuals"
          rows={plan.checks}
          columns={[
            { key: 'day', label: 'Day', value: (r) => r.day },
            { key: 'title', label: 'Activity', value: (r) => r.title },
            { key: 'author', label: 'Recorded by', value: (r) => person(state, r.member), filter: true },
            { key: 'cost', label: 'Cost', value: (r) => r.actual, render: (r) => money(r.actual) },
            { key: 'tested', label: 'Checks', value: (r) => r.tested },
            { key: 'passed', label: 'Passed', value: (r) => r.passed },
          ]}
        />
      </div>
    </>
  )
}

function ChangeForm({
  c,
  defaults,
  saved,
}: {
  c: Context
  defaults?: { reason: string; budget: number; days: number }
  saved?: () => void
}) {
  return (
    <SaveForm
      button="Submit change"
      submit={async (f) => {
        if (!txt(f, 'reason')) return 'Explain the requested change.'
        if (
          c.baseline.budget + num(f, 'budget') < 0 ||
          days(c.baseline.start, c.baseline.finish) + num(f, 'days') < 0
        )
          return 'The revised budget or duration is too low.'
        const ok = await c.write('Change submitted for review', (p) => {
          p.changes.unshift({
            id: uid(),
            created: now(),
            author: c.member,
            reason: txt(f, 'reason'),
            budget: num(f, 'budget'),
            days: num(f, 'days'),
            decision: 'Pending',
            decided: '',
            by: '',
          })
        })
        if (ok) saved?.()
        return ok
      }}
    >
      <label className="wide">
        Scope change and reason
        <textarea name="reason" rows={2} required defaultValue={defaults?.reason} maxLength={1200} />
      </label>
      <label>
        Budget change · FCFA
        <input
          type="number"
          name="budget"
          min={-1e12}
          max={1e12}
          defaultValue={defaults?.budget ?? 0}
          required
        />
      </label>
      <label>
        Schedule change · days
        <input
          type="number"
          name="days"
          min={-3650}
          max={3650}
          defaultValue={defaults?.days ?? 0}
          required
        />
      </label>
    </SaveForm>
  )
}
function Register(c: Context) {
  const { plan, can, write, state, member, baseline, project } = c
  const [selected, setSelected] = useState('')
  const [page, setPage] = useState(
    plan.changes.some((r) => r.decision === 'Pending') ? 'Change requests' : 'Risk register',
  )
  const editing = plan.risks.find((r) => r.id === selected)
  function decide(change: Change, approve: boolean) {
    const date = shift(baseline.finish, change.days)
    const valid = date >= baseline.start && baseline.budget + change.budget >= 0
    if (approve && !valid) return
    void write(approve ? 'Change approved and plan revised' : 'Change declined', (p, _, project) => {
      const row = p.changes.find((i) => i.id === change.id)!
      row.decision = approve ? 'Approved' : 'Declined'
      row.by = member
      row.decided = now()
      if (approve) project.due = date
    })
  }
  return (
    <>
      <ViewOptions
        label="Risk and change view"
        items={['Risk register', 'Change requests']}
        current={page}
        choose={setPage}
      />
      <div className="pc-log" hidden={page !== 'Risk register'}>
        {can && (
          <Box title={editing ? 'Update response' : 'New risk or issue'}>
            <SaveForm
              key={selected}
              button={editing ? 'Save response' : 'Log risk or issue'}
              submit={async (f) => {
                if (!txt(f, 'title') || !txt(f, 'response')) return 'Give the risk and a response.'
                const issue = txt(f, 'type') === 'Issue'
                const risk: Risk = {
                  id: editing?.id ?? uid(),
                  issue,
                  title: txt(f, 'title'),
                  owner: txt(f, 'owner'),
                  chance: issue ? 5 : num(f, 'chance'),
                  impact: num(f, 'impact'),
                  response: txt(f, 'response'),
                  due: txt(f, 'due'),
                  status: txt(f, 'status') as Risk['status'],
                }
                const ok = await write('Risk register updated', (p) => {
                  p.risks = [risk, ...p.risks.filter((r) => r.id !== risk.id)]
                })
                if (ok) setSelected('')
                return ok
              }}
            >
              <label>
                Risk or issue
                <input name="title" required maxLength={220} defaultValue={editing?.title} />
              </label>
              <label>
                Type
                <select name="type" defaultValue={editing?.issue ? 'Issue' : 'Risk'}>
                  <option>Risk</option>
                  <option>Issue</option>
                </select>
              </label>
              <Owner state={state} id={editing?.owner || project.owner} />
              <label>
                Review date
                <input type="date" name="due" required defaultValue={editing?.due || today()} />
              </label>
              <label>
                Likelihood · 1–5
                <input
                  type="number"
                  name="chance"
                  min={1}
                  max={5}
                  required
                  defaultValue={editing?.chance ?? 3}
                />
              </label>
              <label>
                Impact · 1–5
                <input
                  type="number"
                  name="impact"
                  min={1}
                  max={5}
                  required
                  defaultValue={editing?.impact ?? 3}
                />
              </label>
              <label>
                Response and next step
                <textarea required name="response" maxLength={800} defaultValue={editing?.response} />
              </label>
              <label>
                Response status
                <select name="status" defaultValue={editing?.status ?? 'Open'}>
                  <option>Open</option>
                  <option>Mitigated</option>
                  <option>Closed</option>
                </select>
              </label>
            </SaveForm>
            {editing && (
              <button className="suite-btn" onClick={() => setSelected('')}>
                Cancel edit
              </button>
            )}
          </Box>
        )}
        <DataTable
          title="Risk & issue register"
          help="Exposure is likelihood multiplied by impact. An existing issue gets the maximum likelihood score. Resolve issues and reduce or close high risks before formal handover."
          rows={plan.risks}
          columns={[
            { key: 'title', label: 'Item', value: (t) => (t.issue ? 'Issue · ' : 'Risk · ') + t.title },
            { key: 'owner', label: 'Owner', value: (t) => person(state, t.owner), filter: true },
            { key: 'due', label: 'Review', value: (t) => t.due },
            { key: 'score', label: 'Exposure / 25', value: (t) => t.chance * t.impact },
            { key: 'status', label: 'Status', value: (t) => t.status, filter: true },
            { key: 'response', label: 'Response', value: (t) => t.response },
          ]}
          actions={
            can
              ? (r) => [
                  {
                    label: 'Edit response',
                    run: () => {
                      setSelected(r.id)
                      document.querySelector('.pc-tabs')?.scrollIntoView({ block: 'center' })
                    },
                  },
                ]
              : undefined
          }
        />
        <small>Unresolved issues and open risks scoring 15 or more block handover.</small>
      </div>
      <div className="pc-log" hidden={page !== 'Change requests'}>
        <Box title="Change control">
          <small>
            {plan.baseline
              ? 'Approved changes adjust the cost ceiling and project due date. Negative numbers reduce the allowance.'
              : 'Record the original baseline in Plan & charter before requesting a change.'}
          </small>
          {plan.baseline && can && <ChangeForm c={c} />}
        </Box>
        {plan.changes.map((change) => (
          <Box key={change.id} title={change.decision + ' · ' + change.created.slice(0, 10)}>
            <p>{change.reason}</p>
            <div className="suite-head">
              <small>Requested by {person(state, change.author)}</small>
              <b>
                {money(change.budget)} · {change.days} days
              </b>
            </div>
            {change.decision === 'Pending' ? (
              can && (
                <>
                  <small>
                    After approval · {money(baseline.budget + change.budget)} ·{' '}
                    {shift(baseline.finish, change.days)}
                  </small>
                  <div className="suite-row">
                    <button
                      className="suite-btn primary"
                      disabled={
                        days(baseline.start, baseline.finish) + change.days < 0 ||
                        baseline.budget + change.budget < 0
                      }
                      onClick={() => decide(change, true)}
                    >
                      Approve change
                    </button>
                    <button className="suite-btn" onClick={() => decide(change, false)}>
                      Decline change
                    </button>
                  </div>
                </>
              )
            ) : (
              <small>
                {person(state, change.by)} · {change.decided.slice(0, 10)}
              </small>
            )}
          </Box>
        ))}
      </div>
    </>
  )
}

// Original project prompts organised by the five traditional process groups.
// These are our delivery checks, not an official catalogue of PMI processes.
const groups = ['Initiating', 'Planning', 'Executing', 'Monitoring & controlling', 'Closing']
const domains = [
  [
    'Integration',
    'Name a sponsor',
    'Agree the charter',
    'Coordinate work',
    'Decide a change',
    'Archive decisions',
  ],
  [
    'Scope',
    'Capture the need',
    'Define exclusions',
    'Build each output',
    'Validate the result',
    'Collect acceptance',
  ],
  ['Schedule', 'Set a target', 'Link tasks', 'Run the sprint', 'Check slippage', 'Record actual dates'],
  ['Cost', 'Set a ceiling', 'Estimate effort', 'Log expenditure', 'Review variance', 'Settle accounts'],
  ['Quality', 'Agree success', 'Choose tests', 'Run checks', 'Correct defects', 'File test results'],
  [
    'Resources',
    'Identify leads',
    'Plan capacity',
    'Assign work',
    'Resolve overload',
    'Release resources',
  ],
  [
    'Communications',
    'Identify languages',
    'Set update rhythm',
    'Share progress',
    'Check understanding',
    'Send closeout note',
  ],
  [
    'Risk',
    'List constraints',
    'Prioritise threats',
    'Act on triggers',
    'Review exposure',
    'Transfer residual risk',
  ],
  [
    'Procurement',
    'Check suppliers',
    'Specify purchases',
    'Place orders',
    'Inspect deliveries',
    'Close supplier files',
  ],
  [
    'Stakeholders',
    'Map interests',
    'Arrange reviews',
    'Consult users',
    'Resolve objections',
    'Confirm ownership',
  ],
]
function Matrix({ state, project, plan, member, can, write }: Context) {
  const [key, setKey] = useState('0-0')
  const [row, col] = key.split('-').map(Number)
  const cell = plan.cells.find((c) => c.id === key)
  const complete = plan.cells.filter((x) => x.state === 'Verified').length
  return (
    <>
      <Box
        title="Project controls by process group"
        help="Choose the checks relevant to this project. Each row covers one knowledge area. The five process groups can overlap or repeat. Elcomware defines the checks."
      >
        <div className="suite-row">
          <span className="suite-pill">{complete} verified</span>
          <span>{plan.cells.length} reviewed of 50</span>
          <span>{plan.cells.filter((x) => x.state === 'In progress').length} in progress</span>
        </div>
        <div className="pc-scroll" role="region" tabIndex={0} aria-label="Process group matrix">
          <table className="pc-matrix">
            <thead>
              <tr>
                <th scope="col">Knowledge area</th>
                {groups.map((s) => (
                  <th key={s} scope="col">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {domains.map(([area, ...labels], i) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  {labels.map((name, j) => {
                    const id = i + '-' + j,
                      current = plan.cells.find((c) => c.id === id)
                    return (
                      <td key={id}>
                        <button
                          aria-pressed={key === id}
                          onClick={() => {
                            setKey(id)
                            document.getElementById('pc-record')?.scrollIntoView({ block: 'center' })
                          }}
                          data-status={current?.state}
                        >
                          {name}
                          <small>{current?.state ?? 'Unreviewed'}</small>
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Method reference ·{' '}
          <a
            href="https://www.pmi.org/learning/library/managing-global-project-risk-5909"
            target="_blank"
            rel="noreferrer"
          >
            PMI on managing projects across process groups
          </a>
        </small>
      </Box>
      <div id="pc-record">
        <Box title={domains[row][0] + ' / ' + groups[col] + ' · ' + domains[row][col + 1]}>
          <SaveForm
            key={key + (cell?.at || '')}
            readOnly={!can}
            button="Save control"
            submit={async (f) => {
              if (!txt(f, 'evidence')) return 'Record the evidence, next step or reason for exclusion.'
              const next: Cell = {
                id: key,
                owner: txt(f, 'owner'),
                state: txt(f, 'state') as Cell['state'],
                evidence: txt(f, 'evidence'),
                at: now(),
                by: member,
              }
              return write('Project control updated', (p) => {
                p.cells = [next, ...p.cells.filter((c) => c.id !== key)]
              })
            }}
          >
            <Owner state={state} id={cell?.owner || project.owner} />
            <label>
              Control status
              <select name="state" defaultValue={cell?.state ?? 'Planned'}>
                <option>Planned</option>
                <option>In progress</option>
                <option>Verified</option>
                <option>Not applicable</option>
              </select>
            </label>
            <label className="wide">
              Evidence or decision
              <textarea
                name="evidence"
                required
                maxLength={1200}
                rows={3}
                defaultValue={cell?.evidence}
              />
            </label>
            {cell && (
              <small className="wide">
                Updated by {person(state, cell.by)} · {cell.at.slice(0, 10)}
              </small>
            )}
          </SaveForm>
        </Box>
      </div>
    </>
  )
}
function ReviewSprint(c: Context) {
  const { tasks, project, write, plan, can } = c
  const [reviewing, setReviewing] = useState(false)
  const current = tasks.filter((t) => project.sprint && t.sprint === project.sprint)
  const complete = current.filter((t) => t.status === 'Done')
  const blocked = current.filter((t) => t.blocked && t.status !== 'Done')
  const committed = points(current),
    completed = points(complete)
  return (
    <>
      <Box title={project.sprint || 'No active sprint'}>
        <p>{project.sprintGoal || 'Define a sprint goal and assign work from the board.'}</p>
        <ValueBar
          title="Sprint progress"
          total={committed}
          value={completed}
          unit="points"
          caption={
            complete.length + ' of ' + current.length + ' tasks done · ' + blocked.length + ' blocked'
          }
        />
        {blocked.map((t) => (
          <p key={t.id}>
            {t.title} · {t.blocked}
          </p>
        ))}
        {can && (
          <div className="suite-row">
            <button className="suite-btn" onClick={() => c.go('board', project.id)}>
              Plan on board
            </button>
            {current.length > 0 && (
              <button className="suite-btn primary" onClick={() => setReviewing(!reviewing)}>
                {reviewing ? 'Cancel review' : 'Close sprint'}
              </button>
            )}
          </div>
        )}
      </Box>
      {can && reviewing && current.length > 0 && (
        <Box title="Retrospective and next sprint">
          <SaveForm
            button="Close and start next sprint"
            submit={async (f) => {
              const name = txt(f, 'name')
              if (!name || !txt(f, 'goal') || !txt(f, 'learn') || !txt(f, 'action'))
                return 'Please complete each field.'
              if (
                [...tasks.map((t) => t.sprint), ...plan.retrospectives.map((r) => r.name)].some(
                  (n) => n.toLowerCase() === name.toLowerCase(),
                )
              )
                return 'Give the next sprint a new name.'
              const saved = await write('Sprint review saved and next sprint opened', (p, d, pr) => {
                p.retrospectives.unshift({
                  id: uid(),
                  name: project.sprint,
                  goal: project.sprintGoal,
                  at: now(),
                  committed,
                  completed,
                  learn: txt(f, 'learn'),
                  action: txt(f, 'action'),
                })
                for (const task of d.tasks)
                  if (task.projectId === pr.id && task.sprint === pr.sprint && task.status !== 'Done') {
                    task.sprint = f.has('move') ? name : ''
                    if (!f.has('move')) task.status = 'Backlog'
                  }
                pr.sprint = name
                pr.sprintGoal = txt(f, 'goal')
              })
              if (saved) setReviewing(false)
              return saved
            }}
          >
            <label>
              What did we learn?
              <textarea name="learn" required maxLength={900} />
            </label>
            <label>
              Next improvement
              <textarea name="action" required maxLength={900} />
            </label>
            <label>
              Next sprint name
              <input name="name" required maxLength={80} />
            </label>
            <label>
              Next sprint goal
              <input name="goal" required maxLength={180} />
            </label>
            <label className="wide pc-tick">
              <input type="checkbox" name="move" defaultChecked />
              Carry {current.length - complete.length} unfinished tasks into the new sprint. Clear to
              return them to the backlog.
            </label>
          </SaveForm>
        </Box>
      )}
      <DataTable
        title="Sprint history"
        rows={plan.retrospectives}
        columns={[
          { key: 'sprint', label: 'Sprint', value: (t) => t.name },
          { key: 'day', label: 'Closed', value: (t) => t.at.slice(0, 10) },
          { key: 'goal', label: 'Goal', value: (t) => t.goal },
          {
            key: 'completed',
            label: 'Delivered',
            value: (t) => t.completed,
            render: (t) => t.completed + ' / ' + t.committed + ' pts',
          },
          { key: 'learn', label: 'Lessons', value: (t) => t.learn },
          { key: 'action', label: 'Improvement', value: (t) => t.action },
        ]}
      />
    </>
  )
}
function Handover(c: Context) {
  const { plan, project, tasks, write, member, can, state } = c
  const open = openItems(project, tasks, plan)
  return (
    <Box title={plan.closure ? 'Handover record' : 'Readiness for handover'}>
      <p>{plan.baseline?.acceptance || 'Set the acceptance criteria in the project charter.'}</p>
      {project.versions.map((v) => (
        <div className="pc-line suite-head" key={v.id}>
          <span>{v.title}</span>
          <b>{v.shared ? v.status : 'Internal draft'}</b>
        </div>
      ))}
      {plan.closure ? (
        <>
          <p>
            Completed {plan.closure.date} by {person(state, plan.closure.by)} · received by{' '}
            {plan.closure.recipient}
          </p>
          <p>{plan.closure.handover}</p>
          <p>Lessons · {plan.closure.lessons}</p>
        </>
      ) : (
        <>
          {open.length ? (
            <>
              <b>Outstanding checks</b>
              {open.map((issue) => (
                <span className="suite-row" key={issue}>
                  <ListChecks size={16} />
                  {issue}
                </span>
              ))}
            </>
          ) : (
            <span className="suite-row">
              <Check size={18} />
              Ready for final sign-off
            </span>
          )}
          {can && (
            <SaveForm
              readOnly={!!open.length}
              button="Confirm project handover"
              submit={async (f) => {
                if (open.length || !txt(f, 'recipient') || !txt(f, 'handover') || !txt(f, 'lessons'))
                  return 'Complete the checks and enter handover details.'
                return write('Handover recorded and project completed', (p, _, pr) => {
                  p.closure = {
                    date: today(),
                    by: member,
                    recipient: txt(f, 'recipient'),
                    handover: txt(f, 'handover'),
                    lessons: txt(f, 'lessons'),
                  }
                  pr.stage = 'Complete'
                })
              }}
            >
              <label className="wide">
                Recipient and sign-off reference
                <input name="recipient" required maxLength={200} />
              </label>
              <label>
                Delivered items and support owner
                <textarea name="handover" required maxLength={1200} rows={3} />
              </label>
              <label>
                Lessons and follow-up
                <textarea name="lessons" required maxLength={1200} rows={3} />
              </label>
            </SaveForm>
          )}
        </>
      )}
      <div className="suite-row">
        <button className="suite-btn" onClick={() => c.go('projects', project.id)}>
          Project overview
        </button>
        <button className="suite-btn" onClick={() => window.print()}>
          Print handover record
        </button>
      </div>
    </Box>
  )
}
function ProjectDesk(props: PanelProps & { project: Project }) {
  const { state, go, update, project } = props
  const plan = planFor(state, project.id)
  const [active, tab] = useState<Tab>('Plan & charter')
  const [summary, setSummary] = useState(false)
  const tasks = state.tasks.filter((t) => t.projectId === project.id)
  const baseline = approvedBase(plan, initialBase(project, tasks, today()))
  const manager = ['Executive Director', 'Technology Officer', 'Operations Officer'].includes(
    role(props) ?? '',
  )
  const can = manager && project.stage !== 'Complete'
  const write: Write = async (msg, fn) => {
    if (!can) return false
    return update((d) => {
      const pr = d.projects.find((t) => t.id === project.id)!
      const record = planFor(d, pr.id)
      fn(record, d, pr)
      d.controls = { plans: [record, ...(d.controls?.plans || []).filter((t) => t.id !== pr.id)] }
    }, msg)
  }
  const c: Context = { ...props, plan, baseline, tasks, can, write, tab }
  const metric = measures(tasks, plan, baseline, today())
  const Screen = [Charter, Gantt, Forecast, Register, Matrix, ReviewSprint, Handover][
    tabs.indexOf(active)
  ]
  return (
    <div className="suite pc">
      <div className="suite-head pc-heading">
        <div className="pc-title">
          <h2>{project.name}</h2>
          <select
            aria-label="Control project"
            title={project.name}
            value={project.id}
            onChange={(e) => go('control', e.target.value)}
          >
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <small>
            {project.client} · {project.stage}
            {!can ? ' · Read only' : ''} · {metric.delivered}% delivered
          </small>
        </div>
        <div className="suite-row">
          <button className="suite-btn" aria-expanded={summary} onClick={() => setSummary(!summary)}>
            <Activity size={16} />
            Metrics
          </button>
          <button className="suite-btn" onClick={() => go('projects', project.id)}>
            Overview
          </button>
          {manager && (
            <button className="suite-btn" onClick={() => go('board', project.id)}>
              <Kanban size={16} /> Sprint board
            </button>
          )}
        </div>
      </div>
      {summary && (
        <>
          <div className="suite-stats">
            <Stat
              label="Work delivered"
              help="Completed points divided by all task points. If there are no points, this uses the share of tasks completed."
              value={metric.delivered + '%'}
              hint={
                tasks.filter((t) => t.status === 'Done').length +
                ' of ' +
                tasks.length +
                ' tasks complete'
              }
            />
            <Stat
              label="Forecast finish"
              help="For open work, take the later of the scheduled finish and the day the team has enough hours to finish. This estimate includes weekends. Handover fixes the actual finish date."
              value={metric.forecast}
              hint={
                metric.dayDelta > 0
                  ? metric.dayDelta + ' days late'
                  : Math.abs(metric.dayDelta) + ' days of margin'
              }
            />
            <Stat
              label="Forecast cost"
              help="Add recorded costs to remaining labour. Labour is open points multiplied by hours per point, adjusted for review time and multiplied by the hourly rate. Tasks with no points add no estimated labour."
              value={money(metric.estimatedCost)}
              hint={
                plan.baseline
                  ? money(Math.abs(metric.remainingCost)) +
                    (metric.remainingCost < 0 ? ' over' : ' remaining')
                  : 'Assumptions pending approval'
              }
            />
            <Stat
              label="Checks passed"
              help="Passed checks divided by all tests recorded in the delivery log. Compare this percentage with the agreed target."
              value={metric.quality === null ? 'Untested' : metric.quality.toFixed(1) + '%'}
              hint={metric.passed + ' / ' + metric.tested + ' · target ' + baseline.quality + '%'}
            />
          </div>
          <div className="suite-head">
            <span className="suite-row">
              <Activity size={16} />
              {!plan.baseline
                ? 'Provisional estimates'
                : project.due !== baseline.finish
                  ? 'Delivery date differs from baseline'
                  : 'Baseline active'}{' '}
              · {plan.risks.filter((r) => r.status === 'Open').length} open risks or issues
            </span>
          </div>
        </>
      )}
      <div className="suite-tabs pc-tabs">
        {tabs.map((t, i) => {
          const Icon = icons[i]
          return (
            <button key={t} aria-pressed={active === t} onClick={() => tab(t)}>
              <Icon size={16} />
              {t}
            </button>
          )
        })}
      </div>
      <Screen {...c} />
    </div>
  )
}
export function ProjectControl(props: PanelProps) {
  const project = props.id
    ? props.state.projects.find((p) => p.id === props.id)
    : props.state.projects[0]
  if (!project)
    return (
      <div className="suite suite-card">
        <h2>No project selected</h2>
        <button className="suite-btn" onClick={() => props.go('projects')}>
          Browse projects
        </button>
      </div>
    )
  return <ProjectDesk key={project.id + '-' + props.member} {...props} project={project} />
}
