import { useEffect, useState } from 'react'
import {
  CalendarDays,
  UserRoundCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleDashed,
  FileCheck2,
  FilePenLine,
  FolderKanban,
  Handshake,
  Inbox,
  LifeBuoy,
  Megaphone,
  OctagonAlert,
  ReceiptText,
  Send,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import { allowed, equal } from '../../scripts/roles.mjs'
import { money, today, type PanelProps, type View } from './model'
import { HelpTip } from './HelpTip'
import './day-plan.css'

type Work = {
  key: string
  href: string
  group: string
  icon: LucideIcon
  title: string
  detail: string
  date?: string
  owner?: string
  blocker?: string
  review?: boolean
  urgent?: boolean
  priority?: 'Low' | 'Medium' | 'High'
}

const dayLabel = (iso: string, heading = false) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', {
    weekday: heading ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })

function priorityList({ state, member }: PanelProps, day: string) {
  const role = state.members.find((m) => m.id === member)!.role
  const has = (view: View) => allowed(role, view)
  const rows: Work[] = []
  const owners = new Map(state.members.map((p) => [p.id, p.name]))
  const clients = new Map(state.leads.map((l) => [l.id, l]))
  const owner = (id: string) => (id === member ? 'You' : owners.get(id) || 'Unassigned')
  for (const task of state.tasks) {
    const mine = task.assignee === member
    if (task.status === 'Done' || (!mine && !has('board'))) continue
    rows.push({
      key: 'task-' + task.id,
      href: mine ? '#mine/' + task.id : '#board/task-' + task.id,
      group: 'Tasks',
      icon: CircleDashed,
      title: task.title,
      date: task.due,
      owner: task.assignee,
      priority: task.priority,
      detail: [owner(task.assignee), task.status, task.priority + ' priority'].join(' · '),
      blocker: task.blocked.trim(),
      review: task.status === 'Review',
    })
  }
  if (has('people')) {
    for (const plan of state.people?.onboarding ?? []) {
      const colleague =
        state.people?.staff.find((p) => p.id === plan.employee)?.name ??
        owners.get(plan.employee) ??
        'New colleague'
      const coordinator = plan.owner === member
      for (const task of plan.tasks) {
        if (task.status === 'Done' || (!coordinator && task.assignee !== member)) continue
        rows.push({
          key: 'onboarding-' + JSON.stringify([plan.id, task.id]),
          href: '#people/onboarding-' + plan.employee,
          group: 'Onboarding',
          icon: UserRoundCheck,
          title: task.title,
          date: task.due,
          owner: task.assignee,
          blocker: task.status === 'Blocked' ? task.note.trim() || 'Needs attention' : undefined,
          detail: ['Onboarding', colleague, owner(task.assignee)].join(' · '),
        })
      }
    }
  }
  if (has('crm')) {
    const unread = new Map<string, number>()
    if (has('inbox'))
      for (const msg of state.messages) {
        if (!msg.read && msg.from === 'client') unread.set(msg.leadId, (unread.get(msg.leadId) ?? 0) + 1)
      }
    for (const l of state.leads) {
      const title = l.organisation || l.name
      const count = unread.get(l.id)
      if (count)
        rows.push({
          key: 'inbox-' + l.id,
          href: '#inbox/' + l.id,
          group: 'Inbox',
          icon: Inbox,
          title,
          owner: l.owner,
          detail:
            count + (count === 1 ? ' unread message' : ' unread messages') + ' · ' + owner(l.owner),
          urgent: true,
        })
      if (l.stage !== 'Lost' && l.stage !== 'Won')
        rows.push({
          key: 'lead-' + l.id,
          href: '#crm/' + l.id,
          group: 'Follow-ups',
          icon: Handshake,
          title: l.nextAction || 'Follow up with ' + title,
          owner: l.owner,
          date: l.followUp,
          detail: [title, l.stage, owner(l.owner)].join(' · '),
        })
    }
  }
  if (has('proposals'))
    for (const q of state.quotes) {
      if (q.status !== 'Shared' && q.status !== 'Draft') continue
      const client = clients.get(q.leadId)
      rows.push({
        key: 'quote-' + q.id,
        href: '#proposals/' + q.id,
        group: 'Proposals',
        icon: Send,
        title: q.title,
        detail: [
          q.status === 'Shared' ? 'Awaiting client decision' : 'Draft proposal',
          client?.organisation || client?.name,
        ]
          .filter(Boolean)
          .join(' · '),
        date: q.validUntil,
        review: true,
        owner: client?.owner,
      })
    }
  if (has('board'))
    for (const project of state.projects) {
      if (project.stage === 'Complete') continue
      rows.push({
        key: 'project-' + project.id,
        href: '#projects/' + project.id,
        group: 'Projects',
        icon: FolderKanban,
        title: project.name,
        owner: project.owner,
        date: project.due,
        detail: [project.stage, project.client, owner(project.owner)].join(' · '),
      })
      if (has('documents'))
        for (const version of project.versions) {
          if (!version.shared || version.status === 'Approved') continue
          rows.push({
            key: 'file-' + version.id,
            href: '#documents/' + project.id,
            group: 'Deliverables',
            icon: FileCheck2,
            title: version.title,
            owner: project.owner,
            review: true,
            urgent: version.status === 'Changes requested',
            detail:
              (version.status === 'Pending' ? 'Awaiting client review' : version.status) +
              ' · ' +
              project.name,
          })
        }
    }
  if (has('support'))
    for (const ticket of state.tickets ?? []) {
      if (ticket.status === 'Resolved') continue
      rows.push({
        key: 'support-' + ticket.id,
        href: '#support/' + ticket.id,
        group: 'Support',
        icon: LifeBuoy,
        title: ticket.title,
        owner: ticket.owner,
        urgent: ticket.status === 'Open',
        detail: 'Support · ' + ticket.status + ' · ' + owner(ticket.owner),
      })
    }
  if (has('finance'))
    for (const invoice of state.invoices ?? []) {
      if (invoice.status === 'Paid') continue
      rows.push({
        key: 'invoice-' + invoice.id,
        href: '#finance',
        group: 'Invoices',
        icon: ReceiptText,
        title: invoice.title,
        date: invoice.due,
        review: invoice.status === 'Draft',
        detail: [invoice.id, invoice.status, money(invoice.amount)].join(' · '),
      })
    }
  if (has('marketing'))
    for (const c of state.campaigns ?? []) {
      if (c.status === 'Complete') continue
      rows.push({
        key: 'campaign-' + c.id,
        href: '#marketing',
        group: 'Campaigns',
        icon: Megaphone,
        title: c.name,
        date: c.due,
        review: c.status === 'Ready',
        detail: [c.channel, c.status].join(' · '),
      })
    }
  for (const e of state.entries) {
    const view = e.kind === 'offer' ? 'offers' : 'cms'
    if (!has(view) || equal(e.draft, e.published)) continue
    rows.push({
      key: 'entry-' + e.id,
      href: '#' + view + '/' + e.id,
      group: 'Publishing',
      icon: FilePenLine,
      title: e.draft.en.title || e.draft.fr.title || 'Untitled draft',
      review: true,
      detail: (view === 'cms' ? 'Website' : 'Offer') + ' · Unpublished changes',
    })
  }
  // Use the same UTC calendar as assignments, proposals and the timeline.
  function rank(row: Work) {
    if (row.blocker) return 0
    if (row.date && row.date < day) return 1
    if (row.date === day) return 2
    if (row.urgent) return 3
    if (row.review) return 4
    return 5
  }
  const order = { High: 0, Medium: 1, Low: 2 }
  return rows.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.date || '9999').localeCompare(b.date || '9999') ||
      order[a.priority ?? 'Medium'] - order[b.priority ?? 'Medium'] ||
      Number(b.owner === member) - Number(a.owner === member) ||
      a.title.localeCompare(b.title),
  )
}

export function DayPlan(props: PanelProps) {
  const [day, setDay] = useState(today)
  const [filter, setFilter] = useState('All')
  const [source, setSource] = useState('')
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const interval = window.setInterval(() => setDay(today()), 60000)
    return () => window.clearInterval(interval)
  }, [])
  const entries = priorityList(props, day)
  const groups = Array.from(new Set(entries.map((x) => x.group))).sort()
  const group = groups.includes(source) ? source : ''
  const rows = entries.filter((row) => !group || row.group === group)
  const options = {
    All: rows,
    Blocked: rows.filter((row) => row.blocker),
    Overdue: rows.filter((row) => row.date && row.date < day),
    Today: rows.filter((row) => row.date === day),
    Review: rows.filter((row) => row.review),
    Mine: rows.filter((row) => row.owner === props.member),
  }
  const matches = options[filter as keyof typeof options]
  const limit = 3
  return (
    <section className="db-box dp-plan" aria-labelledby="daily-plan-title">
      <header>
        <div className="db-caption">
          <h2 id="daily-plan-title">Daily priorities</h2>
          <HelpTip label="How work is prioritised">
            Blocked items come first, then overdue work and items due today. A blocked item can also be
            overdue. Mine shows work assigned to you.
          </HelpTip>
        </div>
        <time dateTime={day}>
          <CalendarDays size={15} />
          {dayLabel(day, true)}
        </time>
      </header>
      <div className="dp-filters" role="group" aria-label="Filter priorities">
        {Object.entries(options).map(([label, list]) => (
          <button
            key={label}
            type="button"
            aria-pressed={label === filter}
            data-urgent={list.length > 0 && (label === 'Blocked' || label === 'Overdue')}
            onClick={() => {
              setFilter(label)
              setExpanded(false)
            }}
          >
            {label} <b>{list.length}</b>
          </button>
        ))}
      </div>
      <div className="dp-rows" aria-live="polite" key={filter + ':' + group} data-expanded={expanded}>
        {matches.slice(0, expanded ? undefined : limit).map((row) => {
          const Icon = row.blocker ? OctagonAlert : row.icon
          const late = row.date && row.date < day
          return (
            <a
              key={row.key}
              href={row.href}
              className="dp-item"
              data-blocked={!!row.blocker}
              title={[row.title, row.detail, row.blocker].filter(Boolean).join(' · ')}
            >
              <span className="dp-icon">
                <Icon size={17} />
              </span>
              <span className="dp-text">
                <strong>{row.title}</strong>
                <small>{row.detail}</small>
                {row.blocker && <small className="dp-issue">Blocked · {row.blocker}</small>}
              </span>
              {row.date ? (
                <time dateTime={row.date} data-late={!!late} data-today={row.date === day}>
                  {late && 'Overdue · '}
                  {row.date === day ? 'Due today' : dayLabel(row.date)}
                </time>
              ) : (
                <small>{row.group}</small>
              )}
              <ChevronRight size={16} />
            </a>
          )
        })}
        {!matches.length && (
          <p>
            <CircleCheck size={17} />
            {!entries.length ? 'You have no open work.' : 'No work matches this filter.'}
          </p>
        )}
      </div>
      {(groups.length > 1 || matches.length > limit || (!matches.length && !!entries.length)) && (
        <footer>
          {groups.length > 1 && (
            <label>
              <SlidersHorizontal size={14} />
              <select
                aria-label="Filter by work type"
                value={group}
                onChange={(e) => {
                  setSource(e.target.value)
                  setExpanded(false)
                  setFilter('All')
                }}
              >
                <option value="">All work types</option>
                {groups.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {matches.length > limit && (
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? (
                <>
                  Show less <ChevronUp size={15} />
                </>
              ) : (
                <>
                  Show all {matches.length} <ChevronDown size={15} />
                </>
              )}
            </button>
          )}
          {!matches.length && !!entries.length && (
            <button
              type="button"
              onClick={() => {
                setSource('')
                setFilter('All')
              }}
            >
              Clear filters
            </button>
          )}
        </footer>
      )}
    </section>
  )
}
