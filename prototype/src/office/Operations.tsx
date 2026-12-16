import { DocumentContact } from './ContactFields'
import { allowed } from '../../scripts/roles.mjs'
import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleDollarSign,
  Download,
  Files,
  FileText,
  Globe,
  HandCoins,
  LockKeyhole,
  Megaphone,
  NotebookPen,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Send,
  Share2,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  money,
  now,
  today,
  uid,
  type Campaign,
  type Invoice,
  type PanelProps,
  type Quote,
  type Project,
} from './model'
import './operations.css'

const sum = (rows: number[]) => rows.reduce((total, n) => total + n, 0)
const value = (q: Quote) => sum(q.items.map((item) => item.qty * item.price))
const date = (iso: string) =>
  iso
    ? new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Unscheduled'
const field = (d: FormData, key: string) => String(d.get(key) ?? '').trim()
const reference = (item: Invoice) =>
  item.id.startsWith('INV-') ? item.id : 'INV-' + item.id.slice(0, 8).toUpperCase()
function safe(url: string) {
  try {
    const u = new URL(url, location.origin)
    if (
      (/^https?:\/\//i.test(url) ||
        (url.startsWith('/') && !url.startsWith('//') && u.origin === location.origin)) &&
      ['http:', 'https:'].includes(u.protocol) &&
      !u.username &&
      !u.password
    )
      return u.href
  } catch {}
  return ''
}
function Metrics({ items }: { items: [string, number | string, LucideIcon][] }) {
  return (
    <div className="op-metrics">
      {items.map(([label, n, Icon]) => (
        <div key={label}>
          <Icon size={19} />
          <span>{label}</span>
          <strong>{n}</strong>
        </div>
      ))}
    </div>
  )
}
function Strip({ children, caption }: { children: ReactNode; caption: string }) {
  return (
    <div className="op-strip">
      <p>{caption}</p>
      {children}
    </div>
  )
}
function Tag({ children }: { children: string }) {
  const good = ['Approved', 'Paid', 'Published', 'Complete', 'Done'].includes(children)
  const warm = ['Pending', 'Ready', 'Issued', 'Review', 'In progress'].includes(children)
  return <span className={'op-tag ' + (good ? 'op-good' : warm ? 'op-warm' : '')}>{children}</span>
}
function Panel({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
  return (
    <section className="op-panel">
      <header>
        <h2>{title}</h2>
        {tools}
      </header>
      {children}
    </section>
  )
}
function Action({
  onClick,
  icon: Icon,
  children,
}: {
  onClick: () => void
  icon: LucideIcon
  children: string
}) {
  return (
    <button className="op-btn op-main" onClick={onClick}>
      <Icon size={16} />
      {children}
    </button>
  )
}
function Editor({
  title,
  button,
  children,
  save,
  close,
}: {
  title: string
  button: string
  children: ReactNode
  save: (f: FormData) => Promise<boolean>
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending) return
    setPending(true)
    try {
      if (await save(new FormData(e.currentTarget))) close()
      else setError('Could not save this change. Check the workspace and try again.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check your entries.')
    } finally {
      setPending(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!pending) close()
      }}
    >
      <form onSubmit={submit}>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Close editor" disabled={pending} onClick={close}>
            <X size={20} />
          </button>
        </header>
        {children}
        {error && (
          <p className="op-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button className="op-btn" type="button" onClick={close} disabled={pending}>
            Cancel
          </button>
          <button className="op-btn op-main" disabled={pending} type="submit">
            {pending ? 'Saving…' : button}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
function ProjectSelect({
  projects,
  selected,
  change,
}: {
  projects: Project[]
  selected?: string
  change?: (v: string) => void
}) {
  return (
    <label>
      Project
      <select
        name="projectId"
        defaultValue={selected}
        required
        onChange={(e) => change?.(e.target.value)}
      >
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.client}
          </option>
        ))}
      </select>
    </label>
  )
}
function Documents({ state: s, member, update, id, go }: PanelProps) {
  const hasProposals = allowed(s.members.find((m) => m.id === member)!.role, 'proposals')
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState(s.projects.find((p) => p.id === id)?.id || ''),
    [adding, setAdding] = useState(false)
  const files = s.projects
    .flatMap((p) => p.versions.map((v) => ({ p, v })))
    .sort((a, b) => b.v.created.localeCompare(a.v.created))
  const shown = files.filter(
    ({ v, p }) =>
      (!filter || p.id === filter) &&
      [v.title, p.name, p.client].join(' ').toLowerCase().includes(search.trim().toLowerCase()),
  )
  const save = async (d: FormData) => {
    const url = field(d, 'url'),
      title = field(d, 'title')
    if (!title) throw Error('Give this version a title.')
    if (!safe(url)) throw Error('Use an http or https address, or a path on this site starting with /.')
    const projectId = field(d, 'projectId')
    const ok = await update((draft) => {
      const p = draft.projects.find((p) => p.id === projectId)
      if (!p) throw Error('This project is unavailable. Choose a different project.')
      p.versions.unshift({
        id: uid(),
        title,
        url,
        description: field(d, 'description'),
        created: now(),
        comments: [],
        shared: false,
        status: 'Pending',
      })
    }, 'Private document version added')
    if (ok) {
      setFilter('')
      setSearch('')
    }
    return ok
  }
  return (
    <>
      <Strip caption="Review files across projects and choose which versions clients can see.">
        {s.projects.length ? (
          <Action icon={Plus} onClick={() => setAdding(true)}>
            Add version
          </Action>
        ) : (
          <Action icon={Plus} onClick={() => go('projects')}>
            Create a project
          </Action>
        )}
      </Strip>
      <Metrics
        items={[
          ['All versions', files.length, Files],
          ['Shared with clients', files.filter(({ p, v }) => p.clientAccess && v.shared).length, Share2],
          ['Approved', files.filter(({ v }) => v.status === 'Approved').length, Check],
        ]}
      />
      <Panel
        title="Project library"
        tools={
          <div className="op-actions">
            <label className="op-search">
              <Search size={15} />
              <input
                aria-label="Search documents"
                type="search"
                value={search}
                placeholder="Find a document"
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter documents by project"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All projects</option>
              {s.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {!shown.length && (
          <p className="op-empty">
            {files.length
              ? 'No documents match these filters.'
              : 'Add the first file as a private link. You can share it after review.'}
          </p>
        )}
        {shown.map(({ p, v }) => {
          const href = safe(v.url)
          return (
            <div className="op-row" key={p.id + v.id}>
              <div className="op-detail">
                <FileText />
                <div>
                  {href ? (
                    <a className="op-link" target="_blank" rel="noopener noreferrer" href={href}>
                      {v.title} <ArrowUpRight size={14} />
                    </a>
                  ) : (
                    <strong>{v.title}</strong>
                  )}
                  <small>
                    <button onClick={() => go('projects', p.id)}>{p.name}</button> · {date(v.created)}
                  </small>
                </div>
              </div>
              <Tag>{v.status}</Tag>
              <div className="op-actions">
                {!p.clientAccess && (
                  <button className="op-link" onClick={() => go('projects', p.id)}>
                    Review closed
                  </button>
                )}
                {(v.shared || p.clientAccess) && (
                  <button
                    className="op-btn"
                    onClick={() =>
                      update(
                        (d) => {
                          d.projects
                            .find((x) => x.id === p.id)!
                            .versions.find((x) => x.id === v.id)!.shared = !v.shared
                        },
                        v.shared ? 'Document set to private' : 'Document shared in client preview',
                      )
                    }
                  >
                    {v.shared ? <LockKeyhole size={15} /> : <Share2 size={15} />}
                    {v.shared ? 'Make private' : 'Share version'}
                  </button>
                )}
                {!p.clientAccess && !v.shared && (
                  <button className="op-btn" onClick={() => go('projects', p.id)}>
                    Manage access
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </Panel>
      {hasProposals && (
        <Panel
          title="Commercial documents"
          tools={
            <button className="op-link" onClick={() => go('proposals')}>
              All proposals
            </button>
          }
        >
          {s.quotes.map((q) => (
            <div className="op-row" key={q.id}>
              <div className="op-detail">
                <ReceiptText />
                <div>
                  <button className="op-link" onClick={() => go('proposals', q.id)}>
                    {q.title}
                  </button>
                  <small>
                    {s.leads.find((l) => l.id === q.leadId)?.organisation} · {date(q.created)}
                  </small>
                </div>
              </div>
              <Tag>{q.status}</Tag>
              <strong>{money(value(q))}</strong>
            </div>
          ))}
          {!s.quotes.length && <p className="op-empty">Saved proposals will appear here.</p>}
        </Panel>
      )}
      {adding && (
        <Editor
          title="Add document version"
          button="Save privately"
          save={save}
          close={() => setAdding(false)}
        >
          <ProjectSelect projects={s.projects} selected={filter || id || undefined} />
          <label>
            Version title
            <input name="title" maxLength={180} required placeholder="Admissions checklist v2" />
          </label>
          <label>
            Review link
            <input name="url" required maxLength={1800} placeholder="/en/work/school/" />
          </label>
          <label>
            Review instructions
            <textarea name="description" rows={3} maxLength={1800} />
          </label>
          <p>The project stores a link. Confirm the original file’s access settings before sharing.</p>
        </Editor>
      )}
    </>
  )
}
function Finance({ state: s, update, go, id }: PanelProps) {
  const invoices = s.invoices || []
  const [edit, setEdit] = useState<Invoice | 'new'>(),
    [filter, setFilter] = useState('')
  const [project, setProject] = useState(id || s.projects[0]?.id || '')
  const [printed, setPrinted] = useState<Invoice>()
  const current = edit === 'new' ? undefined : edit
  const quote = s.quotes.find(
    (q) => q.status === 'Accepted' && q.leadId === s.projects.find((p) => p.id === project)?.leadId,
  )
  const total = (status: string) => sum(invoices.filter((i) => i.status === status).map((i) => i.amount))
  const rows = invoices.filter((i) => !filter || i.status === filter)
  const client = (i: Invoice) => s.projects.find((p) => p.id === i.projectId)
  function open(i?: Invoice) {
    setProject(i?.projectId || s.projects.find((p) => p.id === id)?.id || s.projects[0].id)
    setEdit(i || 'new')
  }
  const save = async (d: FormData) => {
    const title = field(d, 'title')
    if (!title) throw Error('Describe the work you are billing for.')
    const invoice: Invoice = {
      id: current?.id || uid(),
      projectId: field(d, 'projectId'),
      title,
      amount: Number(field(d, 'amount')),
      due: field(d, 'due'),
      status: 'Draft',
    }
    const ok = await update((draft) => {
      const list = (draft.invoices ??= [])
      if (current) {
        const index = list.findIndex((i) => i.id === current.id)
        if (index < 0 || JSON.stringify(list[index]) !== JSON.stringify(current))
          throw Error('This invoice changed. Reopen the draft before editing.')
        list[index] = invoice
      } else list.unshift(invoice)
    }, 'Invoice draft saved')
    if (ok) setFilter('')
    return ok
  }
  const advance = (i: Invoice) =>
    update(
      (d) => {
        d.invoices!.find((x) => x.id === i.id)!.status = i.status === 'Draft' ? 'Issued' : 'Paid'
      },
      i.status === 'Draft' ? 'Invoice issued in demo' : 'Demo payment recorded',
    )
  useEffect(() => {
    if (printed) {
      window.print()
      setPrinted(undefined)
    }
  }, [printed])
  return (
    <>
      <Strip caption="Record invoices and payments in FCFA. This demo does not send bills or move funds.">
        {s.projects.length ? (
          <Action icon={Plus} onClick={() => open()}>
            New invoice
          </Action>
        ) : (
          <Action icon={Plus} onClick={() => go('projects')}>
            Create a project
          </Action>
        )}
      </Strip>
      <Metrics
        items={[
          ['Drafts', money(total('Draft')), NotebookPen],
          ['Outstanding', money(total('Issued')), CircleDollarSign],
          ['Received', money(total('Paid')), HandCoins],
        ]}
      />
      <Panel
        title="Invoice register"
        tools={
          <select aria-label="Invoice status" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option>Draft</option>
            <option>Issued</option>
            <option>Paid</option>
          </select>
        }
      >
        {rows.map((i) => (
          <div className="op-row" key={i.id}>
            <div className="op-detail">
              <ReceiptText />
              <div>
                <strong>{i.title}</strong>
                <small>
                  {reference(i)} ·{' '}
                  <button onClick={() => go('projects', i.projectId)}>{client(i)?.client}</button>
                </small>
              </div>
            </div>
            <div>
              <strong>{money(i.amount)}</strong>
              <small className={i.status === 'Issued' && i.due < today() ? 'op-error' : ''}>
                Due {date(i.due)}
              </small>
            </div>
            <Tag>{i.status}</Tag>
            <div className="op-actions">
              <button
                className="op-btn"
                aria-label={'Print ' + i.title}
                title="Print or save PDF"
                onClick={() => setPrinted(i)}
              >
                <Printer size={16} />
              </button>
              {i.status === 'Draft' && (
                <button className="op-btn" onClick={() => open(i)}>
                  Edit
                </button>
              )}
              {i.status !== 'Paid' && (
                <button className="op-btn" onClick={() => advance(i)}>
                  {i.status === 'Draft' ? 'Issue invoice' : 'Mark paid'}
                </button>
              )}
            </div>
          </div>
        ))}
        {!rows.length && (
          <p className="op-empty">
            {filter
              ? 'No invoices with this status.'
              : 'Create a draft against a project to start tracking payments.'}
          </p>
        )}
      </Panel>
      <Panel
        title="Proposal values"
        tools={
          <button className="op-link" onClick={() => go('proposals')}>
            Manage proposals
          </button>
        }
      >
        {s.quotes.map((q) => (
          <div key={q.id} className="op-row">
            <div className="op-detail">
              <FileText />
              <button className="op-link" onClick={() => go('proposals', q.id)}>
                {q.title}
              </button>
            </div>
            <Tag>{q.status}</Tag>
            <strong>{money(value(q))}</strong>
          </div>
        ))}
        {!s.quotes.length && (
          <p className="op-empty">Create a proposal in Sales to track its value here.</p>
        )}
      </Panel>
      {edit && (
        <Editor
          title={current ? 'Edit invoice' : 'New invoice'}
          button="Save draft"
          save={save}
          close={() => setEdit(undefined)}
        >
          <ProjectSelect projects={s.projects} selected={project} change={setProject} />
          <label>
            Work billed
            <input
              name="title"
              required
              maxLength={160}
              defaultValue={current?.title}
              placeholder="Discovery workshop"
            />
          </label>
          <label>
            Amount (FCFA)
            <input
              name="amount"
              key={project}
              type="number"
              min="1"
              max="999999999999"
              step="1"
              required
              defaultValue={current?.amount}
            />
          </label>
          {quote && <p>Accepted proposal · {money(value(quote))}</p>}
          <label>
            Due date
            <input
              name="due"
              type="date"
              required
              defaultValue={
                current?.due || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
              }
            />
          </label>
        </Editor>
      )}
      {printed &&
        createPortal(
          <div className="op-print">
            <img width="180" src="/brand/elcomware-dark.svg" alt="Elcomware" />
            <h1>Demo invoice · {reference(printed)}</h1>
            <p>
              {client(printed)?.client}
              <br />
              {client(printed)?.name}
            </p>
            <p>
              {printed.status} · Due {date(printed.due)}
            </p>
            <hr />
            <h2>{printed.title}</h2>
            <h2>{money(printed.amount)}</h2>
            <hr />
            <DocumentContact state={s} />
            <p>For review only. No payment is requested.</p>
          </div>,
          document.body,
        )}
    </>
  )
}
function Marketing({ state: s, go, update }: PanelProps) {
  const articles = s.entries.filter((e) => e.kind === 'article')
  const campaigns = s.campaigns || []
  const [edit, setEdit] = useState<Campaign | 'new'>()
  const [channel, setChannel] = useState('')
  const current = edit === 'new' ? undefined : edit
  const channels = ['LinkedIn', 'Email', 'WhatsApp', 'Website']
  const choices = Array.from(new Set([...channels, ...campaigns.map((c) => c.channel)]))
  const shown = campaigns
    .filter((c) => !channel || c.channel === channel)
    .sort((a, b) => a.due.localeCompare(b.due))
  const save = async (d: FormData) => {
    const name = field(d, 'name')
    if (!name) throw Error('Enter a campaign name.')
    const row: Campaign = {
      id: current?.id || uid(),
      articleId: field(d, 'articleId'),
      name,
      channel: field(d, 'channel'),
      due: field(d, 'due'),
      status: 'Planned',
    }
    const ok = await update((draft) => {
      const list = (draft.campaigns ??= [])
      if (current?.id) {
        const index = list.findIndex((c) => c.id === current.id)
        if (index < 0 || JSON.stringify(list[index]) !== JSON.stringify(current))
          throw Error('This campaign changed. Reopen the latest plan before editing.')
        list[index] = row
      } else list.unshift(row)
    }, 'Campaign plan saved')
    if (ok) setChannel('')
    return ok
  }
  const move = (c: Campaign, status: Campaign['status']) =>
    update(
      (d) => {
        d.campaigns!.find((x) => x.id === c.id)!.status = status
      },
      status === 'Complete' ? 'Campaign marked complete' : 'Campaign status updated',
    )
  return (
    <>
      <Strip caption="Plan campaigns around your journal. Status changes stay in this workspace.">
        {articles.length ? (
          <Action icon={Plus} onClick={() => setEdit('new')}>
            New campaign
          </Action>
        ) : (
          <Action icon={Plus} onClick={() => go('cms')}>
            Open CMS
          </Action>
        )}
      </Strip>
      <Metrics
        items={[
          ['Planned', campaigns.filter((c) => c.status === 'Planned').length, CalendarDays],
          ['Ready to publish', campaigns.filter((c) => c.status === 'Ready').length, Send],
          ['Completed', campaigns.filter((c) => c.status === 'Complete').length, Check],
        ]}
      />
      <Panel
        title="Campaign schedule"
        tools={
          <select
            aria-label="Filter by channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="">All channels</option>
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        }
      >
        {shown.map((c) => {
          const article = articles.find((e) => e.id === c.articleId)
          return (
            <div key={c.id} className="op-row">
              <div className="op-detail">
                <Megaphone />
                <div>
                  <strong>{c.name}</strong>
                  <small>
                    {c.channel} · {date(c.due)}
                  </small>
                </div>
              </div>
              <Tag>{c.status}</Tag>
              <div className="op-actions">
                {c.status !== 'Complete' && (
                  <button className="op-btn" onClick={() => setEdit(c)}>
                    Edit
                  </button>
                )}
                {article?.published && (
                  <a
                    href={'/en/#item-' + encodeURIComponent(article.id)}
                    className="op-btn"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View article <ArrowUpRight size={14} />
                  </a>
                )}
                {c.status === 'Complete' ? (
                  <button className="op-btn" onClick={() => move(c, 'Planned')}>
                    Reopen
                  </button>
                ) : !article?.published ? (
                  <button className="op-btn" onClick={() => go('cms', article?.id)}>
                    Review article
                  </button>
                ) : (
                  <button
                    className="op-btn"
                    onClick={() => move(c, c.status === 'Planned' ? 'Ready' : 'Complete')}
                  >
                    {c.status === 'Planned' ? 'Mark ready' : 'Mark complete'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {!shown.length && (
          <p className="op-empty">
            {channel
              ? 'No campaigns for this channel.'
              : 'Choose an article below and plan where and when to share it.'}
          </p>
        )}
      </Panel>
      <Panel
        title="Journal content"
        tools={
          <button className="op-link" onClick={() => go('cms')}>
            Open content manager
          </button>
        }
      >
        {articles.map((e) => (
          <div key={e.id} className="op-row">
            <div className="op-detail">
              <Globe />
              <div>
                <button className="op-link" onClick={() => go('cms', e.id)}>
                  {e.published?.en.title || e.draft.en.title}
                </button>
                <small>Updated {date(e.updated)}</small>
              </div>
            </div>
            <Tag>{e.published ? 'Published' : 'Draft'}</Tag>
            <button
              className="op-btn"
              onClick={() =>
                setEdit({
                  id: '',
                  name: e.draft.en.title,
                  articleId: e.id,
                  due: today(),
                  channel: 'LinkedIn',
                  status: 'Planned',
                })
              }
            >
              <Plus size={14} />
              Plan campaign
            </button>
          </div>
        ))}
        {!articles.length && <p className="op-empty">Create an article in the CMS first.</p>}
      </Panel>
      {edit && (
        <Editor
          title={current?.id ? 'Edit campaign' : 'New campaign'}
          button="Save plan"
          save={save}
          close={() => setEdit(undefined)}
        >
          <label>
            Campaign name
            <input name="name" required maxLength={180} defaultValue={current?.name} />
          </label>
          <label>
            Journal article
            <select name="articleId" defaultValue={current?.articleId} required>
              {articles.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.published?.en.title || e.draft.en.title}
                  {!e.published ? ' (draft)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Channel
            <select required name="channel" defaultValue={current?.channel}>
              {choices.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Target date
            <input type="date" name="due" defaultValue={current?.due || today()} required />
          </label>
          <p>
            Saving sets the status to Planned. Publish the article in the CMS before marking a campaign
            ready.
          </p>
        </Editor>
      )}
    </>
  )
}
function Meter({ count, max, caption }: { count: number; max: number; caption: string }) {
  return (
    <div className="op-meter">
      <div>
        <span>{caption}</span>
        <strong>{count}</strong>
      </div>
      <div className="op-track">
        <i style={{ width: (max ? (100 * count) / max : 0) + '%' }} />
      </div>
    </div>
  )
}
function Team({ state: s, update, go, id }: PanelProps) {
  const [person, setPerson] = useState(s.members.find((m) => m.id === id)?.id || '')
  const [status, setStatus] = useState('Open')
  const all = s.tasks.filter((t) => t.status !== 'Done')
  const capacity = s.members.map((m) => {
    const assigned = all.filter((t) => t.assignee === m.id)
    return {
      ...m,
      count: assigned.length,
      points: sum(assigned.map((t) => t.points)),
      blocked: assigned.filter((t) => t.blocked).length,
    }
  })
  const peak = Math.max(0, ...capacity.map((m) => m.points))
  const shown = s.tasks
    .filter(
      (t) =>
        (!person || t.assignee === person) &&
        (status === 'All' ||
          (status === 'Open' ? t.status !== 'Done' : !!t.blocked && t.status !== 'Done')),
    )
    .sort((a, b) => a.due.localeCompare(b.due))
  return (
    <>
      <Strip caption="Compare open work across all sprints. Choose a team member to see and reassign tasks.">
        <Action icon={Users} onClick={() => go('board')}>
          Sprint board
        </Action>
      </Strip>
      <div className="op-roster">
        {capacity.map((m) => (
          <button
            key={m.id}
            onClick={() => setPerson(person === m.id ? '' : m.id)}
            aria-pressed={person === m.id}
          >
            <span className="op-avatar">
              {m.name
                .split(/\s+/)
                .map((x) => x[0])
                .join('')
                .slice(0, 2)}
            </span>
            <strong>{m.name}</strong>
            <small>{m.role}</small>
            <Meter count={m.points} max={peak} caption="Open points" />
            <small>
              {m.count} open · {m.blocked} blocked
            </small>
          </button>
        ))}
      </div>
      <Panel
        title="Assignments"
        tools={
          <div className="op-actions">
            <select
              aria-label="Filter by member"
              value={person}
              onChange={(e) => setPerson(e.target.value)}
            >
              <option value="">Whole team</option>
              {s.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter assignments"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option>Open</option>
              <option>Blocked</option>
              <option>All</option>
            </select>
          </div>
        }
      >
        {shown.map((t) => (
          <div key={t.id} className="op-row">
            <div className="op-detail">
              <div>
                <button className="op-link" onClick={() => go('board', t.projectId)}>
                  {t.title}
                </button>
                <small>
                  {s.projects.find((p) => p.id === t.projectId)?.name} · {t.points} pts · {date(t.due)}
                </small>
                {t.blocked && <small className="op-error">Blocked · {t.blocked}</small>}
              </div>
            </div>
            <Tag>{t.status}</Tag>
            <select
              aria-label={'Assign ' + t.title}
              value={t.assignee}
              onChange={(e) => {
                const next = e.target.value
                update(
                  (d) => {
                    d.tasks.find((x) => x.id === t.id)!.assignee = next
                  },
                  'Task assigned to ' + s.members.find((m) => m.id === next)?.name,
                )
              }}
            >
              {s.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        ))}
        {!shown.length && (
          <p className="op-empty">
            There are no matching assignments. Choose another team member or status.
          </p>
        )}
      </Panel>
    </>
  )
}
function exportCSV(rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((x) => {
          const raw = String(x)
          const text = /^\s*[=+@-]/.test(raw) ? "'" + raw : raw
          return '"' + text.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'elcomware-projects-' + today() + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
function Reports({ state: s, member, go }: PanelProps) {
  const hasBoard = allowed(s.members.find((m) => m.id === member)!.role, 'board')
  const won = s.leads.filter((l) => l.stage === 'Won').length
  const invoices = s.invoices || []
  const totals = s.projects.map((p) => {
    const tasks = s.tasks.filter((t) => t.projectId === p.id)
    const done = tasks.filter((t) => t.status === 'Done')
    const tickets = (s.tickets || []).filter((t) => t.projectId === p.id && t.status !== 'Resolved')
    const paid = sum(
      invoices.filter((i) => i.projectId === p.id && i.status === 'Paid').map((i) => i.amount),
    )
    return { p, all: tasks.length, done: done.length, tickets: tickets.length, paid }
  })
  const download = () =>
    exportCSV([
      ['Project', 'Client', 'Stage', 'Due', 'Tasks', 'Completed', 'Open tickets', 'Received FCFA'],
      ...totals.map(({ p, all, done, tickets, paid }) => [
        p.name,
        p.client,
        p.stage,
        p.due,
        all,
        done,
        tickets,
        paid,
      ]),
    ])
  return (
    <>
      <Strip caption="Current totals across all clients, projects and sprints. Download a project breakdown for review.">
        <Action icon={Download} onClick={download}>
          Export projects CSV
        </Action>
      </Strip>
      <Metrics
        items={[
          ['Enquiries won', won + ' / ' + s.leads.length, Users],
          [
            'Accepted proposals',
            money(sum(s.quotes.filter((q) => q.status === 'Accepted').map(value))),
            ReceiptText,
          ],
          ['Payments recorded', money(sum(totals.map((t) => t.paid))), HandCoins],
        ]}
      />
      <div className="op-grid">
        <Panel
          title="Sales pipeline"
          tools={
            <button className="op-link" onClick={() => go('crm')}>
              CRM
            </button>
          }
        >
          {['New', 'Discovery', 'Proposal', 'Won', 'Lost'].map((stage) => (
            <Meter
              key={stage}
              caption={stage}
              count={s.leads.filter((l) => l.stage === stage).length}
              max={s.leads.length}
            />
          ))}
        </Panel>
        <Panel
          title="Delivery by task"
          tools={
            <button className="op-link" onClick={() => go(hasBoard ? 'board' : 'projects')}>
              {hasBoard ? 'Sprint board' : 'Project progress'}
            </button>
          }
        >
          {['Backlog', 'To do', 'In progress', 'Review', 'Done'].map((stage) => (
            <Meter
              key={stage}
              caption={stage}
              count={s.tasks.filter((t) => t.status === stage).length}
              max={s.tasks.length}
            />
          ))}
        </Panel>
      </div>
      <Panel title="Project performance">
        {totals.map(({ p, all, done, tickets, paid }) => (
          <div className="op-row" key={p.id}>
            <div className="op-detail">
              <div>
                <button className="op-link" onClick={() => go('projects', p.id)}>
                  {p.name}
                </button>
                <small>
                  {p.client} · {p.stage}
                </small>
              </div>
            </div>
            <div>
              <strong>
                {done} / {all}
              </strong>
              <small>Tasks complete</small>
            </div>
            <div>
              <strong>{tickets}</strong>
              <small>Open tickets</small>
            </div>
            <div>
              <strong>{money(paid)}</strong>
              <small>Received</small>
            </div>
          </div>
        ))}
        {!totals.length && (
          <p className="op-empty">
            Project reports will appear here after the first project is created.
          </p>
        )}
      </Panel>
    </>
  )
}
export function Operations(props: PanelProps) {
  const screens = {
    documents: Documents,
    finance: Finance,
    marketing: Marketing,
    team: Team,
    reports: Reports,
  }
  if (!(props.view in screens)) return null
  const Screen = screens[props.view as keyof typeof screens]
  return (
    <div className="op">
      <Screen {...props} />
    </div>
  )
}
