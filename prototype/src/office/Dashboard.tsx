import { useId, useState } from 'react'
import {
  CalendarDays,
  CalendarRange,
  ChartColumn,
  ChartSpline,
  ListTree,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileChartColumn,
  FileText,
  FolderClosed,
  FolderKanban,
  Kanban,
  ListChecks,
  Plus,
  UsersRound,
  CircleAlert,
  type LucideIcon,
} from 'lucide-react'
import { DashboardGrid, DashboardSwitch } from './dashboard-layout'
import { HelpTip } from './HelpTip'
import { EditForm } from './Delivery'
import { type PanelProps, type Task, type Project, today } from './model'

const formatDay = (
  date: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
) =>
  date
    ? new Date(date + 'T12:00:00Z').toLocaleDateString(
        document.documentElement.dataset.region || 'en-GB',
        { ...opts, timeZone: 'UTC' },
      )
    : 'No date'
const shift = (date: string, n: number) =>
  new Date(Date.parse(date + 'T00:00Z') + 86400000 * n).toISOString().slice(0, 10)
const ratio = (x: number, n: number) => (n ? Math.round((x / n) * 100) : 0)
const points = (tasks: Task[]) => tasks.reduce((n, x) => n + x.points, 0)
const complete = (t: Task) => t.status === 'Done'
const started = (t: Task) => !['Backlog', 'To do'].includes(t.status)
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
const done = (tasks: Task[]) => tasks.filter(complete).length
type Editor = { mode: 'task'; project: Project; task?: Task } | { mode: 'project' }
type Metric = [string, number, number, string, LucideIcon, string]

function Meter({ value }: { value: number }) {
  return (
    <span className="db-meter" aria-hidden="true">
      <span style={{ width: value + '%' }} />
    </span>
  )
}

function Totals({ state, member }: PanelProps) {
  const { leads, projects, quotes, tasks } = state
  const open = leads.filter((l) => !['Lost', 'Won'].includes(l.stage))
  const active = projects.filter((p) => p.stage !== 'Complete')
  const mine = tasks.filter((t) => t.assignee === member)
  const metrics: Metric[] = [
    ['Open leads', open.length, leads.length, 'enquiries', UsersRound, 'crm'],
    ['Active projects', active.length, projects.length, 'projects', FolderKanban, 'projects'],
    [
      'For approval',
      quotes.filter((q) => q.status === 'Shared').length,
      quotes.length,
      'proposals',
      FileText,
      'proposals',
    ],
    ['My open tasks', mine.length - done(mine), mine.length, 'assigned tasks', ListChecks, 'mine'],
  ]
  return (
    <div className="db-totals">
      {metrics.map(([name, n, total, kind, Icon, hash]) => (
        <a key={hash} href={'#' + hash} className="db-box" title={n + ' of ' + total + ' ' + kind}>
          <span>
            {name}
            <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <strong>
            {n}
            <small> / {total}</small>
          </strong>
          <Meter value={ratio(n, total)} />
        </a>
      ))}
    </div>
  )
}

function Timeline({
  state,
  project,
  choose,
  edit,
}: {
  state: PanelProps['state']
  project: Project
  choose: (id: string) => void
  edit: (task: Task) => void
}) {
  const current = today()
  const tasks = state.tasks
    .filter(
      (t) =>
        t.projectId === project.id &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.due) &&
        Number.isFinite(Date.parse(t.due)),
    )
    .sort((a, b) => a.due.localeCompare(b.due))
  const [start, setStart] = useState(() => {
    const first = tasks.find((t) => t.due >= current)?.due
    if (first && first > shift(current, 6)) return first
    if (!first && tasks.length) return shift(tasks[tasks.length - 1].due, -6)
    return current
  })
  const dates = Array.from({ length: 7 }, (_, i) => shift(start, i))
  const rows = tasks.filter((t) => t.due >= start && t.due <= dates[6])
  const dateIndex = (t: Task) => dates.indexOf(t.due)
  const heights = Math.max(4, rows.length)
  return (
    <section className="db-calendar" aria-label="Delivery timeline">
      <div className="db-row db-calendar-top">
        <div className="db-switch">
          <FolderClosed size={16} aria-hidden="true" />
          <select
            aria-label="Timeline project"
            value={project.id}
            onChange={(e) => choose(e.target.value)}
          >
            {state.projects.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </div>
        <div className="db-week">
          <button aria-label="Previous seven days" onClick={() => setStart(shift(start, -7))}>
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => setStart(current)}
            title="Return to today"
            aria-label="Start with today"
          >
            <CalendarDays size={14} />{' '}
            <span aria-live="polite">
              {formatDay(start)} – {formatDay(dates[6])}
            </span>
          </button>
          <button aria-label="Next seven days" onClick={() => setStart(shift(start, 7))}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="db-tickline">
        <span>Task deadlines</span>
        {dates.map((date) => (
          <time key={date} dateTime={date} className={date === current ? 'db-now' : ''}>
            <span>{formatDay(date, { weekday: 'short' })}</span> {date.slice(-2)}
          </time>
        ))}
      </div>
      <div className="db-tracks" style={{ height: heights * 2.37 + 'rem' }}>
        <div className="db-graph" aria-hidden="true" style={{ height: heights * 2.37 + 'rem' }}>
          {dates.map((day) => (
            <i key={day} className={day === current ? 'db-now' : ''} />
          ))}
          <svg viewBox={'0 0 700 ' + heights * 40} preserveAspectRatio="none">
            {rows.slice(1).map((t, i) => {
              const p = rows[i],
                prev = dateIndex(p),
                curr = dateIndex(t)
              // Connect neighbouring due dates. Width denotes a calendar day, not estimated effort.
              const y = i * 40 + 20,
                x = prev * 100 + (prev === curr ? 50 : 85),
                next = curr * 100 + (prev === curr ? 50 : 15),
                midpoint = (x + next) / 2
              return (
                <path
                  key={t.id}
                  d={`M${x} ${y} C${midpoint} ${y} ${midpoint} ${y} ${midpoint} ${y + 20} S${midpoint} ${y + 40} ${next} ${y + 40}`}
                  vectorEffect="non-scaling-stroke"
                />
              )
            })}
          </svg>
        </div>
        {rows.map((t) => {
          const owner = state.members.find((m) => m.id === t.assignee)?.name || 'Unassigned'
          const info = [t.title, owner, t.status, formatDay(t.due), t.points + ' pts'].join(' · ')
          return (
            <button
              className="db-task"
              key={t.id}
              title={info}
              aria-label={'Edit ' + info}
              onClick={() => edit(t)}
            >
              <span>
                {t.blocked && <CircleAlert size={13} aria-label="Blocked" />}
                {t.title}
              </span>
              <b data-status={t.status} style={{ gridColumn: dateIndex(t) + 2 }}>
                {t.points}
                <span> pt{t.points !== 1 ? 's' : ''}</span>
              </b>
            </button>
          )
        })}
        {!rows.length && (
          <div className="db-blank">
            <p>No tasks due in this range.</p>
            <a href={'#board/' + project.id}>View sprint board</a>
          </div>
        )}
      </div>
      <div className="db-row db-calendar-bottom">
        <div className="db-key">
          <span>Planned</span>
          <span>In progress</span>
          <span>Review</span>
          <span>Done</span>
        </div>
        <a href={'#board/' + project.id}>
          <Kanban size={15} />
          Sprint board
        </a>
      </div>
    </section>
  )
}

function Register({ state }: PanelProps) {
  const projects = state.projects.filter((p) => p.stage !== 'Complete')
  return (
    <section className="db-register">
      <div className="db-row">
        <h2>Project delivery</h2>
        <a href="#projects">
          All projects <ChevronRight size={14} />
        </a>
      </div>
      <div className="db-projects">
        <div className="db-cols" aria-hidden="true">
          <span>Project</span>
          <span>Stage</span>
          <span>Completion</span>
          <span>Lead</span>
          <span>Due date</span>
        </div>
        {projects.map((p) => {
          const tasks = state.tasks.filter((t) => t.projectId === p.id)
          const percent = ratio(done(tasks), tasks.length)
          const owner = state.members.find((m) => m.id === p.owner)?.name
          const Icon =
            p.stage === 'Develop' ? Kanban : p.stage === 'Discover' ? FileChartColumn : ClipboardList
          return (
            <a key={p.id} className="db-cols" href={'#projects/' + p.id}>
              <span className="db-name">
                <i>
                  <Icon size={17} strokeWidth={1.6} />
                </i>
                <span>
                  {p.name}
                  <small>{p.client}</small>
                </span>
              </span>
              <span>
                <span className="db-stage" data-phase={p.stage}>
                  {p.stage}
                </span>
              </span>
              <span className="db-progress" title={done(tasks) + ' of ' + tasks.length + ' completed'}>
                <Meter value={percent} />
                {percent}%
              </span>
              <span>
                <span
                  className="db-avatar"
                  title={owner || 'Unassigned'}
                  aria-label={owner || 'Unassigned'}
                >
                  {owner ? initials(owner) : '–'}
                </span>
              </span>
              <span className="db-due">{formatDay(p.due)}</span>
            </a>
          )
        })}
        {!projects.length && <p className="db-empty">No active projects.</p>}
      </div>
    </section>
  )
}

function Performance({ state }: PanelProps) {
  const { leads, tasks } = state
  const stats: [string, number, number, string][] = [
    ['Enquiries won', leads.filter((l) => l.stage === 'Won').length, leads.length, 'crm'],
    ['Tasks started', tasks.filter(started).length, tasks.length, 'board'],
    ['Points delivered', points(tasks.filter(complete)), points(tasks), 'projects'],
  ]
  return (
    <section className="db-performance">
      <div className="db-caption">
        <h2>Portfolio metrics</h2>
        <HelpTip label="How portfolio metrics are calculated">
          Compare wins with all enquiries, started tasks with all tasks, and completed points with total
          points across projects. Started tasks include work in progress, in review and done.
        </HelpTip>
      </div>
      {stats.map(([label, part, total, v]) => (
        <a key={v} href={'#' + v} title={part + ' of ' + total}>
          <span>{label}</span>
          <Meter value={ratio(part, total)} />
          <strong>{ratio(part, total)}%</strong>
        </a>
      ))}
    </section>
  )
}

function Workload({ state }: PanelProps) {
  const rows = state.members.map((m) => {
    const tasks = state.tasks.filter((t) => t.assignee === m.id)
    return {
      id: m.id,
      name: m.name,
      open: points(tasks.filter((t) => !complete(t))),
      done: points(tasks.filter(complete)),
    }
  })
  const scale = Math.max(2, ...rows.map((m) => Math.ceil(Math.max(m.open, m.done) / 2) * 2))
  return (
    <section className="db-workload" aria-label="Team workload">
      <div className="db-key">
        <span>Done</span>
        <span>Open points</span>
      </div>
      <div className="db-bars">
        <div className="db-axis" aria-hidden="true">
          {[scale, scale / 2, 0].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <div className="db-buckets">
          {rows.map((m) => {
            const summary = m.name + ' · ' + m.done + ' done, ' + m.open + ' open points'
            return (
              <div key={m.id} role="img" title={summary} aria-label={summary}>
                <i style={{ height: (100 * m.done) / scale + '%' }} />
                <i style={{ height: (100 * m.open) / scale + '%' }} />
                <span>{initials(m.name)}</span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Forecast({ state }: PanelProps) {
  const fill = useId()
  const dates = Array.from({ length: 7 }, (_, i) => shift(today(), i))
  const tasks = state.tasks.filter((t) => !complete(t) && t.due >= dates[0] && t.due <= dates[6])
  const values = dates.map((day) => points(tasks.filter((t) => t.due === day)))
  const scale = Math.max(1, ...values)
  const coords = values.map((v, i) => [i * 40, 78 - (v * 70) / scale])
  const path = coords.map(([x, y], i) => (i === 0 ? 'M' : 'L') + x + ' ' + y).join(' ')
  const summary = dates.map((d, i) => formatDay(d) + ' · ' + values[i] + ' points').join(', ')
  return (
    <section className="db-forecast" aria-label="Upcoming deadlines">
      <p>
        <b>{points(tasks)} pts</b> due in the next 7 days
      </p>
      <svg viewBox="0 0 240 86" preserveAspectRatio="none" role="img" aria-label={summary}>
        <title>{summary}</title>
        <defs>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[8, 43, 78].map((y) => (
          <line key={y} x1="0" y1={y} x2="240" y2={y} stroke="#343e4b" />
        ))}
        <path d={path + ' L240 80 L0 80Z'} fill={'url(#' + fill + ')'} />
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
        {coords.map(([x, y], i) => (
          <circle key={dates[i]} cx={x} cy={y} r={2.4} fill="currentColor">
            <title>
              {formatDay(dates[i])} · {values[i]} points
            </title>
          </circle>
        ))}
      </svg>
      <div className="db-row">
        {[dates[0], dates[3], dates[6]].map((day) => (
          <time key={day} dateTime={day}>
            {formatDay(day)}
          </time>
        ))}
      </div>
    </section>
  )
}

function OverviewCharts(props: PanelProps) {
  const [showTeam, setShowTeam] = useState(false)
  const id = useId()
  return (
    <section className="db-box db-charts" aria-label="Portfolio and workload">
      <Performance {...props} />
      <div className="db-row db-chart-head">
        <DashboardSwitch
          label="Chart"
          choices={[
            { label: 'Deadlines', icon: ChartSpline, controls: id + '-due' },
            { label: 'Workload', icon: ChartColumn, controls: id + '-team' },
          ]}
          selected={showTeam}
          change={setShowTeam}
        />
        <HelpTip label="How to read this chart">
          {showTeam
            ? 'Compare completed and outstanding task points for each colleague. Open Team for individual assignments.'
            : 'The line shows points due each day for unfinished tasks across all projects.'}
        </HelpTip>
      </div>
      <div id={id + '-due'} hidden={showTeam}>
        <Forecast {...props} />
      </div>
      <div id={id + '-team'} hidden={!showTeam}>
        <Workload {...props} />
        <a href="#team" className="db-team-link">
          Open Team
        </a>
      </div>
    </section>
  )
}

export function Dashboard(props: PanelProps) {
  const { state } = props
  const [showProjects, setShowProjects] = useState(false)
  const id = useId()
  const [projectId, setProjectId] = useState('')
  const [modal, setModal] = useState<Editor>()
  const project =
    state.projects.find((p) => p.id === projectId) ??
    state.projects.find((p) => p.stage !== 'Complete') ??
    state.projects[0]
  return (
    <div className="db-root">
      <div className="db-row db-title">
        <h1>Active workflow pipelines</h1>
        <div className="db-actions">
          <a href="#mine">
            <ListChecks size={16} />
            My work
          </a>
          {project && project.stage !== 'Complete' ? (
            <button onClick={() => setModal({ mode: 'task', project })}>
              <Plus size={17} />
              New task
            </button>
          ) : (
            <button onClick={() => setModal({ mode: 'project' })}>
              <Plus size={17} />
              New project
            </button>
          )}
        </div>
      </div>
      <Totals {...props} />
      <DashboardGrid
        panel={props}
        insight={<OverviewCharts {...props} />}
        work={
          <section className="db-box db-delivery">
            <div className="db-row db-delivery-head">
              <div className="db-caption">
                <h2>Delivery</h2>
                <HelpTip label="About delivery">
                  {showProjects
                    ? 'Completion is the share of finished tasks in each active project. Open a project to see the full record.'
                    : 'Each marker shows the points due on that day. Select a task to edit it or select the date range to return to today.'}
                </HelpTip>
              </div>
              <DashboardSwitch
                label="Delivery view"
                choices={[
                  { label: 'Timeline', icon: CalendarRange, controls: id + '-timeline' },
                  { label: 'Projects', icon: ListTree, controls: id + '-register' },
                ]}
                selected={showProjects}
                change={setShowProjects}
              />
            </div>
            <div id={id + '-timeline'} hidden={showProjects}>
              {project ? (
                <Timeline
                  project={project}
                  choose={setProjectId}
                  key={project.id}
                  state={state}
                  edit={(task) => setModal({ mode: 'task', project, task })}
                />
              ) : (
                <section className="db-empty">Create your first project to see its timeline.</section>
              )}
            </div>
            <div id={id + '-register'} hidden={!showProjects}>
              <Register {...props} />
            </div>
          </section>
        }
      />
      {modal && (
        <div className="dl">
          <EditForm {...props} modal={modal} close={() => setModal(undefined)} />
        </div>
      )}
    </div>
  )
}
