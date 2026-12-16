import { useState, useRef, useEffect, useCallback, type SubmitEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  Network,
  ReceiptText,
  FolderOpen,
  ChartNoAxesCombined,
  LifeBuoy,
  Megaphone,
  UsersRound,
  Bell,
  CircleHelp,
  PanelLeft,
  ChevronDown,
  ContactRound,
  ListChecks,
  Inbox,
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
  type LucideIcon,
} from 'lucide-react'
import './shell.css'
import { Dashboard } from './Dashboard'
import { Ecosystem } from './Ecosystem'
import { Operations } from './Operations'
import { Portal, Support } from './Portal'
import { Sales } from './Sales'
import { Communications } from './Communications'
import { CMS } from './CMS'
import { Delivery } from './Delivery'
import { type State, type View, type PanelProps, uid, now } from './model'

type Snapshot = { rev: number; state: State }
const items: [View, string, LucideIcon, string?][] = [
  ['overview', 'Dashboard', LayoutDashboard],
  ['ecosystem', 'Ecosystem', Network],
  ['mine', 'My work', ListChecks],
  ['inbox', 'Inbox', Inbox],
  ['crm', 'Sales pipeline', Kanban, 'CRM'],
  ['contacts', 'Contacts', ContactRound],
  ['proposals', 'Proposals', FileText],
  ['projects', 'Projects', Layers3, 'Delivery'],
  ['board', 'Sprint board', PanelsTopLeft],
  ['documents', 'Documents', FolderOpen],
  ['support', 'Support', LifeBuoy],
  ['portal', 'Client portal', Handshake],
  ['client', 'Client preview', Handshake],
  ['finance', 'Finance', ReceiptText, 'Business'],
  ['team', 'Team', UsersRound],
  ['reports', 'Reporting', ChartNoAxesCombined],
  ['marketing', 'Marketing', Megaphone],
  ['cms', 'Website CMS', Newspaper, 'Publishing'],
  ['offers', 'Offers & pricing', Tags],
  ['integrations', 'Integrations', Plug, 'Settings & tools'],
  ['settings', 'Settings', Settings],
]
const sections: { name: string; links: typeof items }[] = [{ name: '', links: [] }]
for (const row of items) {
  if (row[0] === 'client') continue
  if (row[3]) sections.push({ name: row[3], links: [] })
  sections[sections.length - 1].links.push(row)
}
const groupFor = (v: View) => sections.find((section) => section.links.some(([key]) => key === v))?.name
const route = () => {
  const [v, id = ''] = location.hash.slice(1).split('/')
  return { view: items.find(([key]) => key === v)?.[0] || 'overview', id }
}
const go = (v: View, id = '') => {
  location.hash = v + (id ? '/' + id : '')
}

function providerEvents(old: State, s: State) {
  const emit = (author: string, body: string) => s.events.unshift({ id: uid(), author, body, at: now() })
  if (s.integrations.asana)
    for (const p of s.projects)
      if (!old.projects.some((x) => x.id === p.id)) emit('Asana', 'Project created · ' + p.name)
  if (s.integrations.hubspot)
    for (const l of s.leads)
      if (!old.leads.some((x) => x.id === l.id)) emit('HubSpot', 'New enquiry · ' + l.id)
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
  const [compact, setCompact] = useState(false)
  const [expanded, setExpanded] = useState<string>(() => groupFor(path.view) || 'Delivery')
  useEffect(() => {
    const section = groupFor(path.view)
    if (section) setExpanded(section)
  }, [path.view])
  const searchRef = useRef<HTMLInputElement>(null)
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && searchRef.current) {
        e.preventDefault()
        searchRef.current.focus()
        searchRef.current.select()
      }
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
        <img src="/brand/elcomware.svg" alt="Elcomware" />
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
    ...items.filter(([v]) => v !== 'client').map(([v, name]) => [name, v, ''] as [string, View, string]),
    ...(state.tickets || []).map((x) => [x.title, 'support', x.id] as [string, View, string]),
    ...state.quotes.map((x) => [x.title, 'proposals', x.id] as [string, View, string]),
    ...state.leads.map((l) => [l.organisation + ' · ' + l.name, 'crm', l.id] as [string, View, string]),
    ...state.projects.map((p) => [p.name, 'projects', p.id] as [string, View, string]),
    ...state.entries.map(
      (e) => [e.draft.en.title, e.kind === 'offer' ? 'offers' : 'cms', e.id] as [string, View, string],
    ),
    ...state.tasks.map(
      (x) => [x.title + ' · ' + x.status, 'board', x.projectId] as [string, View, string],
    ),
  ]
  const matches = results
    .filter(([s]) => s.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 6)
  if (view === 'portal')
    return (
      <div className="ws-portal-root">
        {error && (
          <div className="ws-error" role="alert">
            {error} <button onClick={refresh}>Refresh</button>
          </div>
        )}
        <Portal key={id} {...props} />
        {notice && (
          <div className="ws-toast" role="status">
            <CheckCircle2 size={17} />
            {notice}
          </div>
        )}
      </div>
    )
  const client = view === 'client'
  return (
    <div className={'ws-root' + (client ? ' ws-preview' : compact ? ' ws-compact' : '')}>
      {!client && (
        <>
          {open && (
            <button className="ws-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />
          )}
          <aside className={'ws-nav' + (open ? ' ws-open' : '')}>
            <div className="ws-logo">
              <a href="/en/" aria-label="Elcomware website">
                <img src={compact ? '/brand/mark.svg' : '/brand/elcomware.svg'} alt="Elcomware" />
              </a>
              <button onClick={() => setOpen(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            <nav aria-label="Workspace navigation">
              {sections.map(({ name, links }, index) => {
                const visible = expanded === name || !name
                return (
                  <div key={name} className="ws-group">
                    {name && (
                      <button
                        className="ws-group-toggle"
                        aria-controls={'ws-group-' + index}
                        aria-expanded={visible}
                        onClick={() => setExpanded(visible ? '' : name)}
                      >
                        {name}
                        <ChevronDown size={14} />
                      </button>
                    )}
                    <div
                      id={'ws-group-' + index}
                      className={visible ? 'ws-group-links' : 'ws-group-links folded'}
                    >
                      {links.map(([key, label, Icon]) => (
                        <a
                          key={key}
                          onClick={() => setOpen(false)}
                          title={label}
                          aria-label={label}
                          href={'#' + key}
                          aria-current={key === view ? 'page' : undefined}
                        >
                          <Icon size={17} />
                          <span>{label}</span>
                          {key === 'inbox' && unread > 0 && <b>{unread}</b>}
                        </a>
                      ))}
                    </div>
                  </div>
                )
              })}
            </nav>
            <a className="ws-site" href="/en/">
              <Globe size={18} />
              <span>View website</span>
            </a>
          </aside>
        </>
      )}
      <div className="ws-main">
        {client ? (
          <div className="ws-clientbar">
            <img src="/brand/elcomware.svg" alt="Elcomware" />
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
            <button
              className="ws-collapse"
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setCompact(!compact)}
            >
              <PanelLeft size={18} />
            </button>
            <div className="ws-crumb">
              <a href="#overview">Workspace</a>
              <span>/</span>
              {title}
            </div>
            <div className="ws-search">
              <Search size={18} />
              <input
                ref={searchRef}
                type="search"
                placeholder="Search workspace"
                aria-label="Search workspace"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {!search.trim() && <kbd>Ctrl K</kbd>}{' '}
              {search.trim() && (
                <div>
                  {!matches.length
                    ? 'No results'
                    : matches.map(([name, v, k], index) => (
                        <button
                          key={v + k + name + index}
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
            <span className="ws-demo">{busy ? 'Saving…' : 'Demo'}</span>
            <a
              className="ws-guide"
              title="How the workspace works"
              aria-label="Workspace walkthrough"
              href="#ecosystem/journey"
            >
              <CircleHelp size={18} />
            </a>
            <a
              className="ws-alert"
              href="#inbox"
              title="View inbox"
              aria-label={'Inbox, ' + unread + ' unread'}
            >
              <Bell size={18} />
              {unread > 0 && <i />}
            </a>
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
              <span className="ws-me">
                {me.name}
                <small>{me.role}</small>
              </span>
              <ChevronDown size={14} />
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
          {view !== 'overview' && (
            <div className="ws-heading">
              <h1>{view === 'ecosystem' ? 'Elcomware Workspace' : title}</h1>
            </div>
          )}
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
            <Dashboard {...props} />
          ) : view === 'ecosystem' ? (
            <Ecosystem {...props} />
          ) : view === 'support' ? (
            <Support {...props} key={id} />
          ) : ['documents', 'reports', 'team', 'marketing', 'finance'].includes(view) ? (
            <Operations {...props} key={view + id} />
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
