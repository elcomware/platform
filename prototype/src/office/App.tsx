import { AccountMenu, AccountPage, useAccount } from './Account'
import { useState, useRef, useEffect, useCallback, type SubmitEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Building2,
  ClipboardCheck,
  Target,
  ChartGantt,
  Contact,
  Wallet,
  Captions,
  NotebookPen,
  BriefcaseBusiness,
  LayoutDashboard,
  BookOpen,
  ListTree,
  Languages,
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
  LogOut,
  X,
  Globe,
  RefreshCw,
  Search,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react'
import './shell.css'
import {
  SignIn,
  ThemeToggle,
  readSession,
  remember,
  demoAccounts,
  login,
  type Session,
  type Scope,
} from './SignIn'
import { People } from './People'
import { Careers } from './Careers'
import { Strategy } from './Strategy'
import { HelpTip, WorkspaceTooltips } from './HelpTip'
import { Reviews } from './Reviews'
import { Units } from './Units'
import { DocumentStudio } from './DocumentStudio'
import { ProjectControl } from './ProjectControl'
import { ContactSettings } from './ContactFields'
import { Dashboard } from './Dashboard'
import { Pages } from './Pages'
import { Menus } from './Menus'
import { Locales } from './Locales'
import { allowed, roleNames } from '../../scripts/roles.mjs'
import { AccessDenied, Assignments, Permissions, ProjectProgress, RoleDesk } from './RoleDesk'
import { Ecosystem } from './Ecosystem'
import { Operations } from './Operations'
import { Portal, Support } from './Portal'
import { Sales } from './Sales'
import { Communications } from './Communications'
import { CMS } from './CMS'
import { Delivery } from './Delivery'
import { type State, type View, type PanelProps, uid, now } from './model'

import './suite.css'
import './light.css'
import './finish.css'
type Snapshot = { rev: number; state: State }
const items: [View, string, LucideIcon, string?][] = [
  ['account', 'My account', ContactRound],
  ['overview', 'Dashboard', LayoutDashboard],
  ['ecosystem', 'Ecosystem', Network],
  ['mine', 'My work', ListChecks],
  ['inbox', 'Inbox', Inbox],
  ['strategy', 'Strategy', Target, 'Direction'],
  ['units', 'Business units', Building2],
  ['crm', 'Sales pipeline', Kanban, 'CRM'],
  ['contacts', 'Contacts', ContactRound],
  ['proposals', 'Proposals', FileText],
  ['projects', 'Projects', Layers3, 'Delivery'],
  ['board', 'Sprint board', PanelsTopLeft],
  ['control', 'Project controls', ChartGantt],
  ['documents', 'Documents', FolderOpen],
  ['support', 'Support', LifeBuoy],
  ['portal', 'Client portal', Handshake],
  ['client', 'Client preview', Handshake],
  ['finance', 'Finance', ReceiptText, 'Business'],

  ['reports', 'Reporting', ChartNoAxesCombined],
  ['marketing', 'Marketing', Megaphone],
  ['people', 'People & hiring', Contact, 'People'],
  ['team', 'Team', UsersRound],
  ['payroll', 'Payroll & slips', Wallet],
  ['reviews', 'Performance', NotebookPen],
  ['careers', 'Careers', BriefcaseBusiness],
  ['studio', 'Document studio', Captions, 'Publishing'],
  ['cms', 'Website CMS', Newspaper],
  ['pages', 'Page builder', BookOpen],
  ['menus', 'Menu builder', ListTree],
  ['locales', 'Locale builder', Languages],
  ['offers', 'Offers & pricing', Tags],
  ['integrations', 'Integrations', Plug, 'Settings & tools'],
  ['settings', 'Settings', Settings],
]
const sections: { name: string; links: typeof items }[] = [{ name: '', links: [] }]
for (const row of items) {
  if (row[0] === 'account' || row[0] === 'client') continue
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

function App() {
  const [path, setPath] = useState(route)
  const [staff, setStaff] = useState(() => readSession('staff'))
  const [client, setClient] = useState(() => readSession('client'))
  const portal = path.view === 'portal'
  const scope: Scope = portal ? 'client' : 'staff'
  const current = portal ? client : staff
  useEffect(() => {
    function navigate() {
      setPath(route())
      window.scrollTo(0, 0)
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) {
        setStaff(readSession('staff'))
        setClient(readSession('client'))
        navigate()
      }
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('pageshow', restore)
    }
  }, [])
  function enter(next: Session | null) {
    if (current)
      void fetch('/api/logout', {
        method: 'POST',
        headers: { 'X-Workspace-Session': current.token },
      }).catch(() => {})
    remember(scope, next)
    if (portal) setClient(next)
    else setStaff(next)
    if (!next || current) history.replaceState(null, '', portal ? '#portal' : '#overview')
    setPath(route())
    window.scrollTo(0, 0)
  }
  if (path.view === 'careers')
    return (
      <>
        <div className="ew-careerbar">
          <a href="/en/" className="suite-row">
            <img src="/brand/mark.svg" width="48" alt="" />
            Elcomware
          </a>
          <a href="#overview">Team workspace</a>
          <ThemeToggle />
        </div>
        <Careers />
      </>
    )
  if (!current) return <SignIn key={scope} enter={enter} scope={scope} />
  return (
    <Workspace
      key={scope + current.token}
      token={current.token}
      path={path}
      member={portal ? '' : current.id}
      enter={enter}
    />
  )
}

function Workspace({
  token,
  path,
  member,
  enter,
}: {
  path: ReturnType<typeof route>
  member: string
  token: string
  enter: (session: Session | null) => void
}) {
  const portal = path.view === 'portal'
  const account = useAccount(token, !portal)
  const endpoint = portal ? '/api/portal' : '/api/state'
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [busy, setBusy] = useState(false),
    [open, setOpen] = useState(false)
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [search, setSearch] = useState('')
  const [compact, setCompact] = useState(false)
  const [expanded, setExpanded] = useState(() => groupFor(path.view) || '')
  useEffect(() => {
    setExpanded(groupFor(path.view) || '')
    setOpen(false)
    setSearch('')
  }, [path])
  const searchRef = useRef<HTMLInputElement>(null)
  const burgerRef = useRef<HTMLButtonElement>(null)
  const closeNavRef = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLElement>(null)
  // Reveal the selected tab on narrow screens without moving the page or the focus.
  useEffect(() => {
    const region = canvas.current
    if (!region) return
    const reveal = () => {
      for (const strip of region.querySelectorAll<HTMLElement>('.ws-view-strip')) {
        if (strip.scrollWidth <= strip.clientWidth) continue
        const active = strip.querySelector<HTMLElement>(
          ':scope > :is([aria-pressed="true"], [aria-selected="true"], [aria-current="page"], .active)',
        )
        if (!active) continue
        const box = strip.getBoundingClientRect()
        const tab = active.getBoundingClientRect()
        if (tab.left < box.left + 4) strip.scrollLeft += tab.left - box.left - 5
        else if (tab.right > box.right - 4) strip.scrollLeft += tab.right - box.right + 5
      }
    }
    reveal()
    const observer = new MutationObserver(reveal)
    region.querySelectorAll('.ws-view-strip').forEach((strip) =>
      observer.observe(strip, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current'],
      }),
    )
    window.addEventListener('resize', reveal)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', reveal)
    }
  }, [path, compact, !!snapshot])
  const lock = useRef(false)
  useEffect(() => {
    if (!open) return
    const media = window.matchMedia('(max-width: 960px)')
    function resized() {
      if (!media.matches) setOpen(false)
    }
    media.addEventListener('change', resized)
    closeNavRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      media.removeEventListener('change', resized)
      document.body.style.overflow = previous
      burgerRef.current?.focus({ preventScroll: true })
    }
  }, [open])
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('.ws-search')) setSearch('')
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  const { view, id } = path
  const refresh = useCallback(async () => {
    if (lock.current || document.hidden) return
    try {
      const r = await fetch(endpoint, {
        cache: 'no-store',
        headers: { 'X-Workspace-Session': token },
      })
      if (r.status === 403) {
        setError('This demo member is unavailable. Choose a different role.')
        setSnapshot(undefined)
        return
      }
      if (!r.ok) throw Error()
      const result: Snapshot = await r.json()
      if (!lock.current)
        setSnapshot((previous) => (!previous || result.rev > previous.rev ? result : previous))
      setError((old) => (old.startsWith('Connection') ? '' : old))
    } catch {
      setError('Connection unavailable. Check the demo server and retry.')
    }
  }, [member, endpoint, token])
  async function switchMember(next: string) {
    if (lock.current) return
    if (!next) {
      enter(null)
      return
    }
    lock.current = true
    setBusy(true)
    try {
      const account = (await demoAccounts('staff')).find((x) => x.id === next)
      if (!account) throw Error()
      enter(await login('staff', account.email, account.password))
    } catch (e) {
      if (e instanceof Error && e.name === 'Challenge') {
        setError('This account requires two-factor authentication. Sign out and sign in with your code.')
        return
      }
      setError('This demo seat is unavailable. Refresh and try again.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    refresh()
    const timer = window.setInterval(refresh, 7500)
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
    window.addEventListener('focus', refresh)
    window.addEventListener('keydown', key)
    return () => {
      window.clearInterval(timer)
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
        <h1>{error || (portal ? 'Opening the client portal…' : 'Opening the workspace…')}</h1>
        {error && !error.startsWith('This demo member') && (
          <button className="ws-action" onClick={refresh}>
            Retry
          </button>
        )}
        <button onClick={() => enter(null)}>Sign out</button>
        <a href="/en/">Back to website</a>
      </div>
    )
  const { state, rev } = snapshot
  const me = state.members.find((x) => x.id === member)
  const can = (target: View) =>
    portal ? target === 'portal' : !!me && (target === 'account' || allowed(me.role, target))
  const director = can('settings')
  const onboarding = view === 'people' && (id === 'onboarding' || id.startsWith('onboarding-'))
  const authorised = can(view)
  const visibleSections = sections
    .map((section) => ({
      ...section,
      links: section.links.filter(([v]) => can(v)),
    }))
    .filter(({ links }) => links.length)

  async function save(draft: State | null, message: string) {
    if (lock.current || !authorised || (portal && !draft)) return false
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const r = await fetch(draft ? endpoint : '/api/reset', {
        method: draft ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Workspace-Session': token },
        body: JSON.stringify({ rev, state: draft, note: message.slice(0, 180) }),
      })
      if (!r.ok) {
        if (r.status === 403)
          throw Error('Your role cannot make that change. Refresh to review your access.')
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
    if (director && me) {
      draft.events.unshift({ id: uid(), at: now(), author: me.name, body: message })
      draft.events = draft.events.slice(0, 250)
    }
    return save(draft, message)
  }
  const props = { state, update, go, view, member, id }
  if (portal)
    return (
      <div className="ws-portal-root">
        <WorkspaceTooltips />
        {error && (
          <div className="ws-error" role="alert">
            {error} <button onClick={refresh}>Refresh</button>
          </div>
        )}
        <Portal key={id} {...props} logout={() => enter(null)} />
        {notice && (
          <div className="ws-toast" role="status">
            <CheckCircle2 size={17} />
            {notice}
          </div>
        )}
      </div>
    )
  if (!me)
    return (
      <div className="ws-wait">
        <h1>Demo member unavailable</h1>
        <button onClick={() => enter(null)}>Sign out</button>
      </div>
    )
  const title = onboarding ? 'Onboarding' : items.find(([v]) => v === view)![1]
  const unread = state.messages.filter((x) => !x.read && x.from === 'client').length
  const results: [string, View, string][] = [
    ['Onboarding', 'people', 'onboarding'],
    ...(director || me.role === 'People Officer'
      ? [['Hiring and applications', 'people', 'hiring'] as [string, View, string]]
      : []),
    ...items.filter(([v]) => v !== 'client').map(([v, name]) => [name, v, ''] as [string, View, string]),
    ...(state.tickets || []).map((x) => [x.title, 'support', x.id] as [string, View, string]),
    ...state.quotes.map((x) => [x.title, 'proposals', x.id] as [string, View, string]),
    ...state.leads.map((l) => [l.organisation + ' · ' + l.name, 'crm', l.id] as [string, View, string]),
    ...state.projects.map((p) => [p.name, 'projects', p.id] as [string, View, string]),
    ...state.entries.map(
      (e) => [e.draft.en.title, e.kind === 'offer' ? 'offers' : 'cms', e.id] as [string, View, string],
    ),
    ...state.tasks.map(
      (x) =>
        [
          x.title + ' · ' + x.status,
          ...(x.assignee === member
            ? ['mine', x.id]
            : can('board')
              ? ['board', 'task-' + x.id]
              : ['projects', x.projectId]),
        ] as [string, View, string],
    ),
  ]
  const matches = results
    .filter(([s, v]) => can(v) && s.toLowerCase().includes(search.trim().toLowerCase()))
    .slice(0, 6)
  const client = authorised && view === 'client'
  return (
    <div className={'ws-root' + (client ? ' ws-preview' : compact ? ' ws-compact' : '')}>
      <WorkspaceTooltips key={view + id} />
      {!client && (
        <>
          {open && (
            <button
              className="ws-scrim"
              tabIndex={-1}
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
            />
          )}
          <aside
            id="workspace-sidebar"
            className={'ws-nav' + (open ? ' ws-open' : '')}
            role={open ? 'dialog' : undefined}
            aria-modal={open || undefined}
            aria-label="Workspace menu"
            onKeyDown={(event) => {
              if (!open || event.key !== 'Tab') return
              const links = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>('a,button'),
              ).filter((control) => control.getClientRects().length && !control.matches(':disabled'))
              const first = links[0],
                last = links[links.length - 1]
              if (event.shiftKey && event.target === first) {
                event.preventDefault()
                last.focus()
              }
              if (!event.shiftKey && event.target === last) {
                event.preventDefault()
                first.focus()
              }
            }}
          >
            <div className="ws-logo">
              <a href="/en/" aria-label="Elcomware website">
                <img src={compact ? '/brand/mark.svg' : '/brand/elcomware.svg'} alt="Elcomware" />
              </a>
              <button ref={closeNavRef} onClick={() => setOpen(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            <nav aria-label="Workspace navigation">
              {visibleSections.map(({ name, links }, index) => {
                const visible = expanded === name || !name
                return (
                  <div key={name} className="ws-group">
                    {name && (
                      <button
                        className="ws-group-toggle"
                        data-active={(groupFor(view) === name && !visible) || undefined}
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
                      {links.flatMap(([key, label, Icon]) => {
                        const link = (
                          name: string,
                          href: string,
                          Glyph: LucideIcon,
                          current: boolean,
                        ) => (
                          <a
                            key={href}
                            onClick={() => setOpen(false)}
                            data-tip={compact ? name : undefined}
                            aria-label={name}
                            href={href}
                            aria-current={current ? 'page' : undefined}
                          >
                            <Glyph size={17} />
                            <span>{name}</span>
                            {key === 'inbox' && unread > 0 && <b>{unread}</b>}
                          </a>
                        )
                        const main = link(
                          label,
                          key === 'careers' ? '/en/careers/' : '#' + key,
                          Icon,
                          key === view && !onboarding,
                        )
                        return key === 'people'
                          ? [main, link('Onboarding', '#people/onboarding', ClipboardCheck, onboarding)]
                          : [main]
                      })}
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
      <div className="ws-main" inert={open}>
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
            <button
              className="ws-burger"
              ref={burgerRef}
              aria-label="Open navigation"
              aria-controls="workspace-sidebar"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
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
              <strong>{title}</strong>
            </div>
            <div
              className="ws-search"
              onKeyDown={(event) => {
                if (!search.trim()) return
                const input = searchRef.current
                if (event.key === 'Escape') {
                  input?.focus()
                  return
                }
                const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
                if (!buttons.length) return
                const index = buttons.findIndex((b) => b === event.target)
                if (event.key === 'Enter' && event.target === input && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  buttons[0].click()
                } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault()
                  const next = index + (event.key === 'ArrowDown' ? 1 : -1)
                  if (index < 0 && event.key === 'ArrowUp') buttons[buttons.length - 1].focus()
                  else (buttons[next] || input)?.focus()
                }
              }}
              onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
                  setSearch('')
              }}
            >
              <Search size={18} />
              <input
                ref={searchRef}
                type="search"
                placeholder="Search workspace"
                aria-label="Search workspace"
                aria-keyshortcuts="Control+K Meta+K"
                aria-controls={search.trim() ? 'workspace-results' : undefined}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {!search.trim() && <kbd>Ctrl K</kbd>}{' '}
              {search.trim() && (
                <div id="workspace-results">
                  {!matches.length
                    ? 'No results'
                    : matches.map(([name, v, k], index) => (
                        <button
                          key={v + k + name + index}
                          onClick={() => {
                            setSearch('')
                            go(v, k)
                            canvas.current?.focus({ preventScroll: true })
                          }}
                        >
                          <small>{items.find((x) => x[0] === v)?.[1]}</small>
                          {name}
                        </button>
                      ))}
                </div>
              )}
            </div>
            <ThemeToggle
              key={account.data?.profile.theme}
              onTheme={(theme) =>
                account.change('save', { profile: { ...account.data?.profile, theme } })
              }
            />
            <span className="ws-demo">{busy ? 'Saving…' : 'Demo'}</span>
            {can('ecosystem') && (
              <a
                className="ws-guide"
                data-tip="How the workspace works"
                aria-label="Workspace walkthrough"
                href="#ecosystem/journey"
              >
                <CircleHelp size={18} />
              </a>
            )}
            {can('inbox') && (
              <a
                className="ws-alert"
                href="#inbox"
                data-tip="View inbox"
                aria-label={'Inbox, ' + unread + ' unread'}
              >
                <Bell size={18} />
                {unread > 0 && account.data?.profile.badge !== 'off' && <i />}
              </a>
            )}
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
            <AccountMenu
              me={me}
              account={account}
              members={state.members}
              busy={busy}
              switchMember={switchMember}
            />
            <button
              className="ws-signout"
              data-tip="Sign out"
              aria-label="Sign out"
              disabled={busy}
              onClick={() => switchMember('')}
            >
              <LogOut size={17} />
            </button>
          </header>
        )}
        <main className="ws-canvas" ref={canvas} tabIndex={-1} key={me.id + me.role}>
          {authorised && view !== 'overview' && (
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
          {!authorised ? (
            <AccessDenied role={me.role} title={title} />
          ) : view === 'account' ? (
            <AccountPage account={account} id={id} me={me} logout={() => switchMember('')} />
          ) : view === 'overview' ? (
            director ? (
              <Dashboard {...props} />
            ) : (
              <RoleDesk {...props} links={items} />
            )
          ) : view === 'strategy' ? (
            <Strategy {...props} />
          ) : view === 'units' ? (
            <Units {...props} key={id} />
          ) : view === 'people' || view === 'payroll' ? (
            <People {...props} key={view + id} />
          ) : view === 'reviews' ? (
            <Reviews {...props} key={id} />
          ) : view === 'studio' ? (
            <DocumentStudio {...props} key={id} />
          ) : view === 'control' ? (
            <ProjectControl {...props} key={id} />
          ) : view === 'mine' && !can('board') ? (
            <Assignments {...props} key={id} />
          ) : view === 'projects' && !can('board') ? (
            <ProjectProgress {...props} />
          ) : view === 'pages' ? (
            <Pages {...props} key={id} />
          ) : view === 'menus' ? (
            <Menus {...props} key={id} />
          ) : view === 'locales' ? (
            <Locales {...props} key={id} />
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
                  switchMember('m1')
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

function Preferences({ state, member, update, reset, id, go }: PanelProps & { reset: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const tabs = [
    ['organisation', 'Organisation', Building2],
    ['access', 'Team access', UsersRound],
    ['permissions', 'Permissions', ListChecks],
    ['reset', 'Restore demo', RefreshCw],
  ] as const
  const active = tabs.find((t) => t[0] === id)?.[0] ?? 'organisation'
  const [term, filter] = useState('')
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
    <div className="ws-set">
      <nav aria-label="Settings sections" className="suite-tabs ws-view-strip">
        {tabs.map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={active === key}
            onClick={() => {
              setConfirm(false)
              go('settings', key)
            }}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>
      <div className="ws-box ws-prefs">
        <div hidden={active !== 'organisation'}>
          <ContactSettings state={state} member={member} update={update} />
        </div>
        {active === 'access' && (
          <section>
            <div className="suite-head">
              <div className="suite-row">
                <h2>Team access</h2>
                <HelpTip label="team access">
                  Each role controls the screens and records a team member can use. Select a name in the
                  workspace header to try that person’s view.
                </HelpTip>
              </div>
              <input
                type="search"
                placeholder="Find name or role"
                aria-label="Find name or role"
                value={term}
                onChange={(e) => filter(e.target.value)}
              />
            </div>
            <p>Role changes save immediately. All accounts are simulated.</p>
            <div className="ws-seat-grid">
              {state.members
                .filter((m) => (m.name + ' ' + m.role).toLowerCase().includes(term.trim().toLowerCase()))
                .map((person) => (
                  <div key={person.id} className="ws-record">
                    <b>{person.name}</b>
                    {person.id === member || person.id === 'm1' ? (
                      <span>{person.role}</span>
                    ) : (
                      <select
                        aria-label={'Role for ' + person.name}
                        value={person.role}
                        onChange={(event) => {
                          const role = event.target.value
                          void update((draft) => {
                            draft.members.find((m) => m.id === person.id)!.role = role
                          }, 'Updated role for ' + person.name)
                        }}
                      >
                        {roleNames.map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
            </div>
            <form onSubmit={add}>
              <input
                aria-label="Member name"
                name="name"
                required
                maxLength={55}
                placeholder="Member name"
              />
              <select aria-label="Role" name="role" required defaultValue="Volunteer">
                {roleNames.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <button className="ws-action">Add member</button>
            </form>
          </section>
        )}
        {active === 'permissions' && <Permissions roles={roleNames} links={items} />}
        {active === 'reset' && (
          <section>
            <h2>Restore demo data</h2>
            <p>
              This clears changes to all content, enquiries, projects, messages and tasks in this demo.
              Use fictional details only.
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
          </section>
        )}
      </div>
    </div>
  )
}
export function mount() {
  createRoot(document.getElementById('workspace')!).render(<App />)
}
