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
import { money, type PanelProps, type Task, type View } from './model'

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
  const visible = mine.filter((t) => showDone || t.status !== 'Done')
  return (
    <section className="ra-panel">
      <header>
        <h2>Assigned to me</h2>
        <label>
          <input type="checkbox" checked={showDone} onChange={() => setShowDone(!showDone)} /> Show
          completed
        </label>
      </header>
      {visible.map((t) => (
        <Assignment key={JSON.stringify([t.id, t.status, t.blocked])} task={t} update={props.update} />
      ))}
      {!visible.length && (
        <p>{mine.length ? 'All assigned tasks are complete.' : 'You have no assigned work yet.'}</p>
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
        </h2>
        {id ? (
          <a href="#projects">
            All projects <ArrowRight size={15} />
          </a>
        ) : (
          <small>Read-only</small>
        )}
      </header>
      <p>The delivery team manages project details and assignments.</p>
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

function WorkQueue(props: PanelProps) {
  const { state } = props
  const me = person(props)
  const has = (view: View) => allowed(me.role, view)
  const rows: [string, string, string][] = []
  const add = (href: string, label: string, context: string) => rows.push([href, label, context])
  if (has('marketing')) {
    for (const c of state.campaigns ?? [])
      if (c.status !== 'Complete')
        add('#marketing/' + c.id, c.name, c.channel + ' · ' + formatDate(c.due))
    for (const e of state.entries)
      if (!e.published || JSON.stringify(e.published) !== JSON.stringify(e.draft))
        add('#cms/' + e.id, e.draft.en.title, 'Unpublished changes')
  }
  if (has('board')) {
    for (const ticket of state.tickets ?? [])
      if (ticket.status !== 'Resolved')
        add('#support/' + ticket.id, ticket.title, 'Support · ' + ticket.status)
    for (const p of state.projects)
      if (p.stage !== 'Complete') add('#projects/' + p.id, p.name, p.stage + ' · ' + formatDate(p.due))
  }
  if (has('finance')) {
    for (const i of state.invoices ?? [])
      if (i.status !== 'Paid') add('#finance/' + i.id, i.title, i.status + ' · ' + money(i.amount))
    for (const q of state.quotes)
      if (q.status === 'Shared')
        add('#proposals/' + q.id, q.title, 'Pending · ' + formatDate(q.validUntil))
  } else if (has('crm')) {
    for (const lead of state.leads
      .filter((l) => !['Lost', 'Won'].includes(l.stage))
      .sort((a, b) => a.followUp.localeCompare(b.followUp))) {
      add(
        '#crm/' + lead.id,
        lead.organisation || lead.name,
        lead.stage + ' · ' + formatDate(lead.followUp),
      )
    }
  }
  return (
    <section className="ra-panel">
      <header>
        <h2>
          {has('finance')
            ? 'Pending invoices and proposals'
            : has('crm')
              ? 'Sales follow-up'
              : has('marketing')
                ? 'Publishing queue'
                : 'Open requests and projects'}
        </h2>
      </header>
      {rows.slice(0, 6).map(([href, label, context]) => (
        <a key={href} href={href} className="ra-queue">
          <strong>{label}</strong>
          <small>{context}</small>
          <ArrowRight size={15} />
        </a>
      ))}
      {!rows.length && <p>Nothing is waiting for review.</p>}
    </section>
  )
}

export function RoleDesk({ links, ...props }: PanelProps & { links: Links }) {
  const me = person(props)
  const { state } = props
  const info = profile(me.role)
  const has = (view: View) => allowed(me.role, view)
  const summaries: [View, string, number, number][] = []
  const measure = <T,>(view: View, label: string, rows: T[], check: (row: T) => boolean) => {
    if (has(view) && summaries.length < 4)
      summaries.push([view, label, rows.filter(check).length, rows.length])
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
      {shortcuts.length ? (
        <div className="db-layout">
          <div className="db-main">
            <div className="db-totals">
              {summaries.map(([view, label, n, total]) => {
                const Icon = links.find(([id]) => id === view)![2]
                return (
                  <a key={view} href={'#' + view} className="db-box">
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
            <WorkQueue {...props} />
            <Assignments {...props} />
          </div>
          <aside className="ra-panel ra-access">
            <h2>My access</h2>
            <p>{info.summary}</p>
            {shortcuts.map(([view, label, Icon]) => (
              <a href={'#' + view} key={view}>
                <Icon size={16} />
                {label}
                <ArrowRight size={14} />
              </a>
            ))}
          </aside>
        </div>
      ) : (
        <div className="ra-volunteer">
          <p>{info.summary}</p>
          <Assignments {...props} />
        </div>
      )}
    </div>
  )
}

export function Permissions({ roles, links }: { roles: string[]; links: Links }) {
  return (
    <section className="ra-matrix">
      <h2>Role permissions</h2>
      <p>Expand a role to see the tools its members can open.</p>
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
