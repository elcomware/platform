import { useState, type SubmitEvent } from 'react'
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Eye,
  ListChecks,
  LockKeyhole,
  Save,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { layouts } from '../site/pages'
import { allowed, profile } from '../../scripts/roles.mjs'
import { DashboardGrid } from './dashboard-layout'
import { HelpTip } from './HelpTip'
import { type PanelProps, type Task, type View } from './model'

type Links = [View, string, LucideIcon, string?][]
const person = (props: PanelProps) => props.state.members.find((m) => m.id === props.member)!
const formatDate = (iso: string) =>
  iso && Number.isFinite(Date.parse(iso))
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    : 'No date'

export function AccessDenied({ role, title }: { role: string; title: string }) {
  return (
    <section className="ra-denied" aria-label="Restricted area">
      <LockKeyhole size={26} />
      <h1>Access restricted</h1>
      <p>
        {title} is unavailable to the {role} role. Use the team selector to try another demo role.
      </p>
      <a className="ws-action" href="#overview">
        Back to dashboard <ArrowRight size={16} />
      </a>
    </section>
  )
}

function Assignment({ task, update }: { task: Task; update: PanelProps['update'] }) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(task.status)
  const [reason, setReason] = useState(task.blocked)
  const changed = task.status !== status || task.blocked !== reason.trim()
  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!changed || busy) return
    setBusy(true)
    try {
      await update((draft) => {
        const record = draft.tasks.find((item) => item.id === task.id)
        if (record) Object.assign(record, { status, blocked: reason.trim() })
      }, 'Assignment updated')
    } finally {
      setBusy(false)
    }
  }
  return (
    <article className="ra-task">
      <header>
        {task.status === 'Done' ? <CircleCheck size={19} /> : <CircleDashed size={19} />}
        <div>
          <h3>{task.title}</h3>
          <small>
            {[task.sprint, task.priority + ' priority', task.points + ' pts']
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
        <span>
          <CalendarClock size={15} />
          {formatDate(task.due)}
        </span>
      </header>
      {task.description && <p>{task.description}</p>}
      <form onSubmit={save}>
        <label>
          Task status
          <select value={status} onChange={(e) => setStatus(e.target.value as Task['status'])}>
            {['Backlog', 'To do', 'In progress', 'Review', 'Done'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Blocker
          <input
            value={reason}
            placeholder="What do you need?"
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
          />
        </label>
        <button className="ws-action" disabled={!changed || busy}>
          <Save size={15} />
          {busy ? 'Saving…' : 'Save update'}
        </button>
      </form>
    </article>
  )
}

// Staff outside delivery may update the status and blockers of their own
// assignments. They never open the general edit or reassignment dialog.
export function Assignments(props: PanelProps) {
  const mine = props.state.tasks
    .filter((t) => t.assignee === props.member)
    .sort(
      (a, b) => Number(a.status === 'Done') - Number(b.status === 'Done') || a.due.localeCompare(b.due),
    )
  const [showDone, setShowDone] = useState(Boolean(props.id) || mine.every((t) => t.status === 'Done'))
  const focused = props.view === 'mine' && props.id
  const visible = mine.filter((t) => (focused ? t.id === focused : showDone || t.status !== 'Done'))
  return (
    <section className="ra-panel">
      <header>
        <h2>Assigned to me</h2>
        {focused ? (
          <a href="#mine">
            All assignments <ArrowRight size={15} />
          </a>
        ) : (
          <label>
            <input type="checkbox" checked={showDone} onChange={() => setShowDone(!showDone)} /> Show
            completed
          </label>
        )}
      </header>
      {visible.map((t) => (
        <Assignment key={JSON.stringify([t.id, t.status, t.blocked])} task={t} update={props.update} />
      ))}
      {!visible.length && (
        <p>
          {focused
            ? 'This assignment is unavailable.'
            : mine.length
              ? 'All assigned tasks are complete.'
              : 'You have no assigned work yet.'}
        </p>
      )}
    </section>
  )
}

export function ProjectProgress({ state, id }: PanelProps) {
  const projects = state.projects.filter((p) => !id || p.id === id)
  return (
    <section className="ra-panel">
      <header>
        <h2>
          <Eye size={17} /> Delivery progress
          <HelpTip label="About project access">
            The delivery team manages project details and assignments.
          </HelpTip>
        </h2>
        {id ? (
          <a href="#projects">
            All projects <ArrowRight size={15} />
          </a>
        ) : (
          <small>Read-only</small>
        )}
      </header>
      {projects.map((p) => {
        const tasks = state.tasks.filter((t) => t.projectId === p.id)
        const count = tasks.filter((t) => t.status === 'Done').length
        const proposal = state.quotes.find((q) => q.leadId === p.leadId && q.status === 'Accepted')
        return (
          <article className="ra-progress" key={p.id}>
            <div>
              <h3>{p.name}</h3>
              <small>
                {p.client} · {p.stage} · {formatDate(p.due)}
              </small>
            </div>
            <div>
              <small>
                {count} / {tasks.length} tasks complete
              </small>
              <progress max={tasks.length || 1} value={count} />
            </div>
            {proposal && (
              <a href={'#proposals/' + proposal.id}>
                Accepted proposal <ArrowRight size={14} />
              </a>
            )}
          </article>
        )
      })}
      {!projects.length && <p>No matching projects.</p>}
    </section>
  )
}

export function RoleDesk({ links, ...props }: PanelProps & { links: Links }) {
  const me = person(props)
  const { state } = props
  const info = profile(me.role)
  const has = (view: View) => allowed(me.role, view)
  const summaries: [View, string, number, number, string][] = []
  const measure = <T,>(view: View, label: string, rows: T[], check: (row: T) => boolean, path = '') => {
    if (has(view) && summaries.length < 4)
      summaries.push([view, label, rows.filter(check).length, rows.length, path])
  }
  if (me.role === 'People Officer') {
    measure(
      'people',
      'Applications in review',
      state.people?.candidates ?? [],
      (c) => c.status === 'In review',
      '/hiring',
    )
    measure(
      'people',
      'Active onboarding',
      state.people?.onboarding ?? [],
      (p) => p.tasks.some((t) => t.status !== 'Done'),
      '/onboarding',
    )
    measure(
      'people',
      'Leave requests',
      state.people?.leave ?? [],
      (l) => l.status === 'Requested',
      '/leave',
    )
  }
  if (me.role === 'Finance Officer') {
    measure(
      'payroll',
      'Awaiting approval',
      state.payroll?.vouchers ?? [],
      (v) => v.status === 'Submitted',
    )
  }
  measure('finance', 'Open invoices', state.invoices || [], (i) => i.status !== 'Paid')
  measure('crm', 'Open enquiries', state.leads, (l) => !['Won', 'Lost'].includes(l.stage))
  measure('proposals', 'Pending decisions', state.quotes, (q) => q.status === 'Shared')
  measure('inbox', 'Unread messages', state.messages, (m) => !m.read && m.from === 'client')
  measure('marketing', 'Active campaigns', state.campaigns || [], (c) => c.status !== 'Complete')
  measure('cms', 'Published entries', state.entries, (e) => !!e.published)
  measure('pages', 'Published layouts', layouts(state.pages?.published), () => true)
  measure('board', 'Active projects', state.projects, (p) => p.stage !== 'Complete')
  measure('support', 'Open requests', state.tickets || [], (t) => t.status !== 'Resolved')
  measure(
    'documents',
    'Files for review',
    state.projects.flatMap((p) => p.versions),
    (v) => v.shared && v.status === 'Pending',
  )
  const mine = state.tasks.filter((t) => t.assignee === props.member)
  measure('mine', 'My open tasks', mine, (t) => t.status !== 'Done')
  if (me.role !== 'People Officer') {
    const actions = (state.people?.onboarding ?? []).flatMap((p) =>
      p.tasks.filter((t) => t.assignee === me.id),
    )
    if (actions.length)
      measure('people', 'Onboarding tasks', actions, (t) => t.status !== 'Done', '/onboarding')
  }
  const shortcuts = links.filter(
    ([view]) => has(view) && !['overview', 'mine', 'client', 'portal'].includes(view),
  )
  return (
    <div className="db-root ra-root">
      <div className="db-row db-title">
        <div>
          <div className="ra-identity">
            <ShieldCheck size={16} />
            {me.role}
          </div>
          <h1>{info.title}</h1>
        </div>
        {!!shortcuts.length && (
          <div className="db-actions">
            <a href="#mine">
              <ListChecks size={16} /> My work
            </a>
          </div>
        )}
      </div>
      <div className="db-totals">
        {summaries.map(([view, label, n, total, path]) => {
          const Icon = links.find(([id]) => id === view)![2]
          return (
            <a key={view + path} href={'#' + view + path} className="db-box" title={n + ' of ' + total}>
              <span>
                {label}
                <Icon size={16} />
              </span>
              <strong>
                {n} <small>/ {total}</small>
              </strong>
              <span className="db-meter">
                <span style={{ width: total ? (n / total) * 100 + '%' : '0%' }} />
              </span>
            </a>
          )
        })}
      </div>
      <DashboardGrid
        panel={props}
        work={<Assignments {...props} />}
        insight={
          <section className="ra-panel ra-access">
            <div className="db-caption">
              <h2>My access</h2>
              <HelpTip label="About this role">{info.summary}</HelpTip>
            </div>
            <div className="ra-links">
              {shortcuts.map(([view, label, Icon]) => (
                <a href={'#' + view} key={view}>
                  <Icon size={16} />
                  {label}
                  <ArrowRight size={14} />
                </a>
              ))}
            </div>
          </section>
        }
      />
    </div>
  )
}

export function Permissions({ roles, links }: { roles: string[]; links: Links }) {
  return (
    <section className="ra-matrix">
      <div className="db-caption">
        <h2>Role permissions</h2>
        <HelpTip label="About role permissions">
          Expand a role to see the tools its members can open.
        </HelpTip>
      </div>
      {roles.map((role) => {
        const views = links.filter(([id]) => id !== 'client' && allowed(role, id))
        return (
          <details key={role}>
            <summary>
              <ShieldCheck size={16} />
              {role}
              <small>{views.length} tools</small>
              <ChevronDown size={14} />
            </summary>
            <p>{profile(role).summary}</p>
            <div>
              {views.map(([id, name, Icon]) => (
                <span key={id}>
                  <Icon size={15} />
                  {name}
                </span>
              ))}
            </div>
          </details>
        )
      })}
    </section>
  )
}
