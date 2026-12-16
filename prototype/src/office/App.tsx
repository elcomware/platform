import { useState, useRef, useEffect, useCallback, type SubmitEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  ListChecks,
  Inbox,
  Users,
  FileText,
  Kanban,
  Layers3,
  PanelsTopLeft,
  Handshake,
  Newspaper,
  Tags,
  Plug,
  Settings,
  Menu,
  X,
  Globe,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  type LucideIcon,
} from 'lucide-react'
import './shell.css'
import { Sales } from './Sales'
import { Communications } from './Communications'
import { CMS } from './CMS'
import { Delivery } from './Delivery'
import { type State, type View, type PanelProps, uid, now, serviceNames } from './model'

type Snapshot = { rev: number; state: State }
const items: [View, string, LucideIcon, string?][] = [
  ['overview', 'Overview', House],
  ['mine', 'My work', ListChecks],
  ['inbox', 'Inbox', Inbox],
  ['crm', 'Sales pipeline', Kanban, 'Relationships'],
  ['contacts', 'Contacts', Users],
  ['proposals', 'Proposals', FileText],
  ['projects', 'Projects', Layers3, 'Delivery'],
  ['board', 'Sprint board', PanelsTopLeft],
  ['client', 'Client preview', Handshake],
  ['cms', 'Website CMS', Newspaper, 'Publishing'],
  ['offers', 'Offers & pricing', Tags],
  ['integrations', 'Integrations', Plug, 'Administration'],
  ['settings', 'Settings', Settings],
]
const route = () => {
  const [v, id = ''] = location.hash.slice(1).split('/')
  return { view: items.find(([key]) => key === v)?.[0] || 'overview', id }
}
const go = (v: View, id = '') => {
  location.hash = v + (id ? '/' + id : '')
}
const when = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
function providerEvents(old: State, s: State) {
  const emit = (author: string, body: string) => s.events.unshift({ id: uid(), author, body, at: now() })
  if (s.integrations.asana)
    for (const p of s.projects)
      if (!old.projects.some((x) => x.id === p.id)) emit('Asana', 'Project created · ' + p.name)
  if (s.integrations.slack)
    for (const l of s.leads)
      if (!old.leads.some((x) => x.id === l.id)) emit('Slack', 'New enquiry · ' + l.id)
  if (s.integrations.github)
    for (const t of s.tasks)
      if (t.status === 'Done' && !old.tasks.some((x) => x.id === t.id && x.status === 'Done'))
        emit('GitHub', 'Completed · ' + t.title)
  if (s.integrations.whatsapp)
    for (const m of s.messages)
      if (m.from === 'team' && !old.messages.some((x) => x.id === m.id))
        emit('WhatsApp', 'Team reply · ' + m.id)
}
function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [path, setPath] = useState(route)
  const [member, setMember] = useState(() => {
    try {
      return localStorage.getItem('ew-person') || 'm1'
    } catch {
      return 'm1'
    }
  })
  const [busy, setBusy] = useState(false),
    [open, setOpen] = useState(false)
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [search, setSearch] = useState('')
  const lock = useRef(false)
  const { view, id } = path
  const refresh = useCallback(async () => {
    if (lock.current || document.hidden) return
    try {
      const r = await fetch('/api/state', { cache: 'no-store' })
      if (!r.ok) throw Error()
      const result: Snapshot = await r.json()
      if (!lock.current)
        setSnapshot((previous) => (!previous || result.rev > previous.rev ? result : previous))
      setError((old) => (old.startsWith('Connection') ? '' : old))
    } catch {
      setError('Connection unavailable. Check the demo server and retry.')
    }
  }, [])
  useEffect(() => {
    refresh()
    const timer = window.setInterval(refresh, 7500)
    function change() {
      setPath(route())
      setOpen(false)
      setSearch('')
      window.scrollTo(0, 0)
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        setSearch('')
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('focus', refresh)
    window.addEventListener('keydown', key)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('keydown', key)
    }
  }, [refresh])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2800)
    return () => clearTimeout(timer)
  }, [notice])
  if (!snapshot)
    return (
      <div className="ws-wait">
        <img src="/brand/elcomware-dark.svg" alt="Elcomware" />
        <h1>{error || 'Opening the workspace…'}</h1>
        {error && (
          <button className="ws-action" onClick={refresh}>
            Retry
          </button>
        )}
        <a href="/en/">Back to website</a>
      </div>
    )
  const { state, rev } = snapshot
  const me = state.members.find((x) => x.id === member) || state.members[0]
  async function save(draft: State | null, message: string) {
    if (lock.current) return false
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const r = await fetch(draft ? '/api/state' : '/api/reset', {
        method: draft ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rev, state: draft }),
      })
      if (!r.ok) {
        if (r.status === 409) {
          lock.current = false
          await refresh()
          throw Error('Someone else saved a change. The latest data is here. Check it and try again.')
        }
        throw Error('Unable to save your change. Check the fields and try again.')
      }
      const data = await r.json()
      setSnapshot(data)
      setNotice(message)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed. Please retry.')
      return false
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  const update: PanelProps['update'] = async (change, message) => {
    const draft = structuredClone(state)
    change(draft)
    draft.events.unshift({ id: uid(), at: now(), author: me.name, body: message })
    providerEvents(state, draft)
    draft.events = draft.events.slice(0, 250)
    return save(draft, message)
  }
  const props = { state, update, go, view, member: me.id, id }
  const title = items.find(([v]) => v === view)![1]
  const unread = state.messages.filter((x) => !x.read && x.from === 'client').length
  const results: [string, View, string][] = [
    ...state.leads.map((l) => [l.organisation + ' · ' + l.name, 'crm', l.id] as [string, View, string]),
    ...state.projects.map((p) => [p.name, 'projects', p.id] as [string, View, string]),
    ...state.entries.map(
      (e) => [e.draft.en.title, e.kind === 'offer' ? 'offers' : 'cms', e.id] as [string, View, string],
    ),
    ...state.tasks.map((x) => [x.title, 'board', x.projectId] as [string, View, string]),
  ]
  const matches = results
    .filter(([s]) => s.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 6)
  const client = view === 'client'
  return (
    <div className={'ws-root' + (client ? ' ws-preview' : '')}>
      {!client && (
        <>
          {open && (
            <button className="ws-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />
          )}
          <aside className={'ws-nav' + (open ? ' ws-open' : '')}>
            <div className="ws-logo">
              <a href="/en/">
                <img src="/brand/elcomware.svg" alt="Elcomware" />
              </a>
              <button onClick={() => setOpen(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            <nav>
              {items.map(([key, label, Icon, section]) => (
                <div key={key}>
                  {section && <div className="ws-section">{section}</div>}
                  <a
                    onClick={() => setOpen(false)}
                    href={'#' + key}
                    aria-current={key === view ? 'page' : undefined}
                  >
                    <Icon size={18} />
                    {label}
                    {key === 'inbox' && unread > 0 && <b>{unread}</b>}
                  </a>
                </div>
              ))}
            </nav>
            <a className="ws-site" href="/en/">
              <Globe size={18} />
              View website
            </a>
          </aside>
        </>
      )}
      <div className="ws-main">
        {client ? (
          <div className="ws-clientbar">
            <img src="/brand/elcomware-dark.svg" alt="Elcomware" />
            <span>Client view · Demo</span>
            <button className="ws-action" onClick={() => go('projects', id)}>
              Exit preview
            </button>
          </div>
        ) : (
          <header className="ws-header">
            <button className="ws-burger" aria-label="Open navigation" onClick={() => setOpen(true)}>
              <Menu />
            </button>
            <div className="ws-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search people, projects, content…"
                aria-label="Search workspace"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search.trim() && (
                <div>
                  {!matches.length
                    ? 'No results'
                    : matches.map(([name, v, k]) => (
                        <button
                          key={v + k + name}
                          onClick={() => {
                            setSearch('')
                            go(v, k)
                          }}
                        >
                          <small>{items.find((x) => x[0] === v)?.[1]}</small>
                          {name}
                        </button>
                      ))}
                </div>
              )}
            </div>
            <span className="ws-demo">{busy ? 'Saving…' : 'Demo workspace'}</span>
            <button
              className="ws-refresh"
              onClick={() => {
                refresh()
                setSearch('')
              }}
              aria-label="Refresh workspace"
            >
              <RefreshCw size={17} />
            </button>
            <label className="ws-person">
              <span>
                {me.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </span>
              <select
                aria-label="View as team member"
                value={me.id}
                onChange={(e) => {
                  setMember(e.target.value)
                  try {
                    localStorage.setItem('ew-person', e.target.value)
                  } catch {}
                }}
              >
                {state.members.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          </header>
        )}
        <main className="ws-canvas">
          <div className="ws-heading">
            <h1>{title}</h1>
            {view === 'overview' && (
              <a href="/en/contact/" className="ws-action">
                Try a website enquiry
              </a>
            )}
          </div>
          {error && (
            <div className="ws-error" role="alert">
              {error}
              <button
                onClick={() => {
                  setError('')
                  refresh()
                }}
              >
                Refresh
              </button>
            </div>
          )}
          {view === 'overview' ? (
            <Overview {...props} />
          ) : view === 'cms' || view === 'offers' ? (
            <CMS {...props} key={view + id} />
          ) : ['crm', 'proposals', 'contacts'].includes(view) ? (
            <Sales {...props} key={view + id} />
          ) : ['projects', 'board', 'client', 'mine'].includes(view) ? (
            <Delivery {...props} key={view + id + member} />
          ) : ['integrations', 'inbox'].includes(view) ? (
            <Communications {...props} key={view} />
          ) : (
            <Preferences
              {...props}
              reset={async () => {
                if (await save(null, 'Example data restored')) {
                  try {
                    Object.keys(sessionStorage)
                      .filter((k) => k.startsWith('ew-editor:'))
                      .forEach((k) => sessionStorage.removeItem(k))
                  } catch {}
                  setMember('m1')
                  go('overview')
                }
              }}
            />
          )}
        </main>
      </div>
      {notice && (
        <div role="status" className="ws-toast">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}
    </div>
  )
}

function Overview({ state: s, member }: PanelProps) {
  const mine = s.tasks.filter((t) => t.assignee === member && t.status !== 'Done')
  const active = s.projects.filter((p) => p.stage !== 'Complete')
  const leads = s.leads.filter((l) => !['Won', 'Lost'].includes(l.stage))
  const waiting = s.quotes.filter((q) => q.status === 'Shared')
  const metrics: [string, number, View, LucideIcon][] = [
    ['Open enquiries', leads.length, 'crm', Inbox],
    ['Active projects', active.length, 'projects', Layers3],
    ['Assigned to me', mine.length, 'mine', ListChecks],
    ['Awaiting decision', waiting.length, 'proposals', FileText],
  ]
  const phases = ['New', 'Discovery', 'Proposal', 'Won']
  return (
    <div className="ws-overview">
      <div className="ws-metrics">
        {metrics.map(([name, value, v, Icon]) => (
          <a href={'#' + v} key={v}>
            <Icon size={20} />
            <b>{value}</b>
            <span>{name}</span>
          </a>
        ))}
      </div>
      <div className="ws-columns">
        <div>
          <section className="ws-box">
            <div className="ws-row">
              <h2>Sales pipeline</h2>
              <a href="#crm">View pipeline</a>
            </div>
            <div className="ws-bars">
              {phases.map((stage, i) => {
                const count = s.leads.filter((l) => l.stage === stage).length
                return (
                  <a href="#crm" key={stage}>
                    <i
                      style={{
                        width:
                          100 *
                            Math.max(
                              0.12,
                              count /
                                Math.max(
                                  1,
                                  ...phases.map((x) => s.leads.filter((l) => l.stage === x).length),
                                ),
                            ) +
                          '%',
                        background: ['#c9a053', '#559394', '#566d99', '#304764'][i],
                      }}
                    />
                    <span>{stage}</span>
                    <b>{count}</b>
                  </a>
                )
              })}
            </div>
            {s.leads.slice(0, 4).map((l) => (
              <a className="ws-record" href={'#crm/' + l.id} key={l.id}>
                <span>
                  <b>{l.organisation || l.name}</b>
                  <small>{serviceNames[l.service]}</small>
                </span>
                <span>{l.stage}</span>
              </a>
            ))}
          </section>
          <section className="ws-box">
            <div className="ws-row">
              <h2>Project progress</h2>
              <a href="#projects">All projects</a>
            </div>
            {active.map((p) => {
              const tasks = s.tasks.filter((t) => t.projectId === p.id),
                done = tasks.filter((t) => t.status === 'Done').length
              return (
                <a className="ws-project" key={p.id} href={'#board/' + p.id}>
                  <span>
                    <b>{p.name}</b>
                    <small>
                      {done} / {tasks.length} tasks
                    </small>
                  </span>
                  <progress value={done} max={tasks.length || 1} />
                </a>
              )
            })}
            {!active.length && <p>No active projects.</p>}
          </section>
        </div>
        <div>
          <section className="ws-box">
            <div className="ws-row">
              <h2>My next tasks</h2>
              <a href="#mine">My work</a>
            </div>
            {mine
              .sort((a, b) => a.due.localeCompare(b.due))
              .slice(0, 4)
              .map((x) => (
                <a className="ws-record" key={x.id} href={'#mine/' + x.id}>
                  <span>
                    <b>{x.title}</b>
                    <small>{s.projects.find((p) => p.id === x.projectId)?.name}</small>
                  </span>
                  <small>{x.due ? when(x.due) : 'No date'}</small>
                </a>
              ))}
            {!mine.length && <p>You have no open tasks.</p>}
          </section>
          <section className="ws-box">
            <div className="ws-row">
              <h2>Latest activity</h2>
              <Clock size={18} />
            </div>
            {s.events.slice(0, 5).map((e) => (
              <div className="ws-event" key={e.id}>
                <b>{e.body}</b>
                <small>
                  {e.author} · {when(e.at)}
                </small>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}

function Preferences({ state, update, reset }: PanelProps & { reset: () => void }) {
  const [confirm, setConfirm] = useState(false)
  async function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = e.currentTarget,
      d = new FormData(f)
    const name = String(d.get('name')).trim(),
      role = String(d.get('role')).trim()
    if (
      name &&
      role &&
      (await update((s) => s.members.push({ id: uid(), name, role }), 'Added team member'))
    )
      f.reset()
  }
  return (
    <div className="ws-box ws-prefs">
      <h2>Demo team</h2>
      <p>
        Switch members in the header to inspect their assigned work. This preview uses simulated roles
        and fictional data. It does not invite people or create logins.
      </p>
      {state.members.map((person) => (
        <div key={person.id} className="ws-record">
          <b>{person.name}</b>
          <span>{person.role}</span>
        </div>
      ))}
      <form onSubmit={add}>
        <input aria-label="Member name" name="name" required maxLength={55} placeholder="Member name" />
        <input aria-label="Role" name="role" required maxLength={60} placeholder="Role" />
        <button className="ws-action">Add member</button>
      </form>
      <h2>Restore demo data</h2>
      <p>
        This clears changes to all content, enquiries, projects, messages and tasks in this demo. Use
        fictional details only.
      </p>
      {confirm ? (
        <div>
          <button className="ws-action" onClick={reset}>
            Confirm reset
          </button>{' '}
          <button onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      ) : (
        <button className="ws-action" onClick={() => setConfirm(true)}>
          Reset workspace
        </button>
      )}
    </div>
  )
}
export function mount() {
  createRoot(document.getElementById('workspace')!).render(<App />)
}
