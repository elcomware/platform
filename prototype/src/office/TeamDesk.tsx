import { useState } from 'react'
import {
  ChartNoAxesColumn,
  CircleAlert,
  Columns3,
  ListChecks,
  Network,
  Search,
  UsersRound,
} from 'lucide-react'
import { allowed } from '../../scripts/roles.mjs'
import { DataTable } from './DataTable'
import { OrgChart, Monogram } from './OrgChart'
import { today, type PanelProps, type Task } from './model'
import { context } from './people-model'
import './people.css'

const views = [
  ['Assignments', ListChecks],
  ['Workload', ChartNoAxesColumn],
  ['Organisation', Network],
] as const
type TeamView = (typeof views)[number][0]
const matches = (value: string, term: string) =>
  value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .includes(term)
const dueDate = (date: string) =>
  date
    ? new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Unscheduled'
export function TeamDesk(p: PanelProps) {
  const { state: s, member, id, go, update } = p
  const { staff, person, current } = context(p)
  const assign = allowed(current.role, 'board')
  const [view, setView] = useState<TeamView>(assign ? 'Assignments' : 'Organisation')
  const [choice, choose] = useState(s.members.find((m) => m.id === id)?.id ?? '')
  const [status, filter] = useState('Open')
  const [query, search] = useState('')
  const [saving, savingNow] = useState(false)
  const [chartFocus, focus] = useState('')
  const open = s.tasks.filter((t) => t.status !== 'Done')
  const active = assign ? s.members : s.members.filter((m) => m.id === member)
  const list = active
    .map((m) => {
      const registered = staff.find((e) => e.id === m.id)
      const tasks = open.filter((t) => t.assignee === m.id)
      return {
        ...m,
        role: registered?.role ?? m.role,
        unit: registered?.unit ?? 'Unassigned',
        count: tasks.length,
        points: tasks.reduce((sum, t) => sum + t.points, 0),
        blocked: tasks.filter((t) => t.blocked).length,
        late: tasks.filter((t) => t.due && t.due < today()).length,
        projects: new Set(tasks.map((t) => t.projectId)).size,
      }
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
  const selected = list.find((m) => m.id === choice)
  const scope = s.tasks.filter((t) => !selected || selected.id === t.assignee)
  const statuses = scope.filter((t) => t.status !== 'Done')
  const shown = scope
    .filter(
      (t) =>
        status === 'All' ||
        (status === 'Done'
          ? t.status === 'Done'
          : t.status !== 'Done' &&
            (status === 'Open' || (status === 'Blocked' ? !!t.blocked : !!t.due && t.due < today()))),
    )
    .sort((a, b) => a.due.localeCompare(b.due))
  const peak = Math.max(1, ...list.map((m) => m.points))
  const term = query
    .trim()
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  const roster = list.filter((m) => matches(m.name + ' ' + m.role + ' ' + m.unit, term))
  const pick = (key: string) => {
    choose(key)
    filter('Open')
    setView('Assignments')
  }
  const assignTo = async (task: Task, value: string) => {
    if (!assign || saving || value === task.assignee) return
    savingNow(true)
    try {
      await update(
        (d) => {
          d.tasks.find((t) => t.id === task.id)!.assignee = value
        },
        'Task assigned to ' + person(value),
      )
    } finally {
      savingNow(false)
    }
  }
  const project = (t: Task) => s.projects.find((x) => x.id === t.projectId)?.name ?? 'Unassigned'
  const bar = (amount: number) => (
    <span className="td-scale" aria-hidden="true">
      <i style={{ width: (100 * amount) / peak + '%' }} />
    </span>
  )
  const countChip = (label: string, value: number) => (
    <span>
      <b>{value}</b> {label}
    </span>
  )
  return (
    <div className="suite team-desk">
      <div className="suite-head">
        {assign ? (
          <div className="suite-tabs" aria-label="Team view">
            {views.map(([label, Icon]) => (
              <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>
        ) : (
          <button className="suite-btn" onClick={() => go('people')}>
            <UsersRound size={16} />
            People directory
          </button>
        )}
        {assign && (
          <button className="suite-btn" onClick={() => go('board')}>
            <Columns3 size={16} />
            Sprint board
          </button>
        )}
      </div>
      {view === 'Organisation' ? (
        <OrgChart p={p} select={(k) => go('people', k)} initial={chartFocus} onFocus={focus} />
      ) : view === 'Workload' ? (
        <>
          <div className="suite-head">
            <h2>Open work across sprints</h2>
            <div className="td-summary">
              {countChip('people', list.length)}
              {countChip('open', open.length)}
              {countChip('blocked', open.filter((t) => t.blocked).length)}
            </div>
          </div>
          <DataTable
            title="Workload by person"
            rows={list}
            pageSize={5}
            columns={[
              {
                key: 'name',
                label: 'Person',
                value: (r) => r.name,
                render: (r) => (
                  <button className="td-text" onClick={() => pick(r.id)}>
                    {r.name}
                  </button>
                ),
              },
              { key: 'unit', label: 'Department', value: (r) => r.unit, filter: true },
              { key: 'projects', label: 'Projects', value: (r) => r.projects, align: 'right' },
              { key: 'open', label: 'Open', value: (r) => r.count, align: 'right' },
              {
                key: 'points',
                label: 'Open points',
                value: (r) => r.points,
                render: (r) => (
                  <span className="td-graph">
                    {bar(r.points)}
                    <strong>{r.points}</strong>
                  </span>
                ),
              },
              { key: 'blocked', label: 'Blocked', value: (r) => r.blocked, align: 'right' },
              { key: 'late', label: 'Overdue', value: (r) => r.late, align: 'right' },
            ]}
            actions={(r) => [
              { label: 'View assignments', run: () => pick(r.id) },
              { label: 'Open profile', run: () => go('people', r.id) },
              {
                label: 'View reporting line',
                run: () => {
                  focus(r.id)
                  setView('Organisation')
                },
              },
            ]}
          />
          <small className="suite-muted">
            Bars compare outstanding task points with the highest current load. Points measure estimated
            effort.
          </small>
        </>
      ) : (
        <div className="td-layout">
          <aside className="team-roster" aria-label="Team members">
            <label className="org-search">
              <Search size={15} />
              <input
                aria-label="Find a team member"
                type="search"
                placeholder="Find team members"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div className="td-options">
              <button
                className="td-option"
                aria-pressed={!selected}
                onClick={() => {
                  pick('')
                  search('')
                }}
              >
                <UsersRound size={19} />
                <strong>Whole team</strong>
                <small>{list.length}</small>
              </button>
              {roster.map((m) => (
                <button
                  key={m.id}
                  className="td-option"
                  aria-label={'Show assignments for ' + m.name}
                  aria-pressed={m.id === choice}
                  onClick={() => pick(m.id)}
                >
                  <Monogram name={m.name} />
                  <span>
                    <strong>{m.name}</strong>
                    <small>{m.role}</small>
                    {bar(m.points)}
                  </span>
                  <span title={m.points + ' open points'} className="td-total">
                    {m.points}
                  </span>
                </button>
              ))}
              {!roster.length && <p>No matches. Try another name.</p>}
            </div>
            <small className="td-key">Open points · highest first</small>
          </aside>
          <section className="td-panel" aria-label="Assignment details">
            <div className="suite-head">
              <h2>Assignments</h2>
              <div className="suite-row td-filters">
                <select
                  aria-label="Filter by member"
                  className="td-mobile"
                  value={selected?.id ?? ''}
                  onChange={(e) => pick(e.target.value)}
                >
                  <option value="">Whole team</option>
                  {list.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter assignments"
                  value={status}
                  onChange={(e) => filter(e.target.value)}
                >
                  {['Open', 'Blocked', 'Overdue', 'Done', 'All'].map((key) => (
                    <option key={key}>{key}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="td-summary" aria-live="polite">
              {selected ? (
                <button className="td-text" onClick={() => go('people', selected.id)}>
                  {selected.name}
                </button>
              ) : (
                <strong>Whole team</strong>
              )}
              {countChip('open', statuses.length)}
              {countChip(
                'pts',
                statuses.reduce((n, t) => n + t.points, 0),
              )}
              {countChip('blocked', statuses.filter((t) => t.blocked).length)}
            </div>
            <DataTable
              key={(selected?.id ?? '') + status}
              title="Tasks"
              pageSize={5}
              rows={shown}
              empty="No matching assignments. Choose another member or status."
              columns={[
                {
                  key: 'task',
                  label: 'Task',
                  value: (t) => t.title,
                  render: (t) => (
                    <div className="td-task">
                      <button className="td-text" onClick={() => go('board', t.projectId)}>
                        {t.title}
                      </button>
                      <small>
                        {project(t)} · {t.points} pts
                      </small>
                      {t.blocked && t.status !== 'Done' && (
                        <small className="td-blocked">
                          <CircleAlert size={13} /> {t.blocked}
                        </small>
                      )}
                    </div>
                  ),
                },
                { key: 'status', label: 'Status', value: (t) => t.status, filter: true },
                {
                  key: 'due',
                  label: 'Due',
                  value: (t) => t.due,
                  render: (t) => (
                    <span
                      className={t.due && t.due < today() && t.status !== 'Done' ? 'td-blocked' : ''}
                    >
                      {dueDate(t.due)}
                    </span>
                  ),
                },
                {
                  key: 'owner',
                  label: 'Assigned to',
                  value: (t) => person(t.assignee),
                  filter: true,
                  render: (t) => (
                    <select
                      className="td-owner"
                      aria-label={'Assign ' + t.title}
                      value={t.assignee}
                      disabled={saving}
                      onChange={(e) => assignTo(t, e.target.value)}
                    >
                      {s.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  ),
                },
              ]}
              actions={(t) => [
                { label: 'Open sprint board', run: () => go('board', t.projectId) },
                { label: 'Open project', run: () => go('projects', t.projectId) },
                { label: 'View assignee profile', run: () => go('people', t.assignee) },
              ]}
            />
          </section>
        </div>
      )}
    </div>
  )
}
