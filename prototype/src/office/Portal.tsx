import { useEffect, useState, type ReactNode, type SubmitEvent } from 'react'
import {
  CalendarDays,
  Check,
  CheckCheck,
  CircleCheck,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  MessagesSquare,
  Plus,
  Search,
  Send,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  money,
  now,
  uid,
  type Activity,
  type PanelProps,
  type Project,
  type State,
  type Version,
} from './model'
import './portal.css'

type Ticket = NonNullable<State['tickets']>[number]
type Scene = PanelProps & { project: Project }
type Screen = 'Summary' | 'Deliverables' | 'Messages' | 'Support'
const screens: [Screen, LucideIcon][] = [
  ['Summary', LayoutDashboard],
  ['Deliverables', FolderOpen],
  ['Messages', MessagesSquare],
  ['Support', LifeBuoy],
]
const stages = ['Discover', 'Develop', 'Deploy', 'Complete']
const ticketStates = ['Open', 'In progress', 'Resolved'] as const
const date = (at: string, time = false) => {
  if (!at) return 'To be agreed'
  return new Date(at).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric', timeZone: 'UTC' }),
  })
}
const nameFor = (s: State, id: string) => s.members.find((m) => m.id === id)?.name || 'Elcomware team'
const link = (raw: string) => {
  try {
    const parsed = new URL(raw, location.origin)
    if (
      (/^https?:\/\//i.test(raw) || (raw.startsWith('/') && parsed.origin === location.origin)) &&
      ['https:', 'http:'].includes(parsed.protocol)
    )
      return parsed.href
  } catch {
    return
  }
}
const initials = (who: string) =>
  who
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase()
function Status({ label }: { label: string }) {
  return (
    <span
      className="cp-status"
      data-tone={
        ['Approved', 'Resolved', 'Paid'].includes(label)
          ? 'ok'
          : label === 'Changes requested'
            ? 'change'
            : 'active'
      }
    >
      {label}
    </span>
  )
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="cp-empty">{children}</div>
}
function Thread({ items, client }: { items: Activity[]; client: string }) {
  return (
    <div className="cp-thread">
      {items.map((m) => (
        <article key={m.id}>
          <span className={'cp-avatar' + (m.author === client ? ' cp-gilt' : '')}>
            {initials(m.author)}
          </span>
          <div>
            <div className="cp-row">
              <strong>{m.author}</strong>
              <time dateTime={m.at}>{date(m.at, true)}</time>
            </div>
            <p>{m.body}</p>
          </div>
        </article>
      ))}
    </div>
  )
}

function Composer({
  label,
  save,
  review = false,
}: {
  label: string
  save: (text: string, decision?: Version['status']) => Promise<boolean>
  review?: boolean
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function send(decision?: Version['status']) {
    const value = text.trim()
    if (busy || (!value && decision !== 'Approved')) return
    setBusy(true)
    const ok = await save(value, decision)
    if (ok) setText('')
    setError(!ok)
    setBusy(false)
  }
  return (
    <form
      className="cp-compose"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <label>
        {label}
        <textarea
          placeholder={
            review ? 'Describe any changes you need, or approve this version below.' : 'Write a message…'
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={1400}
          disabled={busy}
        />
      </label>
      <div className="cp-actions">
        <button
          type="submit"
          className={review ? 'cp-btn' : 'cp-btn cp-action'}
          disabled={busy || !text.trim()}
        >
          <Send />
          {review ? 'Comment' : 'Send message'}
        </button>
        {review && (
          <>
            <button
              className="cp-btn"
              type="button"
              disabled={busy || !text.trim()}
              onClick={() => send('Changes requested')}
            >
              Request changes
            </button>
            <button
              className="cp-btn cp-action"
              type="button"
              disabled={busy}
              onClick={() => send('Approved')}
            >
              <Check />
              Approve version
            </button>
          </>
        )}
      </div>
      {error && <p role="alert">Could not save this response. Check your connection and try again.</p>}
    </form>
  )
}

function Files({
  scene,
  versions,
  selected,
  onSelect,
}: {
  scene: Scene
  versions: Version[]
  selected: string
  onSelect: (id: string) => void
}) {
  const { project, update } = scene
  const item = versions.find((x) => x.id === selected) ?? versions[0]
  if (!item) return <Empty>Your team will share the first deliverable here when it is ready.</Empty>
  const href = item.url ? link(item.url) : undefined
  return (
    <div className="cp-columns">
      <section className="cp-card cp-list">
        <h2>
          Shared files <span>{versions.length}</span>
        </h2>
        {versions.map((v) => (
          <button
            className="cp-choice"
            key={v.id}
            onClick={() => onSelect(v.id)}
            aria-pressed={v.id === item.id}
          >
            <strong>{v.title}</strong>
            <Status label={v.status} />
            <time>{date(v.created)}</time>
          </button>
        ))}
      </section>
      <section className="cp-card cp-details" key={item.id}>
        <div className="cp-split">
          <h2>{item.title}</h2>
          <Status label={item.status} />
        </div>
        <p>{item.description}</p>
        {href && (
          <a className="cp-btn" href={href} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            Open deliverable
          </a>
        )}
        <Thread client={project.client} items={item.comments} />
        <Composer
          label="Your feedback"
          review={item.status !== 'Approved'}
          save={(text, decision) =>
            update((d) => {
              const version = d.projects
                .find((p) => p.id === project.id && p.clientAccess)
                ?.versions.find((v) => v.id === item.id && v.shared)
              if (!version) return
              if (decision) version.status = decision
              version.comments.push({
                id: uid(),
                author: project.client,
                at: now(),
                body: [decision, text].filter(Boolean).join(' · '),
              })
            }, decision ?? 'Comment posted')
          }
        />
      </section>
    </div>
  )
}

function NewTicket({
  scene,
  close,
  onCreated,
}: {
  scene: Scene
  close: () => void
  onCreated: (id: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    const body = String(data.get('body') ?? '').trim()
    if (!title || !body) {
      setError('Enter a subject and describe your request.')
      return
    }
    const id = uid()
    setBusy(true)
    const ok = await scene.update((d) => {
      const p = d.projects.find((x) => x.id === scene.project.id && x.clientAccess)
      if (!p) return
      ;(d.tickets ??= []).unshift({
        id,
        projectId: p.id,
        owner: p.owner,
        title,
        body,
        status: 'Open',
        at: now(),
        replies: [],
      })
    }, 'Support request opened')
    if (ok) {
      onCreated(id)
      return
    }
    setError('Could not send your request. Please retry.')
    setBusy(false)
  }
  return (
    <form className="cp-details cp-card" onSubmit={submit}>
      <div className="cp-split">
        <h2>New support request</h2>
        <button className="cp-btn" aria-label="Cancel request" type="button" onClick={close}>
          <X />
        </button>
      </div>
      <label>
        Subject
        <input name="title" required maxLength={120} placeholder="What do you need help with?" />
      </label>
      <label>
        Details
        <textarea
          name="body"
          rows={5}
          required
          maxLength={1400}
          placeholder="Explain what happened and what you expected. Use fictional details only."
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="cp-btn cp-action" disabled={busy}>
        <Send />
        Send request
      </button>
    </form>
  )
}

function Tickets({
  props,
  scene,
  initialTicket = '',
}: {
  props: PanelProps
  scene?: Scene
  initialTicket?: string
}) {
  const { state, update, id, member, go } = props
  const [selected, setSelected] = useState(initialTicket)
  const [creating, setCreating] = useState(false)
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const projectFor = (t: Ticket) => state.projects.find((p) => p.id === t.projectId)
  const tickets = (state.tickets ?? []).filter((t) => !scene || t.projectId === scene.project.id)
  const filtered = tickets.filter(
    (t) =>
      (filter === 'All' || t.status === filter) &&
      [t.title, t.body, projectFor(t)?.client, projectFor(t)?.name]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  const ticket = filtered.find((t) => t.id === (scene ? selected : id)) ?? filtered[0]
  const project = ticket && projectFor(ticket)
  function select(ticketId: string) {
    setCreating(false)
    if (scene) setSelected(ticketId)
    else go('support', ticketId)
  }
  async function change(fields: Partial<Pick<Ticket, 'status' | 'owner'>>, message: string) {
    const ok = await update((d) => {
      const t = d.tickets?.find((x) => x.id === ticket.id)
      if (t) Object.assign(t, fields)
    }, message)
    if (ok && fields.status) {
      setFilter('All')
      select(ticket.id)
    }
  }
  return (
    <>
      <div className="cp-toolbar">
        <label className="cp-search">
          <Search />
          <input
            type="search"
            aria-label="Search requests"
            placeholder="Search requests"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select aria-label="Filter requests" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['All', ...ticketStates].map((status) => (
            <option value={status} key={status}>
              {status === 'All' ? 'All requests' : status} (
              {tickets.filter((t) => status === 'All' || t.status === status).length})
            </option>
          ))}
        </select>
        {scene && (
          <button className="cp-btn cp-action" onClick={() => setCreating(true)}>
            <Plus />
            New request
          </button>
        )}
      </div>
      <div className="cp-columns">
        <section className="cp-card cp-list">
          <h2>
            {scene ? 'Your requests' : 'Support queue'} <span>{filtered.length}</span>
          </h2>
          {filtered.map((t) => (
            <button
              className="cp-choice"
              key={t.id}
              aria-pressed={!creating && ticket?.id === t.id}
              onClick={() => select(t.id)}
            >
              {!scene && <small>{projectFor(t)?.client ?? 'Unknown project'}</small>}
              <strong>{t.title}</strong>
              <Status label={t.status} />
              <time>{date(t.at)}</time>
            </button>
          ))}
          {!filtered.length && (
            <Empty>{tickets.length ? 'No matching requests.' : 'No requests yet.'}</Empty>
          )}
        </section>
        {creating && scene ? (
          <NewTicket
            scene={scene}
            close={() => setCreating(false)}
            onCreated={(newId) => {
              setQuery('')
              setFilter('All')
              select(newId)
            }}
          />
        ) : !ticket || !project ? (
          <Empty>
            {scene
              ? 'Open a request for help with this project.'
              : 'Requests from the client portal will appear here.'}
          </Empty>
        ) : (
          <section className="cp-card cp-details" key={ticket.id}>
            <div className="cp-split">
              <h2>{ticket.title}</h2>
              <Status label={ticket.status} />
            </div>
            {scene ? (
              <p>Assigned to {nameFor(state, ticket.owner)}</p>
            ) : (
              <>
                <button className="cp-text" onClick={() => go('projects', project.id)}>
                  {project.name}
                  <ChevronRight />
                </button>
                <div className="cp-assign">
                  <label>
                    Assigned to
                    <select
                      value={ticket.owner}
                      onChange={(e) => change({ owner: e.target.value }, 'Request owner updated')}
                    >
                      <option value="">Unassigned</option>
                      {state.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Request status
                    <select
                      value={ticket.status}
                      onChange={(e) =>
                        change({ status: e.target.value as Ticket['status'] }, 'Request status updated')
                      }
                    >
                      {ticketStates.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            <Thread
              client={project.client}
              items={[
                { author: project.client, body: ticket.body, at: ticket.at, id: ticket.id },
                ...(ticket.replies ?? []),
              ]}
            />
            <Composer
              label={scene ? 'Reply to support' : 'Reply to client'}
              save={(text) =>
                update((d) => {
                  const item = d.tickets?.find((t) => t.id === ticket.id)
                  if (!item) return
                  ;(item.replies ??= []).push({
                    id: uid(),
                    author: scene ? project.client : nameFor(state, member),
                    body: text,
                    at: now(),
                  })
                  if (scene && item.status === 'Resolved') item.status = 'Open'
                }, 'Support reply posted')
              }
            />
            {scene && ticket.status === 'Resolved' && <small>Replying reopens this request.</small>}
          </section>
        )}
      </div>
    </>
  )
}

export function Support(props: PanelProps) {
  return (
    <div className="ewcp">
      <Tickets props={props} />
    </div>
  )
}

function ClientSpace(scene: Scene) {
  const { project: p, state, update } = scene
  const [screen, setScreen] = useState<Screen>('Summary')
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen])
  const [selected, setSelected] = useState('')
  const lead = state.leads.find((l) => l.id === p.leadId)
  const messages = lead
    ? state.messages
        .filter((m) => m.leadId === lead.id)
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((m) => ({ ...m, author: m.from === 'team' ? 'Elcomware' : p.client }))
    : []
  const files = p.versions.filter((v) => v.shared).sort((a, b) => b.created.localeCompare(a.created))
  const pending = files.filter((v) => v.status === 'Pending')
  const tasks = state.tasks.filter((t) => t.projectId === p.id)
  const done = tasks.filter((t) => t.status === 'Done').length
  const progress = tasks.length ? Math.round((100 * done) / tasks.length) : 0
  const tickets = (state.tickets ?? []).filter((t) => t.projectId === p.id)
  const invoices = (state.invoices ?? []).filter((i) => i.projectId === p.id && i.status !== 'Draft')
  const owner = nameFor(state, p.owner)
  const recent = [
    ...messages.map((m) => ({
      id: m.id,
      at: m.at,
      title: 'Message from ' + m.author,
      screen: 'Messages' as const,
    })),
    ...files.flatMap((v) => [
      {
        id: v.id,
        target: v.id,
        at: v.created,
        title: 'Shared ' + v.title,
        screen: 'Deliverables' as const,
      },
      ...v.comments.map((c) => ({
        id: c.id,
        target: v.id,
        at: c.at,
        title: c.author + ' replied on ' + v.title,
        screen: 'Deliverables' as const,
      })),
    ]),
    ...tickets.flatMap((t) => [
      {
        id: t.id,
        target: t.id,
        at: t.at,
        title: 'Request opened · ' + t.title,
        screen: 'Support' as const,
      },
      ...(t.replies ?? []).map((r) => ({
        id: r.id,
        target: t.id,
        at: r.at,
        title: r.author + ' replied to ' + t.title,
        screen: 'Support' as const,
      })),
    ]),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4)
  function openFile(id: string) {
    setSelected(id)
    setScreen('Deliverables')
  }
  return (
    <>
      <div className="cp-mast">
        <div>
          <span className="cp-eyebrow">{p.client}</span>
          <h1>{p.name}</h1>
        </div>
        <div className="cp-row">
          <CalendarDays />
          <div>
            <small>Target delivery</small>
            <strong>{date(p.due)}</strong>
          </div>
        </div>
      </div>
      <nav aria-label="Client portal" className="cp-nav">
        {screens.map(([label, Icon]) => (
          <button
            key={label}
            onClick={() => setScreen(label)}
            aria-current={screen === label ? 'page' : undefined}
          >
            <Icon />
            {label}
            {label === 'Deliverables' && pending.length > 0 && <span>{pending.length}</span>}
          </button>
        ))}
      </nav>
      {screen === 'Summary' && (
        <div className="cp-home">
          <div className="cp-stack">
            <section className="cp-card cp-details cp-journey">
              <div className="cp-split">
                <h2>Project progress</h2>
                <Status label={p.stage} />
              </div>
              <ol>
                {stages.map((stage, i) => (
                  <li
                    key={stage}
                    aria-current={stage === p.stage ? 'step' : undefined}
                    data-reached={i <= stages.indexOf(p.stage)}
                  >
                    <span>
                      {i < stages.indexOf(p.stage) || p.stage === 'Complete' ? <Check /> : <i />}
                    </span>
                    {stage}
                  </li>
                ))}
              </ol>
              <div className="cp-split">
                <small>
                  {done} of {tasks.length} tasks complete
                </small>
                <strong>{progress}%</strong>
              </div>
              <progress value={progress} max={100} aria-label="Tasks completed" />
            </section>
            <section className="cp-card cp-details">
              <div className="cp-split">
                <h2>{pending.length ? 'Ready for your review' : 'Deliverables'}</h2>
                <button className="cp-text" onClick={() => setScreen('Deliverables')}>
                  View all <ChevronRight />
                </button>
              </div>
              {files.length ? (
                (pending.length ? pending : files).slice(0, 3).map((v) => (
                  <button className="cp-file" key={v.id} onClick={() => openFile(v.id)}>
                    <span className="cp-doc">
                      <FileCheck2 />
                    </span>
                    <span>
                      <strong>{v.title}</strong>
                      <small>{v.description || date(v.created)}</small>
                    </span>
                    <ChevronRight />
                  </button>
                ))
              ) : (
                <p>Your team will share the first version here.</p>
              )}
            </section>
            {invoices.length > 0 && (
              <section className="cp-card cp-details">
                <h2>Invoices</h2>
                {invoices.map((i) => (
                  <div key={i.id} className="cp-split cp-invoice">
                    <div>
                      <strong>{i.title}</strong>
                      <small>Due {date(i.due)}</small>
                    </div>
                    <span>{money(i.amount)}</span>
                    <Status label={i.status} />
                  </div>
                ))}
              </section>
            )}
          </div>
          <aside className="cp-stack">
            <section className="cp-card cp-details">
              <h2>Your contact</h2>
              <div className="cp-row">
                <span className="cp-avatar cp-gilt">{initials(owner)}</span>
                <div>
                  <strong>{owner}</strong>
                  <small>Project lead</small>
                </div>
              </div>
              <button
                className="cp-btn cp-action"
                onClick={() => setScreen(lead ? 'Messages' : 'Support')}
              >
                <MessageSquare />
                {lead ? 'Message the team' : 'Contact support'}
              </button>
            </section>
            <section className="cp-card cp-details">
              <h2>Recent activity</h2>
              {recent.length ? (
                recent.map((e) => (
                  <button
                    className="cp-activity"
                    key={e.id}
                    onClick={() => {
                      if ('target' in e) setSelected(e.target)
                      setScreen(e.screen)
                    }}
                  >
                    <CircleCheck />
                    <span>
                      {e.title}
                      <time>{date(e.at, true)}</time>
                    </span>
                  </button>
                ))
              ) : (
                <p>Updates from your team will appear here.</p>
              )}
            </section>
          </aside>
        </div>
      )}
      {screen === 'Deliverables' && (
        <Files scene={scene} versions={files} selected={selected} onSelect={setSelected} />
      )}
      {screen === 'Messages' &&
        (lead ? (
          <section className="cp-card cp-details cp-chat">
            <div className="cp-row">
              <CheckCheck />
              <h2>Project conversation</h2>
            </div>
            {!messages.length && <p>Start the conversation with your project team.</p>}
            <Thread client={p.client} items={messages} />
            <Composer
              label="Message the team"
              save={(text) =>
                update((d) => {
                  d.messages.push({
                    id: uid(),
                    leadId: lead.id,
                    body: text,
                    from: 'client',
                    at: now(),
                    read: false,
                  })
                }, 'Message added to the team inbox')
              }
            />
          </section>
        ) : (
          <Empty>
            <p>This project has no linked enquiry. Use support to contact your team.</p>
            <button className="cp-btn" onClick={() => setScreen('Support')}>
              Open support
            </button>
          </Empty>
        ))}
      {screen === 'Support' && <Tickets props={scene} scene={scene} initialTicket={selected} />}
    </>
  )
}

export function Portal(props: PanelProps) {
  const { state, id, go } = props
  const available = state.projects.filter((p) => p.clientAccess)
  const [initialProject] = useState(available[0]?.id)
  const project = available.find((p) => p.id === (id || initialProject))
  return (
    <div className="ewcp cp-portal">
      <header>
        <div className="cp-wrap cp-split">
          <a href="/en/" aria-label="Elcomware website">
            <img width="158" height="41" src="/brand/elcomware.svg" alt="Elcomware" />
          </a>
          <div className="cp-row">
            <label className="cp-picker">
              <UserRound />
              <select
                aria-label="Select client project"
                value={project?.id ?? ''}
                onChange={(e) => go('portal', e.target.value)}
              >
                {!project && <option value="">Choose a project</option>}
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.client} · {p.name}
                  </option>
                ))}
              </select>
              <ChevronsUpDown />
            </label>
            <a href="#overview" className="cp-btn">
              Exit preview
            </a>
          </div>
        </div>
      </header>
      <main className="cp-wrap">
        <div className="cp-note">
          <span>Client portal</span>
          <span>Simulated access · Use fictional details only</span>
        </div>
        {project ? (
          <ClientSpace key={project.id} project={project} {...props} />
        ) : (
          <Empty>
            <h1>Client access is closed</h1>
            <p>Choose an available project or enable access in the team workspace.</p>
            <a className="cp-btn" href="#projects">
              Open projects
            </a>
          </Empty>
        )}
      </main>
    </div>
  )
}
