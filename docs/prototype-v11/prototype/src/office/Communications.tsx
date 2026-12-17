import { HelpTip } from './HelpTip'
import { useState, useRef, useEffect, type SubmitEvent } from 'react'
import {
  CheckCheck,
  CheckSquare,
  CirclePlay,
  ContactRound,
  FlaskConical,
  GitBranch,
  Waypoints,
  Activity,
  Radio,
  Inbox,
  Mail,
  MessageCircle,
  MessagesSquare,
  PencilLine,
  Search,
  Send,
  UsersRound,
  X,
} from 'lucide-react'
import { now, uid, serviceNames, type Lead, type Message, type PanelProps, type State } from './model'
import './comms.css'

const name = (lead: Lead) => lead.organisation || lead.name
const shortDate = (iso: string, dateOnly = false) => {
  const d = new Date(iso)
  if (!Number.isFinite(d.valueOf())) return ''
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit' }),
  })
}
const initials = (text: string) =>
  text
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
const channels: Record<string, string> = { email: 'Email', phone: 'Phone', whatsapp: 'WhatsApp' }
const providers = [
  {
    key: 'slack',
    name: 'Slack',
    Icon: MessagesSquare,
    trigger: 'New enquiry',
    destination: '#enquiries',
    summary: 'Notify the sales team that a new brief needs an owner.',
    example: 'New enquiry · EW-1042 is ready for discovery.',
  },
  {
    key: 'hubspot',
    name: 'HubSpot',
    Icon: Waypoints,
    trigger: 'New enquiry',
    destination: 'Contact pipeline',
    summary:
      'Prepare a CRM contact and deal from a new enquiry. The event log uses its reference to keep contact details private.',
    example: 'New contact and deal · EW-1042',
  },
  {
    key: 'asana',
    name: 'Asana',
    Icon: CheckSquare,
    trigger: 'Project created',
    destination: 'Delivery team',
    summary: 'Prepare a kickoff task when a proposal becomes a project.',
    example: 'Schedule kickoff for project EW-206.',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    Icon: MessageCircle,
    trigger: 'Team reply',
    destination: 'Client notification',
    summary: 'Prepare a notice when the team replies in the shared inbox.',
    example: 'Your project team has replied. Open the client space to read the message.',
  },
  {
    key: 'github',
    name: 'GitHub',
    Icon: GitBranch,
    trigger: 'Task completed',
    destination: 'Project activity',
    summary: 'Prepare a completion update for a linked development task.',
    example: 'Task EW-28 moved to Done.',
  },
]
function Integrations({ state, update, id, go }: PanelProps) {
  const [busy, setBusy] = useState(false)
  const provider = providers.find((item) => item.key === id) ?? providers[0]
  const enabled = Boolean(state.integrations[provider.key])
  const events = state.events
    .filter((e) => e.author === provider.name)
    .sort((a, b) => b.at.localeCompare(a.at))
  const [limit, setLimit] = useState(6)
  const change = async (test: boolean) => {
    if (busy || (test && !enabled)) return
    setBusy(true)
    try {
      await update(
        (s) => {
          if (test) {
            if (s.integrations[provider.key])
              s.events.unshift({
                id: uid(),
                at: now(),
                author: provider.name,
                body: 'Test · ' + provider.example,
              })
          } else s.integrations[provider.key] = !enabled
        },
        provider.name +
          (test ? ' test recorded' : enabled ? ' simulation disabled' : ' simulation enabled'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="comm-connections">
      <div className="comm-note">
        <FlaskConical size={19} />
        <p>
          <strong>Simulation mode.</strong> Events stay in this workspace. No external accounts are
          connected.
        </p>
      </div>
      <div className="comm-shell">
        <nav className="comm-list comm-providers" aria-label="Integration previews">
          <h2>
            Channels{' '}
            <small>
              {providers.filter((item) => state.integrations[item.key]).length} of {providers.length}{' '}
              enabled
            </small>
          </h2>
          {providers.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={busy}
              aria-current={provider.key === item.key ? 'page' : undefined}
              className="comm-choice"
              onClick={() => {
                setLimit(6)
                go('integrations', item.key)
              }}
            >
              <span className={'comm-symbol comm-' + item.key}>
                <item.Icon size={20} />
              </span>
              <span className="comm-title">
                {item.name}
                <small>{item.trigger}</small>
              </span>
              <span className={'comm-state ' + (state.integrations[item.key] ? 'comm-on' : '')}>
                {state.integrations[item.key] ? 'On' : 'Off'}
              </span>
            </button>
          ))}
        </nav>
        <section className="comm-provider" aria-label={provider.name + ' simulation'}>
          <div className="comm-row">
            <div className="comm-row">
              <h2>
                <span className={'comm-symbol comm-' + provider.key}>
                  <provider.Icon size={20} />
                </span>
                {provider.name}
              </h2>
              <HelpTip label={provider.name + ' simulation workflow'}>{provider.summary}</HelpTip>
            </div>
            <button
              role="switch"
              aria-label={provider.name + ' simulation'}
              aria-checked={enabled}
              disabled={busy}
              className="comm-switch"
              onClick={() => change(false)}
            >
              <span aria-hidden="true" />
              {enabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="comm-flow" aria-label="Integration workflow">
            <div>
              <Activity size={17} />
              <small>Trigger</small>
              <b>{provider.trigger}</b>
            </div>
            <div>
              <Waypoints size={17} />
              <small>Transport</small>
              <b>Simulation</b>
            </div>
            <div>
              <Radio size={17} />
              <small>Destination</small>
              <b>{provider.destination}</b>
            </div>
          </div>
          <div className="comm-example">
            <div className="comm-context">
              <span>Event preview</span>
              <span>{provider.name}</span>
            </div>
            <p>{provider.example}</p>
          </div>
          <div className="comm-row">
            <button
              className="comm-button comm-primary"
              disabled={!enabled || busy}
              onClick={() => change(true)}
            >
              <CirclePlay size={17} />
              Run test
            </button>
            <small>
              {enabled ? 'Test with a sample event.' : 'Enable the simulation to run a test.'}
            </small>
          </div>
          <div className="comm-log">
            <h3>Event history</h3>
            {!events.length && <p className="comm-muted">No {provider.name} events yet.</p>}
            <ol aria-live="polite">
              {events.slice(0, limit).map((event) => (
                <li key={event.id}>
                  <time dateTime={event.at}>{shortDate(event.at)}</time>
                  <span>{event.body}</span>
                </li>
              ))}
            </ol>
            {events.length > limit && (
              <button className="comm-button" onClick={() => setLimit(limit + 6)}>
                Show earlier events
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function conversations(state: State) {
  const threads = new Map<string, Message[]>()
  for (const message of state.messages) {
    const thread = threads.get(message.leadId) ?? []
    thread.push(message)
    threads.set(message.leadId, thread)
  }
  return state.leads
    .map((lead) => {
      const messages = (threads.get(lead.id) ?? []).sort((a, b) => a.at.localeCompare(b.at))
      const unread = messages.filter((m) => m.from === 'client' && !m.read).length
      const latest = messages.at(-1)
      return { lead, messages, unread, latest, stamp: latest?.at ?? lead.created }
    })
    .sort((a, b) => b.stamp.localeCompare(a.stamp))
}

function SharedInbox({ state, update, go, id, member }: PanelProps) {
  const [query, setQuery] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const threadBody = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const list = conversations(state)
  const total = list.reduce((n, t) => n + t.unread, 0)
  const results = list.filter(
    ({ lead, messages, unread }) =>
      (!unreadOnly || unread > 0) &&
      [lead.name, lead.organisation, lead.contact, lead.objective, ...messages.map((m) => m.body)].some(
        (t) => t.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      ),
  )
  const active = id ? list.find((t) => t.lead.id === id) : results[0]
  const lead = active?.lead
  const owner = state.members.find((m) => m.id === lead?.owner)
  const key = (lead?.id ?? '') + (preview ? ':client' : ':team')
  const body = drafts[key] ?? ''
  const author = state.members.find((m) => m.id === member)?.name ?? 'Team'
  const side = preview ? 'client' : 'team'
  const select = (leadId: string) => {
    setPreview(false)
    setChoosing(false)
    go('inbox', leadId)
  }
  useEffect(() => {
    if (threadBody.current) threadBody.current.scrollTop = threadBody.current.scrollHeight
  }, [lead?.id, active?.latest?.id])
  const markRead = async () => {
    if (!lead || busy) return
    setBusy(true)
    try {
      await update((s) => {
        s.messages.forEach((m) => {
          if (m.leadId === lead.id && m.from === 'client') m.read = true
        })
      }, 'Conversation marked read')
    } finally {
      setBusy(false)
    }
  }
  const send = async (event: SubmitEvent) => {
    event.preventDefault()
    if (!lead || !body.trim() || busy) return
    setBusy(true)
    const message: Message = {
      id: uid(),
      leadId: lead.id,
      at: now(),
      body: body.trim(),
      from: side,
      read: !preview,
    }
    try {
      const ok = await update(
        (s) => {
          if (!preview)
            s.messages.forEach((m) => {
              if (m.leadId === lead.id && m.from === 'client') m.read = true
            })
          s.messages.push(message)
          s.leads
            .find((l) => l.id === lead.id)
            ?.activities.unshift({
              id: uid(),
              author: preview ? lead.name : author,
              at: message.at,
              body: preview ? 'Client replied in the demo inbox.' : 'Team replied in the demo inbox.',
            })
        },
        preview ? 'Client reply added' : 'Reply added to the shared inbox',
      )
      if (ok) {
        setDrafts((d) => ({ ...d, [key]: '' }))
        if (!id) go('inbox', lead.id)
        if (preview) setPreview(false)
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="comm-toolbar">
        <p className="comm-summary" aria-live="polite">
          <span>
            <Mail size={17} />
            <strong>{total}</strong> unread
          </span>
          <span>
            <MessagesSquare size={17} />
            <strong>{list.length}</strong> {list.length === 1 ? 'conversation' : 'conversations'}
          </span>
        </p>
        <button
          className="comm-button comm-primary"
          disabled={busy}
          onClick={() => {
            if (!list.length) {
              go('crm')
              return
            }
            setChoosing(true)
            setQuery('')
            setUnreadOnly(false)
            setPreview(false)
          }}
        >
          <PencilLine size={16} />
          {list.length ? 'New message' : 'Go to CRM'}
        </button>
      </div>
      <div
        className={'comm-shell comm-inbox ' + (id && !choosing ? 'comm-conversation' : 'comm-browse')}
      >
        <section className="comm-list" aria-label="Enquiries">
          <div className="comm-tools">
            <div className="comm-row">
              <h2>{choosing ? 'Choose a contact' : 'Conversations'}</h2>
              {choosing ? (
                <button
                  className="comm-button"
                  onClick={() => setChoosing(false)}
                  aria-label="Close contact picker"
                >
                  <X size={17} />
                </button>
              ) : (
                <button
                  className="comm-filter"
                  aria-pressed={unreadOnly}
                  onClick={() => setUnreadOnly(!unreadOnly)}
                >
                  Unread
                </button>
              )}
            </div>
            <label className="comm-search">
              <Search size={17} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search conversations"
                aria-label="Search conversations"
              />
            </label>
          </div>
          <div className="comm-threads">
            {results.map((t) => (
              <button
                className="comm-choice"
                type="button"
                disabled={busy}
                key={t.lead.id}
                onClick={() => select(t.lead.id)}
                aria-current={!choosing && lead?.id === t.lead.id ? 'true' : undefined}
              >
                <span className="comm-avatar" aria-hidden="true">
                  {initials(name(t.lead))}
                </span>
                <span className="comm-title">
                  <span className="comm-row">
                    <strong>{name(t.lead)}</strong>
                    <time dateTime={t.stamp}>{shortDate(t.stamp, true)}</time>
                  </span>
                  <span className="comm-row">
                    <small>
                      {choosing
                        ? t.lead.name
                        : (t.latest?.from === 'team' ? 'Team · ' : '') +
                          (t.latest?.body || t.lead.objective)}
                    </small>
                    {t.unread > 0 && (
                      <span className="comm-count" aria-label={t.unread + ' unread messages'}>
                        {t.unread}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            ))}
            {!results.length && (
              <div className="comm-empty">
                <Inbox size={26} />
                <p>
                  {!list.length ? 'A new website brief will appear here.' : 'No matching conversations.'}
                </p>
                {list.length > 0 && (
                  <button
                    className="comm-button"
                    onClick={() => {
                      setQuery('')
                      setUnreadOnly(false)
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
        <section className="comm-detail" aria-label="Conversation">
          <button className="comm-back" onClick={() => select('')} disabled={busy}>
            <Inbox size={16} />
            All conversations
          </button>
          {!lead || !active || choosing ? (
            <div className="comm-empty">
              <UsersRound size={32} />
              <p>
                {list.length
                  ? 'Choose a contact to open their conversation.'
                  : 'Create an enquiry to start a conversation.'}
              </p>
            </div>
          ) : (
            <>
              <header className="comm-header">
                <div className="comm-row">
                  <div>
                    <h2>{preview ? 'Client preview' : name(lead)}</h2>
                    <small>
                      {preview
                        ? lead.name + ' · ' + name(lead)
                        : [
                            lead.organisation ? lead.name : '',
                            channels[lead.preferred] || lead.preferred,
                            lead.contact,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </small>
                  </div>
                  {!preview && (
                    <button className="comm-button" disabled={busy} onClick={() => go('crm', lead.id)}>
                      <ContactRound size={16} />
                      Open CRM
                    </button>
                  )}
                </div>
                <div className="comm-row">
                  <button
                    className="comm-switch"
                    role="switch"
                    aria-label="Client preview"
                    aria-checked={preview}
                    disabled={busy}
                    onClick={() => setPreview(!preview)}
                  >
                    <span aria-hidden="true" />
                    Client preview
                  </button>
                  {!preview && active.unread > 0 && (
                    <button className="comm-read" disabled={busy} onClick={markRead}>
                      <CheckCheck size={16} />
                      Mark as read
                    </button>
                  )}
                </div>
              </header>
              {!preview && (
                <details className="comm-brief" key={lead.id}>
                  <summary>
                    {serviceNames[lead.service]} · {lead.stage}
                  </summary>
                  <p>{lead.objective}</p>
                  <small>
                    Owner · {owner?.name ?? 'Unassigned'}
                    {lead.nextAction ? ' · Next action · ' + lead.nextAction : ''}
                  </small>
                </details>
              )}
              <div
                className="comm-stream"
                ref={threadBody}
                role="log"
                aria-label="Message history"
                tabIndex={0}
              >
                {!active.messages.length && (
                  <div className="comm-empty">
                    <Mail size={26} />
                    <p>No messages yet. Start the conversation below.</p>
                  </div>
                )}
                {active.messages.map((m) => (
                  <article key={m.id} className={m.from === side ? 'comm-outgoing' : 'comm-incoming'}>
                    <div className="comm-bubble">{m.body}</div>
                    <small>
                      {m.from === 'team' ? 'Elcomware' : lead.name} ·{' '}
                      <time dateTime={m.at}>{shortDate(m.at)}</time>
                    </small>
                  </article>
                ))}
              </div>
              <form className="comm-compose" onSubmit={send}>
                <label htmlFor="comm-draft">
                  {preview ? 'Reply as ' + lead.name : 'Reply as Elcomware'}
                </label>
                <textarea
                  id="comm-draft"
                  ref={field}
                  rows={2}
                  placeholder="Write a message…"
                  disabled={busy}
                  value={body}
                  maxLength={2000}
                  onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault()
                      e.currentTarget.form?.requestSubmit()
                    }
                  }}
                />
                <div className="comm-row">
                  <small>
                    Demo only{' '}
                    <HelpTip label="Sending replies">
                      Press Ctrl + Enter or ⌘ + Enter to send a reply within this workspace. External
                      messages are disabled.
                    </HelpTip>
                  </small>
                  <button
                    className="comm-button comm-primary"
                    type="submit"
                    disabled={!body.trim() || busy}
                  >
                    <Send size={16} />
                    {preview ? 'Add client reply' : 'Send reply'}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  )
}
export function Communications(props: PanelProps) {
  return (
    <div className="comm-root">
      {props.view === 'integrations' ? <Integrations {...props} /> : <SharedInbox {...props} />}
    </div>
  )
}
