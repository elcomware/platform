import { DocumentContact } from './ContactFields'
import { DataTable } from './DataTable'
import { prepareDocument } from './documentBrand'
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
  NotebookPen,
  Plus,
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
        {allowed(s.members.find((m) => m.id === member)!.role, 'studio') && (
          <button className="op-btn" onClick={() => go('studio')}>
            <FileText size={16} />
            Document studio
          </button>
        )}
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
const received = (i: Invoice) =>
  i.status === 'Paid' ? i.amount : sum((i.payments ?? []).map((x) => x.amount))
const balance = (i: Invoice) => i.amount - received(i)
const daysOverdue = (i: Invoice) =>
  i.status === 'Issued'
    ? Math.max(0, Math.floor((Date.parse(today()) - Date.parse(i.due)) / 86400000))
    : 0
const ageing = (i: Invoice) =>
  i.status !== 'Issued'
    ? i.status
    : daysOverdue(i) > 60
      ? '61+ days'
      : daysOverdue(i) > 30
        ? '31–60 days'
        : daysOverdue(i) > 0
          ? '1–30 days'
          : 'Current'

function Finance({ state: s, update, go, id, member }: PanelProps) {
  const role = s.members.find((m) => m.id === member)?.role || ''
  const canPropose = allowed(role, 'proposals')
  const canPayroll = ['Executive Director', 'Finance Officer'].includes(role)
  const invoices = s.invoices || []
  const [edit, setEdit] = useState<Invoice | 'new'>()
  const [scope, setScope] = useState(s.projects.some((p) => p.id === id) ? id : '')
  const [project, setProject] = useState(scope || s.projects[0]?.id || '')
  const [printed, setPrinted] = useState<Invoice>()
  const [payment, setPayment] = useState<Invoice>()
  const [issuing, setIssuing] = useState<Invoice[]>([])
  const [issueNote, setIssueNote] = useState('')
  const [bucket, setBucket] = useState('')
  const [page, setPage] = useState('Invoices')
  const current = edit === 'new' ? undefined : edit
  const selected = s.projects.find((p) => p.id === project)
  const quote = s.quotes.find((q) => q.status === 'Accepted' && q.leadId === selected?.leadId)
  const invoiced = (projectId: string, except = '') =>
    sum(invoices.filter((i) => i.projectId === projectId && i.id !== except).map((i) => i.amount))
  const unbilled = quote ? value(quote) - invoiced(project, current?.id) : 0
  const scoped = invoices.filter((i) => !scope || i.projectId === scope)
  const outstanding = (items: Invoice[]) => sum(items.filter((i) => i.status === 'Issued').map(balance))
  const rows = scoped.filter((i) => !bucket || ageing(i) === bucket)
  const client = (i: Invoice) => s.projects.find((p) => p.id === i.projectId)
  const payments = scoped
    .flatMap((i) => [
      ...(i.payments || []).map((payment) => ({ ...payment, invoice: i })),
      ...(i.status === 'Paid' && !i.payments?.length
        ? [
            {
              id: 'historical-' + i.id,
              invoice: i,
              amount: i.amount,
              date: '',
              reference: 'Opening balance',
              author: 'Imported',
            },
          ]
        : []),
    ])
    .sort((a, b) => b.date.localeCompare(a.date))
  const vouchers = canPayroll ? (s.payroll?.vouchers || []).filter((v) => v.status === 'Submitted') : []
  const accounts = s.projects
    .filter((p) => !scope || p.id === scope)
    .map((p) => {
      const list = invoices.filter((i) => i.projectId === p.id)
      const agreed = s.quotes.find((q) => q.leadId === p.leadId && q.status === 'Accepted')
      const contract = agreed ? value(agreed) : 0
      return {
        ...p,
        agreed,
        contract,
        remaining: contract - invoiced(p.id),
        open: outstanding(list),
        billed: invoiced(p.id),
        paid: sum(list.map(received)),
      }
    })
  function open(i?: Invoice, pid?: string) {
    setProject(i?.projectId || pid || scope || s.projects[0]?.id || '')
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
    if (ok) {
      if (scope && scope !== invoice.projectId) setScope(invoice.projectId)
      setPage('Invoices')
      setBucket('')
    }
    return ok
  }
  const issue = async () =>
    update(
      (d) => {
        for (const row of issuing) {
          const target = d.invoices?.find((i) => i.id === row.id)
          if (!target || target.status !== 'Draft' || JSON.stringify(target) !== JSON.stringify(row))
            throw Error('An invoice has changed. Review the latest values.')
          target.status = 'Issued'
        }
      },
      'Issued ' + issuing.length + ' demo invoice(s)',
    )
  const collect = async (data: FormData) => {
    if (!payment) return false
    const amount = Number(field(data, 'amount'))
    const ref = field(data, 'reference')
    const date = field(data, 'date')
    if (!ref) throw Error('Enter a payment reference.')
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > balance(payment))
      throw Error('Enter a whole amount up to the outstanding balance.')
    if (payment.payments?.some((p) => p.reference.toLowerCase() === ref.toLowerCase()))
      throw Error('This payment reference is already recorded for this invoice.')
    return update(
      (d) => {
        const item = d.invoices?.find((i) => i.id === payment.id)
        if (!item || item.status !== 'Issued' || JSON.stringify(item) !== JSON.stringify(payment))
          throw Error('The balance has changed. Review this invoice again.')
        ;(item.payments ??= []).push({
          id: uid(),
          amount,
          date,
          reference: ref,
          author: s.members.find((m) => m.id === member)?.name || member,
        })
        if (balance(item) === 0) item.status = 'Paid'
      },
      'Payment recorded against ' + reference(payment),
    )
  }
  const remind = (i: Invoice) => {
    const p = client(i)
    const l = s.leads.find((x) => x.id === p?.leadId)
    prepareDocument(go, {
      kind: 'Email',
      title: 'Follow-up on ' + reference(i),
      recipient: l?.name || p?.client,
      email: l?.preferred === 'email' ? l.contact : '',
      reference: reference(i),
      body: [
        'Hello ' + (l?.name || p?.client || 'team') + ',',
        'Our records show an outstanding balance of ' +
          money(balance(i)) +
          ' on ' +
          reference(i) +
          ' for ' +
          i.title +
          '.',
        'The due date is ' +
          date(i.due) +
          '. If payment is already on its way, please share the reference so we can reconcile it.',
        'Thank you.',
      ].join('\n\n'),
    })
  }
  useEffect(() => {
    if (printed) {
      window.print()
      setPrinted(undefined)
    }
  }, [printed])
  return (
    <>
      <Strip caption="Review agreed work, bill in stages and reconcile receipts in FCFA. No bills or funds are sent.">
        {canPayroll && (
          <button className="op-btn" onClick={() => go('payroll')}>
            Payroll approvals · {vouchers.length}
          </button>
        )}
        {s.projects.length ? (
          <Action icon={Plus} onClick={() => open()}>
            New invoice
          </Action>
        ) : (
          <Action icon={Plus} onClick={() => go('projects')}>
            View projects
          </Action>
        )}
      </Strip>
      <div className="op-actions">
        <select
          aria-label="Project account"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value)
            setBucket('')
          }}
        >
          <option value="">All project accounts</option>
          {s.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.client} · {p.name}
            </option>
          ))}
        </select>
        {scope && (
          <button className="op-link" onClick={() => go('projects', scope)}>
            Open project
          </button>
        )}
      </div>
      <Metrics
        items={[
          [
            'Drafts',
            money(sum(scoped.filter((i) => i.status === 'Draft').map((i) => i.amount))),
            NotebookPen,
          ],
          ['Outstanding', money(outstanding(scoped)), CircleDollarSign],
          ['Received', money(sum(scoped.map(received))), HandCoins],
        ]}
      />
      <nav aria-label="Financial records" className="suite-tabs op-actions">
        {['Invoices', 'Project balances', 'Receipts'].map((v) => (
          <button aria-pressed={page === v} key={v} onClick={() => setPage(v)}>
            {v}
          </button>
        ))}
      </nav>
      {page === 'Invoices' && (
        <>
          <div className="op-aging" aria-label="Receivables by days overdue">
            {['Current', '1–30 days', '31–60 days', '61+ days'].map((k) => {
              const listed = scoped.filter((i) => ageing(i) === k)
              const amount = outstanding(listed)
              return (
                <button
                  key={k}
                  aria-pressed={bucket === k}
                  onClick={() => setBucket(bucket === k ? '' : k)}
                >
                  <small>
                    {k === 'Current' ? 'Not yet overdue' : k + ' overdue'} · {listed.length}
                  </small>
                  <strong>{money(amount)}</strong>
                  <span>
                    <i
                      style={{
                        width: (outstanding(scoped) ? (amount * 100) / outstanding(scoped) : 0) + '%',
                      }}
                    />
                  </span>
                </button>
              )
            })}
          </div>
          <div className="op-strip">
            <h2>Invoice register</h2>
            {bucket && (
              <button className="op-link" onClick={() => setBucket('')}>
                Show all invoices
              </button>
            )}
          </div>
          {issueNote && (
            <p role="status">
              {issueNote}{' '}
              <button type="button" className="op-link" onClick={() => setIssueNote('')}>
                Dismiss
              </button>
            </p>
          )}
          <DataTable
            title="Invoices"
            rows={rows}
            empty="No invoices in this view."
            columns={[
              {
                key: 'title',
                label: 'Work billed',
                value: (i) => i.title,
                render: (i) => (
                  <div>
                    {i.status === 'Draft' ? (
                      <button className="op-link" onClick={() => open(i)}>
                        {i.title}
                      </button>
                    ) : (
                      <strong>{i.title}</strong>
                    )}
                    <small>{reference(i)}</small>
                  </div>
                ),
              },
              {
                key: 'client',
                label: 'Client',
                value: (i) => client(i)?.client || 'Unlinked',
                filter: true,
              },
              {
                key: 'amount',
                label: 'Invoice',
                value: (i) => i.amount,
                render: (i) => money(i.amount),
                align: 'right',
              },
              {
                key: 'outstanding',
                label: 'Balance',
                value: (i) => (i.status === 'Draft' ? '' : balance(i)),
                render: (i) => (i.status === 'Draft' ? '—' : money(balance(i))),
                align: 'right',
              },
              {
                key: 'due',
                label: 'Due',
                value: (i) => i.due,
                render: (i) => (
                  <div>
                    {date(i.due)}
                    {daysOverdue(i) > 0 && (
                      <small className="op-error">{daysOverdue(i)} days overdue</small>
                    )}
                  </div>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                filter: true,
                value: (i) => i.status,
                render: (i) => <Tag>{i.status}</Tag>,
              },
            ]}
            actions={(i) => [
              ...(i.status === 'Draft'
                ? [
                    { label: 'Edit draft', run: () => open(i) },
                    { label: 'Issue invoice', run: () => setIssuing([i]) },
                  ]
                : []),
              ...(i.status === 'Issued'
                ? [
                    { label: 'Record payment', run: () => setPayment(i) },
                    { label: 'Draft reminder', run: () => remind(i) },
                  ]
                : []),
              { label: 'Print / save PDF', run: () => setPrinted(i) },
              ...(client(i) ? [{ label: 'View project', run: () => go('projects', i.projectId) }] : []),
            ]}
            bulk={[
              {
                label: 'Review selected drafts',
                run: (list) => {
                  const drafts = list.filter((i) => i.status === 'Draft')
                  setIssueNote(drafts.length ? '' : 'Select at least one draft to review.')
                  setIssuing(drafts)
                },
              },
            ]}
          />
        </>
      )}
      {page === 'Project balances' && (
        <>
          <p>
            Compare accepted proposals with all invoices, including drafts. A negative amount remaining
            indicates a billing difference to review.
          </p>
          <DataTable
            title="Project balances"
            rows={accounts}
            columns={[
              {
                key: 'name',
                label: 'Project',
                value: (p) => p.name,
                render: (p) => (
                  <button className="op-link" onClick={() => go('projects', p.id)}>
                    {p.name}
                  </button>
                ),
              },
              { key: 'client', label: 'Client', value: (p) => p.client, filter: true },
              {
                key: 'contract',
                label: 'Accepted',
                value: (p) => p.contract,
                render: (p) => (p.agreed ? money(p.contract) : 'No proposal'),
              },
              {
                key: 'billed',
                label: 'Invoiced',
                value: (p) => p.billed,
                render: (p) => money(p.billed),
              },
              {
                key: 'gap',
                label: 'Remaining',
                value: (p) => p.remaining,
                render: (p) =>
                  p.agreed ? (
                    <span className={p.remaining < 0 ? 'op-error' : ''}>{money(p.remaining)}</span>
                  ) : (
                    '—'
                  ),
              },
              { key: 'open', label: 'Outstanding', value: (p) => p.open, render: (p) => money(p.open) },
              { key: 'paid', label: 'Received', value: (p) => p.paid, render: (p) => money(p.paid) },
            ]}
            actions={(p) => [
              { label: 'Draft project invoice', run: () => open(undefined, p.id) },
              {
                label: 'Review invoices',
                run: () => {
                  setScope(p.id)
                  setBucket('')
                  setPage('Invoices')
                },
              },
              ...(canPropose && p.agreed
                ? [{ label: 'Accepted proposal', run: () => go('proposals', p.agreed!.id) }]
                : []),
              ...(allowed(role, 'crm') && p.leadId
                ? [{ label: 'View client brief', run: () => go('crm', p.leadId) }]
                : []),
            ]}
          />
        </>
      )}
      {page === 'Receipts' && (
        <DataTable
          rows={payments}
          title="Payment ledger"
          empty="No payments recorded in this view."
          columns={[
            { key: 'ref', label: 'Reference', value: (r) => r.reference },
            {
              key: 'date',
              label: 'Received',
              value: (r) => r.date,
              render: (r) => (r.date ? date(r.date) : 'Before tracking'),
            },
            {
              key: 'client',
              label: 'Client',
              value: (r) => client(r.invoice)?.client || 'Unlinked',
              filter: true,
            },
            { key: 'invoice', label: 'Invoice', value: (r) => reference(r.invoice) },
            { key: 'author', label: 'Recorded by', value: (r) => r.author, filter: true },
            {
              key: 'amount',
              label: 'Receipt',
              value: (r) => r.amount,
              render: (r) => money(r.amount),
              align: 'right',
            },
          ]}
          actions={(r) => [{ label: 'Print invoice and balance', run: () => setPrinted(r.invoice) }]}
        />
      )}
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
              key={'title' + project}
              name="title"
              required
              maxLength={160}
              defaultValue={(current?.title || quote?.title || selected?.name || '').slice(0, 160)}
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
              defaultValue={current?.amount || (unbilled > 0 ? unbilled : '')}
            />
          </label>
          {quote && (
            <p>
              Accepted proposal · {money(value(quote))}. Remaining before this invoice ·{' '}
              {money(unbilled)}.
            </p>
          )}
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
      {!!issuing.length && (
        <Editor
          title="Review invoice issue"
          button="Confirm issue"
          save={issue}
          close={() => setIssuing([])}
        >
          <p>
            Only drafts are shown. Issued invoices are locked and visible to clients with project access.
          </p>
          {issuing.map((i) => (
            <div key={i.id}>
              <strong>
                {client(i)?.client} · {i.title}
              </strong>
              <small>
                {money(i.amount)} · Due {date(i.due)}
              </small>
            </div>
          ))}
          <strong>Total · {money(sum(issuing.map((i) => i.amount)))}</strong>
        </Editor>
      )}
      {payment && (
        <Editor
          title="Record payment"
          button="Save payment"
          save={collect}
          close={() => setPayment(undefined)}
        >
          <p>
            {payment.title} · {client(payment)?.client}
          </p>
          <strong>Balance · {money(balance(payment))}</strong>
          <label>
            Payment amount (FCFA)
            <input
              type="number"
              name="amount"
              required
              min="1"
              max={balance(payment)}
              defaultValue={balance(payment)}
              step="1"
            />
          </label>
          <label>
            Date received
            <input type="date" name="date" required max={today()} defaultValue={today()} />
          </label>
          <label>
            Payment reference
            <input name="reference" required maxLength={90} placeholder="Bank or receipt reference" />
          </label>
          <small>A partial payment leaves the invoice open until the balance reaches zero.</small>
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
            <p>
              Received · {money(received(printed))}
              <br />
              Balance · {money(balance(printed))}
            </p>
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
  const current = edit === 'new' ? undefined : edit
  const channels = ['LinkedIn', 'Email', 'WhatsApp', 'Website']
  const choices = Array.from(new Set([...channels, ...campaigns.map((c) => c.channel)]))
  const shown = [...campaigns].sort((a, b) => a.due.localeCompare(b.due))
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
      <h2>Campaign schedule</h2>
      <DataTable
        title="Campaigns"
        rows={shown}
        empty="Choose an article below and plan a campaign."
        columns={[
          {
            key: 'name',
            label: 'Campaign',
            value: (c) => c.name,
            render: (c) => (
              <div>
                <strong>{c.name}</strong>
                {c.status !== 'Complete' && c.due < today() && (
                  <small className="op-error">Overdue</small>
                )}
              </div>
            ),
          },
          { key: 'channel', label: 'Channel', value: (c) => c.channel, filter: true },
          { key: 'date', label: 'Target date', value: (c) => c.due, render: (c) => date(c.due) },
          {
            key: 'stage',
            label: 'Status',
            filter: true,
            value: (c) => c.status,
            render: (c) => <Tag>{c.status}</Tag>,
          },
          {
            key: 'article',
            label: 'Article',
            value: (c) => articles.find((e) => e.id === c.articleId)?.published?.en.title || 'Draft',
            render: (c) => (
              <button className="op-link" onClick={() => go('cms', c.articleId)}>
                {articles.find((e) => e.id === c.articleId)?.published?.en.title || 'Review draft'}
              </button>
            ),
          },
        ]}
        actions={(c) => {
          const a = articles.find((e) => e.id === c.articleId)
          return [
            ...(c.status !== 'Complete' ? [{ label: 'Edit campaign', run: () => setEdit(c) }] : []),
            ...(a?.published
              ? [
                  {
                    label: 'View article',
                    run: () => {
                      window.open(
                        '/en/#item-' + encodeURIComponent(a.id),
                        '_blank',
                        'noopener,noreferrer',
                      )
                    },
                  },
                  {
                    label: 'Create branded copy',
                    run: () =>
                      prepareDocument(go, {
                        kind: c.channel === 'Email' ? 'Email' : 'Publication',
                        title: c.name,
                        body: [
                          a.published!.en.title,
                          a.published!.en.summary,
                          a.published!.en.body,
                        ].join('\n\n'),
                      }),
                  },
                ]
              : []),
            ...(c.status === 'Complete'
              ? [{ label: 'Reopen', run: () => void move(c, 'Planned') }]
              : !a?.published
                ? [{ label: 'Review article', run: () => go('cms', c.articleId) }]
                : [
                    {
                      label: c.status === 'Planned' ? 'Mark ready' : 'Mark complete',
                      run: () => void move(c, c.status === 'Planned' ? 'Ready' : 'Complete'),
                    },
                  ]),
          ]
        }}
        bulk={[
          {
            label: 'Mark published articles ready',
            run: (rows) => {
              const ids = rows
                .filter(
                  (c) => c.status === 'Planned' && articles.find((a) => a.id === c.articleId)?.published,
                )
                .map((c) => c.id)
              if (ids.length)
                void update(
                  (d) => {
                    for (const c of d.campaigns || []) if (ids.includes(c.id)) c.status = 'Ready'
                  },
                  'Marked ' + ids.length + ' campaigns ready',
                )
            },
          },
        ]}
      />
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
    const paid = sum(invoices.filter((i) => i.projectId === p.id).map(received))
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
        <button
          className="op-btn"
          onClick={() =>
            prepareDocument(go, {
              kind: 'Report',
              title: 'Project performance · ' + date(today()),
              body: totals
                .map(({ p, done, all, paid, tickets }) =>
                  [
                    '## ' + p.name,
                    p.client + ' · ' + p.stage + ' · Due ' + date(p.due),
                    done + ' of ' + all + ' tasks complete',
                    tickets + ' open tickets',
                    'Received · ' + money(paid),
                  ].join('\n\n'),
                )
                .join('\n\n'),
            })
          }
        >
          Create branded report
        </button>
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
      <h2>Project performance</h2>
      <DataTable
        title="Project results"
        rows={totals.map((t) => ({ ...t, id: t.p.id }))}
        empty="Start a project to view reports."
        columns={[
          {
            key: 'name',
            label: 'Project',
            value: (r) => r.p.name,
            render: (r) => (
              <button className="op-link" onClick={() => go('projects', r.id)}>
                {r.p.name}
              </button>
            ),
          },
          { key: 'client', label: 'Client', filter: true, value: (r) => r.p.client },
          { key: 'stage', label: 'Phase', filter: true, value: (r) => r.p.stage },
          {
            key: 'tasks',
            label: 'Completion',
            value: (r) => (r.all ? Math.round((r.done * 100) / r.all) : 0),
            render: (r) => r.done + ' / ' + r.all + ' tasks',
          },
          { key: 'support', label: 'Open tickets', value: (r) => r.tickets },
          { key: 'received', label: 'Received', value: (r) => r.paid, render: (r) => money(r.paid) },
        ]}
        actions={(r) => [
          { label: 'Open project', run: () => go('projects', r.id) },
          ...(hasBoard ? [{ label: 'Sprint board', run: () => go('board', r.id) }] : []),
          ...(allowed(s.members.find((m) => m.id === member)!.role, 'finance')
            ? [{ label: 'View invoices', run: () => go('finance', r.id) }]
            : []),
          {
            label: 'Draft progress report',
            run: () =>
              prepareDocument(go, {
                kind: 'Report',
                title: r.p.name + ' · Progress report',
                recipient: r.p.client,
                body: [
                  '## Delivery',
                  'Phase · ' + r.p.stage,
                  'Due · ' + date(r.p.due),
                  'Completed tasks · ' + r.done + ' of ' + r.all,
                  '## Support',
                  r.tickets + ' open tickets',
                ].join('\n\n'),
              }),
          },
        ]}
      />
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
