import { HelpTip } from './HelpTip'
import { useBoardCards } from './BoardCards'
import { DocumentContact } from './ContactFields'
import { DataTable } from './DataTable'
import { prepareDocument } from './documentBrand'
import { allowed, projectEntryStages } from '../../scripts/roles.mjs'
import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  Upload,
  Search,
  Columns3,
  List,
  ChevronLeft,
  X,
  CalendarDays,
  Phone,
  Mail,
  MessageSquare,
  Pencil,
  FileText,
  Check,
  Printer,
  Trash2,
  BadgeCheck,
  Send,
  UsersRound,
  GripVertical,
  ArrowUpRight,
  Inbox,
  Building2,
  ChartNoAxesCombined,
  Handshake,
  BadgeDollarSign,
} from 'lucide-react'
import {
  money,
  serviceNames,
  uid,
  now,
  today,
  type PanelProps,
  type State,
  type Lead,
  type Quote,
  type Project,
} from './model'
import './sales.css'

const lanes = ['New', 'Discovery', 'Proposal', 'Won'] as const
const help = [
  'New enquiries appear here.',
  'Review the brief and arrange a call.',
  'Create a proposal for review.',
  'Accept a proposal to start delivery.',
]
const open = (l: Lead) => !['Won', 'Lost'].includes(l.stage)
const title = (l: Lead) => l.organisation || l.name
const person = (s: State, id: string) => s.members.find((m) => m.id === id)?.name || 'Unassigned'
const total = (q: Quote) => q.items.reduce((v, i) => v + i.qty * i.price, 0)
const keyFor = (l: Lead) => contactKey(l.contact) || l.id
const offset = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const stamp = (s: string) =>
  s
    ? new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: s.slice(0, 4) !== today().slice(0, 4) ? 'numeric' : undefined,
        timeZone: 'UTC',
      })
    : 'No date'
const refNo = (q: Quote) => 'EW-' + q.id.replace(/-/g, '').slice(-7).toUpperCase()
const channels: Record<string, string> = { email: 'Email', phone: 'Phone', whatsapp: 'WhatsApp' }
const timeframes: Record<string, string> = {
  soon: 'Within a month',
  quarter: '1–3 months',
  later: 'More than 3 months',
  flexible: 'Flexible',
}
const goals: Record<string, string> = { launch: 'Launch', upgrade: 'Upgrade', unsure: 'Exploring' }
const lookup = (names: Record<string, string>, key: string) => names[key] || key || 'To confirm'
const log = (lead: Lead, author: string, body: string) =>
  lead.activities.unshift({ id: uid(), author, at: now(), body })
const thread = (s: State, id: string, body: string, from: 'team' | 'client') =>
  s.messages.push({ id: uid(), at: now(), leadId: id, body, from, read: from === 'team' })
const byLead = (s: State, l: Lead) =>
  s.quotes.filter((q) => q.leadId === l.id).sort((a, b) => b.created.localeCompare(a.created))
const current = (s: State, l: Lead) =>
  byLead(s, l).find((q) => q.status === 'Accepted') || byLead(s, l).find((q) => q.status !== 'Declined')
const matched = (terms: string, ...parts: string[]) =>
  parts.join(' ').toLowerCase().includes(terms.trim().toLowerCase())

function Dialog({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className="sales-dialog" ref={ref} aria-label={label} onCancel={close}>
      <div className="sales-head">
        <h2>{label}</h2>
        <button type="button" aria-label="Close" className="sales-icon" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function Badge({ value }: { value: string }) {
  return (
    <span className="sales-badge" data-kind={value}>
      {value}
    </span>
  )
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="sales-avatar" title={name} aria-label={name}>
      {name === 'Unassigned'
        ? '–'
        : name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()}
    </span>
  )
}

function OwnerOptions({ state }: { state: State }) {
  return (
    <>
      {state.members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </>
  )
}

const contactKey = (contact: string) =>
  /^\+?[\d ().-]+$/.test(contact)
    ? contact.replace(/\D/g, '').replace(/^00/, '')
    : contact.trim().toLowerCase()
const sampleSheet = [
  'name,organisation,contact,source,need,deliverables',
  'Nami Demo,Example Cooperative,nami@example.org,Referral,"Help field staff log reports, including offline",Mobile reporting form',
  'Isa Demo,Sample College,isa@example.org,Event,Train the admissions team,Staff training session',
].join('\n')

function readSheet(text: string) {
  const rows: string[][] = []
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = input.split('\n')[0]
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ','
  let quoted = false,
    word = '',
    row: string[] = []
  for (let i = 0; i <= input.length; i++) {
    const char = input[i] ?? '\n'
    if (char === '"' && quoted && input[i + 1] === '"') {
      word += '"'
      i++
    } else if (char === '"' && (quoted || word === '')) quoted = !quoted
    else if (!quoted && (char === delimiter || char === '\n')) {
      row.push(word.trim())
      word = ''
      if (char === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else word += char
  }
  if (quoted) throw Error('A quoted cell is missing its closing quote.')
  if (rows.length < 2) throw Error('Include a heading row and at least one contact.')
  if (rows.length > 101) throw Error('Preview up to 100 contacts per file.')
  const names = rows.shift()!.map((s) => s.toLowerCase())
  if (!['name', 'contact', 'need'].every((key) => names.includes(key)))
    throw Error('Include name, contact and need in the first row.')
  if (new Set(names).size !== names.length) throw Error('Use a different heading for each column.')
  return rows.map((row, index) => {
    const get = (key: string) => row[names.indexOf(key)] || ''
    const contact = get('contact')
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
    const validPhone = /^\+?[\d ().-]+$/.test(contact) && /^\d{7,15}$/.test(contactKey(contact))
    const reason =
      row.length !== names.length
        ? 'Check the number of columns'
        : !get('name') || !get('need')
          ? 'Missing name or need'
          : !validEmail && !validPhone
            ? 'Invalid email or number'
            : row.some((s) => s.length > 2500) ||
                contact.length > 254 ||
                get('name').length > 120 ||
                get('organisation').length > 160
              ? 'Field too long'
              : ''
    return {
      id: String(index + 2),
      reason,
      contact,
      preferred: validEmail ? 'email' : 'phone',
      name: get('name'),
      organisation: get('organisation'),
      objective: get('need'),
      source: get('source') || 'Imported list',
      deliverables: get('deliverables'),
    }
  })
}

type ImportRow = ReturnType<typeof readSheet>[number]
const customItems = (text: string) =>
  Array.from(
    new Set(
      text
        .split(/\n|\|/)
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ).map((label) => ({ id: uid(), label, price: 0 }))

function ImportProspects({
  p,
  close,
  done,
}: {
  p: PanelProps
  close: () => void
  done: (count: number) => void
}) {
  const { state, member, update } = p
  const [text, setText] = useState('')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [source, setSource] = useState('')
  const [owner, setOwner] = useState(member)
  const [service, setService] = useState<Lead['service']>('unsure')
  const [followUp, setFollowUp] = useState(offset(1))
  const known = new Set(state.leads.map(keyFor))
  const checked = rows.map((r) => {
    const key = contactKey(r.contact)
    const reason = r.reason || (known.has(key) ? 'Duplicate contact' : '')
    if (!reason) known.add(key)
    return { ...r, reason }
  })
  const ready = checked.filter((r) => !r.reason)
  function change(t: string) {
    setText(t)
    setRows([])
    setError('')
  }
  function inspect() {
    try {
      setRows(readSheet(text))
      setError('')
    } catch (err) {
      setRows([])
      setError((err as Error).message)
    }
  }
  async function add() {
    if (!ready.length || busy || !followUp) return
    setBusy(true)
    const ok = await update(
      (s) => {
        const seen = new Set(s.leads.map(keyFor))
        if (ready.some((r) => seen.has(contactKey(r.contact))))
          throw Error('Contact list changed. Review the import again.')
        const batch = ready.map((r) => {
          const lead: Lead = {
            id: uid(),
            name: r.name,
            organisation: r.organisation,
            contact: r.contact,
            preferred: r.preferred,
            objective: r.objective,
            source: source.trim() || r.source,
            requestedOffers: customItems(r.deliverables),
            goal: 'unsure',
            timeframe: 'flexible',
            budget: '',
            service,
            owner,
            created: now(),
            followUp,
            nextAction: 'Confirm the need and decision maker',
            stage: 'New',
            activities: [],
          }
          log(
            lead,
            person(s, member),
            'Imported from ' + lead.source + '. Confirm the scope before pricing.',
          )
          return lead
        })
        s.leads.unshift(...batch)
      },
      'Added ' + ready.length + ' to the prospect pipeline',
    ).catch(() => false)
    setBusy(false)
    if (ok) done(ready.length)
    else setError('Could not import this batch. Review the records and try again.')
  }
  return (
    <Dialog label="Import prospects" close={close}>
      <p className="sales-help">
        Use fictional data. Paste spreadsheet rows or open a CSV with a header. Include name, contact and
        need. Organisation, source and deliverables are optional. Separate deliverables with |.
      </p>
      <div className="sales-import">
        <div className="sales-between">
          <input
            aria-label="Prospect file"
            type="file"
            accept=".csv,.tsv,text/csv"
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0]
              if (!file) return
              change('')
              if (file.size > 250000) return setError('Please choose a file smaller than 250 KB.')
              try {
                change(await file.text())
              } catch {
                setError('Could not read the selected file.')
              }
            }}
          />
          <button className="sales-link" onClick={() => change(sampleSheet)}>
            Load example
          </button>
        </div>
        <label>
          Prospect rows
          <textarea
            rows={4}
            maxLength={250000}
            placeholder={sampleSheet.split('\n')[0]}
            value={text}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <div className="sales-grid">
          <label>
            Assign to
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              <OwnerOptions state={state} />
            </select>
          </label>
          <label>
            Service area
            <select value={service} onChange={(e) => setService(e.target.value as Lead['service'])}>
              {Object.entries(serviceNames).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Override source
            <input
              value={source}
              maxLength={120}
              placeholder="Keep source from file"
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <label>
            First follow-up
            <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
          </label>
        </div>
        {!!rows.length && (
          <div>
            <strong>
              {ready.length} ready · {rows.length - ready.length} skipped
            </strong>
            <div role="list" className="sales-preview">
              {checked.map((r) => (
                <div role="listitem" className="sales-between" key={r.id}>
                  <div>
                    <strong>
                      {r.id}. {r.name} · {r.organisation}
                    </strong>
                    <small>
                      {r.contact} · {source.trim() || r.source}
                    </small>
                    <small>{r.objective}</small>
                  </div>
                  <span className={r.reason ? 'sales-warn' : ''}>{r.reason || 'New prospect'}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="sales-warn">
            {error}
          </p>
        )}
        <div className="sales-end">
          <button className="sales-btn" disabled={busy} onClick={close}>
            Cancel
          </button>
          {rows.length ? (
            <button
              className="sales-btn sales-primary"
              disabled={!ready.length || busy || !followUp}
              onClick={add}
            >
              Import {ready.length} {ready.length === 1 ? 'prospect' : 'prospects'}
            </button>
          ) : (
            <button className="sales-btn sales-primary" disabled={!text.trim()} onClick={inspect}>
              Review import
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}

function draftNote({ go }: PanelProps, l: Lead) {
  prepareDocument(go, {
    kind: 'Email',
    recipient: l.name,
    email: l.preferred === 'email' ? l.contact : '',
    title: 'Following up with ' + title(l),
    body: [
      'Hello ' + l.name + ',',
      'I’d like to confirm the need we discussed.',
      l.objective,
      l.requestedOffers?.length
        ? 'We could help with ' + l.requestedOffers.map((o) => o.label).join(', ') + '.'
        : '',
      'Would a short call this week work for you?',
    ]
      .filter(Boolean)
      .join('\n\n'),
  })
}

function draftQuote({ go }: PanelProps, l: Lead, q: Quote) {
  prepareDocument(go, {
    kind: 'Proposal',
    recipient: l.name,
    email: l.preferred === 'email' ? l.contact : '',
    title: q.title,
    reference: refNo(q),
    body: [
      '## Your brief',
      l.objective,
      '## Deliverables',
      ...q.items.map((i) => i.qty + ' × ' + i.label + ' · ' + money(i.qty * i.price)),
      'Total · ' + money(total(q)),
      q.notes,
      'Valid until ' + stamp(q.validUntil),
    ]
      .filter(Boolean)
      .join('\n\n'),
  })
}

function PipelineTable({
  p,
  records,
  contacts,
  move,
}: {
  p: PanelProps
  records: Lead[]
  contacts: boolean
  move: (id: string, stage: Lead['stage']) => Promise<void>
}) {
  const { state, member, go, view, update } = p
  const count = (l: Lead) => state.leads.filter((i) => keyFor(i) === keyFor(l)).length
  async function assign(rows: Lead[], schedule: boolean) {
    const ids = new Set(rows.filter(open).map((r) => r.id))
    if (!ids.size) return
    await update(
      (s) => {
        for (const l of s.leads)
          if (open(l) && ids.has(l.id)) {
            if (schedule) {
              l.followUp = offset(1)
              l.nextAction ||= 'Confirm scope and next steps'
            } else l.owner = member
            log(
              l,
              person(s, member),
              schedule ? 'Follow-up scheduled for ' + l.followUp : 'Assigned to ' + person(s, member),
            )
          }
      },
      schedule ? 'Follow-ups scheduled for tomorrow' : 'Open enquiries assigned to you',
    )
  }
  return (
    <DataTable
      title={contacts ? 'Contact directory' : 'Opportunity register'}
      rows={records}
      columns={[
        {
          key: 'name',
          label: contacts ? 'Contact' : 'Organisation',
          value: (l) => (contacts ? l.name : title(l)),
          render: (l) => (
            <div>
              <button className="sales-link" onClick={() => go(view, l.id)}>
                {contacts ? l.name : title(l)}
              </button>
              <small>{contacts ? l.organisation : l.name}</small>
            </div>
          ),
        },
        {
          key: 'about',
          label: contacts ? 'Address' : 'Service',
          value: (l) => (contacts ? l.contact : serviceNames[l.service]),
          filter: !contacts,
        },
        { key: 'source', label: 'Source', value: (l) => l.source, filter: true },
        { key: 'owner', label: 'Owner', value: (l) => person(state, l.owner), filter: true },
        {
          key: 'follow',
          label: contacts ? 'Enquiries' : 'Follow-up',
          value: (l) => (contacts ? count(l) : open(l) ? l.followUp : ''),
          render: (l) => (contacts ? count(l) : open(l) ? stamp(l.followUp) : 'Closed'),
        },
        {
          key: 'stage',
          label: 'Stage',
          value: (l) => l.stage,
          filter: true,
          render: (l) => <Badge value={l.stage} />,
        },
      ]}
      actions={(l) => {
        const project = state.projects.find((pr) => pr.leadId === l.id)
        const q = current(state, l)
        return [
          { label: 'View details', run: () => go(view, l.id) },
          { label: 'Draft outreach', run: () => draftNote(p, l) },
          { label: 'Messages', run: () => go('inbox', l.id) },
          ...(project ? [{ label: 'Open project', run: () => go('projects', project.id) }] : []),
          ...(open(l) || q
            ? [
                {
                  label: q ? 'Open proposal' : 'Create proposal',
                  run: () => go('proposals', q?.id || l.id),
                },
              ]
            : []),
          ...(l.stage === 'New'
            ? [{ label: 'Start discovery', run: () => void move(l.id, 'Discovery') }]
            : []),
          ...(l.stage === 'Lost'
            ? [{ label: 'Reopen enquiry', run: () => void move(l.id, 'New') }]
            : []),
        ]
      }}
      bulk={[
        { label: 'Assign open enquiries to me', run: (rows) => void assign(rows, false) },
        { label: 'Follow up open enquiries tomorrow', run: (rows) => void assign(rows, true) },
      ]}
    />
  )
}

function SourceReport({ s }: { s: State }) {
  const sources = Array.from(new Set(s.leads.map((l) => l.source))).map((source) => {
    const leads = s.leads.filter((l) => l.source === source)
    const won = leads.filter((l) => l.stage === 'Won')
    const closed = leads.filter((l) => !open(l))
    const accepted = won.reduce(
      (n, l) =>
        n +
        byLead(s, l)
          .filter((q) => q.status === 'Accepted')
          .reduce((a, q) => a + total(q), 0),
      0,
    )
    return {
      id: source || 'Unknown',
      source,
      leads: leads.length,
      won: won.length,
      closed: closed.length,
      rate: closed.length ? Math.round((won.length * 100) / closed.length) : -1,
      accepted,
    }
  })
  return (
    <details className="sales-sources">
      <summary>
        Source performance · {sources.length} {sources.length === 1 ? 'channel' : 'channels'}
      </summary>

      <DataTable
        title="Acquisition channels"
        help="Win rate counts won enquiries as a share of all decided enquiries. Accepted value comes from approved proposals across the full pipeline."
        rows={sources}
        columns={[
          { key: 'source', label: 'Channel', value: (r) => r.source },
          { key: 'leads', label: 'Enquiries', value: (r) => r.leads },
          { key: 'won', label: 'Won', value: (r) => r.won },
          { key: 'closed', label: 'Decided', value: (r) => r.closed },
          {
            key: 'rate',
            label: 'Win rate',
            value: (r) => r.rate,
            render: (r) => (r.rate < 0 ? 'Pending' : r.rate + '%'),
          },
          {
            key: 'value',
            label: 'Accepted',
            value: (r) => r.accepted,
            render: (r) => money(r.accepted),
          },
        ]}
      />
    </details>
  )
}

function EnquiryForm({
  p,
  lead,
  close,
  repeat,
}: {
  p: PanelProps
  lead?: Lead
  close: () => void
  repeat?: boolean
}) {
  const { state, update, go, view, member } = p
  const edit = lead && !repeat
  const [busy, setBusy] = useState(false)
  const [channel, setChannel] = useState(lead?.preferred || 'email')
  const initial = edit ? lead : undefined
  const checkedItems = initial?.requestedOffers || []
  const standardItems = [
    ...checkedItems.filter((o) => o.id.startsWith('offer-')),
    ...state.entries.flatMap((e) =>
      e.kind === 'offer' && e.published && !checkedItems.some((o) => o.id === e.id)
        ? [{ id: e.id, label: e.published.en.title, price: e.published.price }]
        : [],
    ),
  ]
  const agreed = edit && (lead.stage === 'Won' || !!current(state, lead))
  const [error, setError] = useState('')
  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const get = (name: string) => String(form.get(name) || '').trim()
    if (!get('name') || !get('objective') || !get('contact'))
      return setError('Add a contact name, reply address and project brief.')
    if (channel !== 'email' && !/^\+?[\d ().-]+$/.test(get('contact')))
      return setError('Use a phone number for this contact method.')
    if (channel !== 'email' && !/^\d{7,15}$/.test(get('contact').replace(/\D/g, '')))
      return setError('Enter between 7 and 15 digits.')
    const contact = {
      name: get('name'),
      organisation: get('organisation'),
      contact: get('contact'),
      preferred: channel,
    }
    const selected = form.getAll('catalogue')
    const requestedOffers = agreed
      ? lead.requestedOffers
      : [...standardItems.filter((o) => selected.includes(o.id)), ...customItems(get('deliverables'))]
    if (
      !edit &&
      !repeat &&
      state.leads.some(
        (l) =>
          keyFor(l) === contactKey(contact.contact) &&
          l.objective.trim().toLowerCase() === get('objective').toLowerCase(),
      )
    ) {
      return setError(
        'This contact already has an identical brief. Open that enquiry or add a different need.',
      )
    }
    const fields = {
      ...contact,
      requestedOffers,
      source: get('source') || 'Team',
      service: agreed ? lead.service : (get('service') as Lead['service']),
      objective: get('objective'),
      goal: get('goal'),
      budget: get('budget'),
      timeframe: get('timeframe'),
      owner: get('owner'),
    }
    const id = edit ? lead.id : uid()
    setBusy(true)
    const saved = await update(
      (s) => {
        if (edit) {
          const linked = s.leads.filter((l) => keyFor(l) === keyFor(lead))
          for (const l of linked) Object.assign(l, contact)
          const item = s.leads.find((l) => l.id === id)!
          Object.assign(item, fields)
          log(item, person(s, member), 'Updated contact and brief.')
        } else {
          const item: Lead = {
            ...fields,
            id,

            created: now(),
            stage: 'New',
            nextAction: 'Confirm the requested work with the client',
            followUp: offset(1),
            activities: [],
          }
          log(item, person(s, member), 'Registered an enquiry from ' + item.source + '.')
          s.leads.unshift(item)
        }
      },
      edit ? 'Contact and brief updated' : 'Enquiry added to pipeline',
    )
    setBusy(false)
    if (saved) {
      close()
      go(view === 'contacts' ? 'contacts' : 'crm', id)
    }
  }
  const linked = edit ? state.leads.filter((l) => keyFor(l) === keyFor(lead)).length : 0
  return (
    <Dialog
      label={
        edit
          ? 'Edit contact and brief'
          : view === 'contacts'
            ? 'Add a contact and enquiry'
            : 'New enquiry'
      }
      close={close}
    >
      <form onSubmit={save}>
        <p className="sales-help">
          {linked > 1
            ? 'Contact changes apply to all ' + linked + ' enquiries linked to this address.'
            : 'Use fictional details in this demonstration.'}
        </p>
        <div className="sales-grid">
          <label>
            Contact name
            <input name="name" required defaultValue={lead?.name} maxLength={120} />
          </label>
          <label>
            Organisation
            <input name="organisation" defaultValue={lead?.organisation} maxLength={150} />
          </label>
          <label>
            Preferred channel
            <select name="preferred" value={channel} onChange={(e) => setChannel(e.target.value)}>
              {Object.entries(channels).map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {channel === 'email' ? 'Email address' : 'Phone number'}
            <input
              key={channel}
              name="contact"
              type={channel === 'email' ? 'email' : 'tel'}
              defaultValue={channel === lead?.preferred ? lead.contact : ''}
              required
              maxLength={254}
              placeholder={channel === 'email' ? 'demo@example.org' : '+228 …'}
            />
          </label>
          <label>
            Service
            <select name="service" disabled={agreed} defaultValue={initial?.service || 'unsure'}>
              {Object.entries(serviceNames).map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Project type
            <select name="goal" defaultValue={initial?.goal || 'unsure'}>
              {Object.entries(goals).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="sales-wide">
            Project brief
            <textarea
              name="objective"
              rows={3}
              defaultValue={initial?.objective}
              required
              maxLength={2500}
              placeholder="What should change for the client?"
            />
          </label>
          {agreed ? (
            <p className="sales-wide sales-help">
              Your proposal holds the agreed items. Revise it there to keep scope and pricing together.
            </p>
          ) : (
            <div className="sales-wide sales-scope">
              <label>
                Proposed deliverables
                <textarea
                  name="deliverables"
                  rows={2}
                  maxLength={2200}
                  defaultValue={checkedItems
                    .filter((o) => !o.id.startsWith('offer-'))
                    .map((o) => o.label)
                    .join('\n')}
                  placeholder="One custom item per line. Price each item in the proposal."
                />
              </label>
              {!!standardItems.length && (
                <details open={!!checkedItems.length}>
                  <summary>Choose from the service catalogue</summary>
                  {standardItems.map((o) => (
                    <label key={o.id}>
                      <input
                        type="checkbox"
                        name="catalogue"
                        value={o.id}
                        defaultChecked={checkedItems.some((item) => item.id === o.id)}
                      />
                      <span>{o.label}</span>
                      <small>{money(o.price)}</small>
                    </label>
                  ))}
                </details>
              )}
            </div>
          )}
          <label>
            Budget
            <input
              name="budget"
              defaultValue={initial?.budget}
              maxLength={120}
              placeholder="Range and currency"
            />
          </label>
          <label>
            Timeframe
            <select name="timeframe" defaultValue={initial?.timeframe || 'flexible'}>
              {Object.entries(timeframes).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Owner
            <select name="owner" defaultValue={initial?.owner || member}>
              <OwnerOptions state={state} />
            </select>
          </label>
          <label>
            Source
            <input
              name="source"
              list="prospect-sources"
              required
              defaultValue={initial?.source || 'Direct'}
              maxLength={150}
            />
          </label>
          <datalist id="prospect-sources">
            {[
              'Direct',
              'Referral',
              'LinkedIn',
              'Phone',
              'WhatsApp',
              'Email',
              'Event',
              'Public opportunity',
              'Partner',
            ].map((label) => (
              <option value={label} key={label} />
            ))}
          </datalist>
        </div>
        {error && (
          <p role="alert" className="sales-warn">
            {error}
          </p>
        )}
        <div className="sales-end">
          <button type="button" className="sales-btn" onClick={close}>
            Cancel
          </button>
          <button className="sales-btn sales-primary" disabled={busy}>
            {edit ? 'Save changes' : 'Create enquiry'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function Directory({ p }: { p: PanelProps }) {
  const { state, view, go, member, update } = p
  const contacts = view === 'contacts'
  const [added, setAdded] = useState(false)
  const [importing, setImporting] = useState(false)
  const [list, setList] = useState(false)
  const [find, setFind] = useState('')
  const [owner, setOwner] = useState('')
  const [stage, setStage] = useState('')
  const [over, setOver] = useState('')
  const [due, setDue] = useState(false)
  const [message, setMessage] = useState('')
  const visible = state.leads.filter(
    (l) =>
      (!owner || l.owner === owner) &&
      (!stage || stage === l.stage) &&
      (!due || (open(l) && l.followUp && l.followUp <= today())) &&
      matched(find, l.name, l.organisation, l.contact, l.objective, serviceNames[l.service], l.source),
  )
  const records = contacts
    ? visible.filter((l, i) => visible.findIndex((item) => keyFor(l) === keyFor(item)) === i)
    : visible
  const cards = useBoardCards(
    'sales',
    member,
    records.filter((l) => l.stage !== 'Lost'),
  )
  const active = records.filter(open)
  const lost = records.filter((l) => l.stage === 'Lost').length
  const quotes = active.map((l) => current(state, l))
  const pipelineValue = quotes.reduce((sum, q) => sum + (q ? total(q) : 0), 0)
  const dueCount = state.leads.filter((l) => open(l) && l.followUp && l.followUp <= today()).length
  const reset = () => {
    setFind('')
    setOwner('')
    setStage('')
    setDue(false)
  }
  async function move(leadId: string, stage: Lead['stage']) {
    setOver('')
    const l = state.leads.find((item) => item.id === leadId)
    if (!l || l.stage === stage) return
    if (stage === 'Won') {
      setMessage('Open the enquiry and accept its proposal in the client preview to create the project.')
      return
    }
    if (l.stage === 'Won') return
    setMessage('')
    await update((s) => {
      const item = s.leads.find((v) => v.id === l.id)!
      item.stage = stage
      log(item, person(s, member), 'Moved to ' + stage + '.')
    }, 'Enquiry moved to ' + stage)
  }
  return (
    <>
      <div className="sales-head">
        <div>
          <div className="sales-summary" aria-live="polite">
            {contacts ? (
              <>
                <span>
                  <UsersRound /> <strong>{records.length}</strong> contacts
                </span>
                <span>
                  <Building2 />{' '}
                  <strong>
                    {
                      new Set(records.map((l) => l.organisation.trim().toLowerCase()).filter(Boolean))
                        .size
                    }
                  </strong>{' '}
                  organisations
                </span>
              </>
            ) : (
              <>
                <span>
                  <Inbox /> <strong>{active.length}</strong> open
                </span>
                <span>
                  <BadgeDollarSign /> <strong>{money(pipelineValue)}</strong> in proposals
                </span>
                <span>
                  <Handshake /> <strong>{records.filter((l) => l.stage === 'Won').length}</strong> won
                </span>
                <HelpTip label="Sales stages">
                  Open an enquiry to edit its stage. When the client accepts a shared proposal, the
                  enquiry moves to Won and a project opens.
                </HelpTip>
              </>
            )}
          </div>
        </div>
        <div className="sales-actions">
          <button className="sales-btn" onClick={() => setImporting(true)}>
            <Upload />
            Import prospects
          </button>
          <button className="sales-btn sales-primary" onClick={() => setAdded(true)}>
            <Plus />
            {contacts ? 'Add contact' : 'New enquiry'}
          </button>
        </div>
      </div>
      {!(contacts || list) && (
        <div className="sales-toolbar">
          <label className="sales-search">
            <Search />
            <input
              aria-label="Search enquiries"
              placeholder="Search people, clients or briefs"
              type="search"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
          <select
            className="sales-select"
            aria-label="Filter by owner"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">All owners</option>
            <OwnerOptions state={state} />
          </select>
          {!contacts && (
            <>
              <button className="sales-btn" aria-pressed={due} onClick={() => setDue(!due)}>
                <CalendarDays />
                Due now · {dueCount}
              </button>
              {cards.switcher}
              <div className="sales-toggle">
                <button
                  className="sales-icon"
                  aria-label="Board view"
                  aria-pressed={!list}
                  onClick={() => {
                    setList(false)
                    setStage('')
                  }}
                >
                  <Columns3 />
                </button>
                <button
                  className="sales-icon"
                  aria-label="List view"
                  aria-pressed={list}
                  onClick={() => setList(true)}
                >
                  <List />
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {list && !contacts && (
        <div className="sales-between">
          <button
            className="sales-btn"
            aria-label="Board view"
            onClick={() => {
              setList(false)
              reset()
            }}
          >
            <Columns3 />
            Board view
          </button>
          {(find || stage || owner || due) && (
            <button className="sales-link" onClick={reset}>
              Clear board filters
            </button>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="sales-notice">
          {message}
        </p>
      )}
      {records.length === 0 ? (
        <div className="sales-empty">
          <UsersRound />
          <h3>{state.leads.length ? 'No matches' : 'Start your pipeline'}</h3>
          {state.leads.length ? (
            <button className="sales-btn" onClick={reset}>
              Clear filters
            </button>
          ) : (
            <p>Create an enquiry here or complete the project brief on the site.</p>
          )}
        </div>
      ) : contacts || list ? (
        <PipelineTable p={p} records={records} contacts={contacts} move={move} />
      ) : (
        <>
          <div className="sales-board">
            {lanes.map((stage, i) => {
              const group = records.filter((l) => l.stage === stage)
              return (
                <section
                  className="sales-lane"
                  data-over={over === stage}
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setOver(stage)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    void move(e.dataTransfer.getData('text/plain'), stage)
                  }}
                >
                  <h3 data-lane={stage}>
                    {stage}
                    <span>{group.length}</span>
                  </h3>
                  {group.length === 0 && <p className="sales-slot">{help[i]}</p>}
                  {group.map((l) => {
                    const quote = current(state, l)
                    return (
                      <article
                        key={l.id}
                        className="sales-card"
                        data-open={cards.isOpen(l.id)}
                        draggable={open(l)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', l.id)
                          setMessage('')
                        }}
                        onDragEnd={() => setOver('')}
                      >
                        <div className="bc-heading">
                          <button type="button" title={title(l)} onClick={() => go('crm', l.id)}>
                            {title(l)}
                          </button>
                          {cards.toggle(l.id, title(l))}
                        </div>
                        {cards.isOpen(l.id) && (
                          <div className="bc-details">
                            <div className="sales-cardtop">
                              <span data-service={l.service}>{serviceNames[l.service]}</span>
                              {open(l) && <GripVertical aria-hidden="true" />}
                            </div>
                            <span>
                              {l.name}
                              {l.source ? ' · ' + l.source : ''}
                            </span>
                            {l.objective && <p>{l.objective}</p>}
                            {l.nextAction && open(l) && (
                              <div className="sales-next">
                                <strong>Next step</strong>
                                <p>{l.nextAction}</p>
                              </div>
                            )}
                            {(quote || l.budget) && (
                              <b>{quote ? money(total(quote)) : 'Budget · ' + l.budget}</b>
                            )}
                            <span>Owner · {person(state, l.owner)}</span>
                            <button type="button" className="sales-link" onClick={() => go('crm', l.id)}>
                              Open enquiry <ArrowUpRight aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        <span className="sales-cardbottom">
                          <span
                            className={
                              open(l) && l.followUp && l.followUp <= today() ? 'sales-warn' : ''
                            }
                          >
                            {l.stage === 'Won' ? (
                              <>
                                <BadgeCheck />
                                Won
                              </>
                            ) : (
                              <>
                                <CalendarDays />
                                {stamp(l.followUp)}
                              </>
                            )}
                          </span>
                          <Avatar name={person(state, l.owner)} />
                        </span>
                      </article>
                    )
                  })}
                </section>
              )
            })}
          </div>
          {lost > 0 && (
            <div className="sales-foot">
              <button
                className="sales-link"
                onClick={() => {
                  setList(true)
                  setStage('Lost')
                }}
              >
                Lost enquiries ({lost})
              </button>
            </div>
          )}
        </>
      )}
      {!contacts && !!state.leads.length && <SourceReport s={state} />}
      {importing && (
        <ImportProspects
          p={p}
          close={() => setImporting(false)}
          done={(n) => {
            reset()
            setList(false)
            setImporting(false)
            setMessage(
              'Added ' + n + ' to your pipeline. Open a record to review needs and prepare a proposal.',
            )
          }}
        />
      )}
      {added && <EnquiryForm p={p} close={() => setAdded(false)} />}
    </>
  )
}

function ProposalRows({ p, quotes }: { p: PanelProps; quotes: Quote[] }) {
  return (
    <div className="sales-quotes">
      {quotes.map((q) => (
        <button key={q.id} onClick={() => p.go('proposals', q.id)}>
          <FileText />
          <span>
            <strong>{q.title}</strong>
            <small>
              {p.state.leads.find((l) => l.id === q.leadId)?.organisation ||
                p.state.leads.find((l) => l.id === q.leadId)?.name}{' '}
              · {refNo(q)} · Valid until {stamp(q.validUntil)}
            </small>
          </span>
          <span>
            <b>{money(total(q))}</b>
            <Badge value={q.status} />
          </span>
        </button>
      ))}
    </div>
  )
}

function AccountProgress({ p, l, project }: { p: PanelProps; l: Lead; project?: Project }) {
  const { state, member, go } = p
  const role = state.members.find((m) => m.id === member)?.role || ''
  const work = state.tasks.filter((t) => t.projectId === project?.id)
  const done = work.filter((t) => t.status === 'Done').length
  const quote = current(state, l)
  const status = project
    ? project.stage === 'Complete'
      ? 'Delivered'
      : 'Active project'
    : l.stage === 'Lost'
      ? 'Closed'
      : quote?.status === 'Shared'
        ? 'Awaiting decision'
        : quote
          ? 'Draft proposal'
          : l.stage === 'New'
            ? 'Prospect'
            : 'Needs review'
  const index = project ? (project.stage === 'Complete' ? 4 : 3) : quote ? 2 : l.stage === 'New' ? 0 : 1
  return (
    <section className="sales-panel sales-progress">
      <div className="sales-between">
        <h3>{status}</h3>
        <span>{quote ? money(total(quote)) : 'No proposal yet'}</span>
      </div>
      {l.stage !== 'Lost' && (
        <ol>
          {['Enquiry', 'Review', 'Proposal', 'Project', 'Handover'].map((step, i) => (
            <li key={step} aria-current={index === i ? 'step' : undefined} data-done={i < index}>
              {step}
            </li>
          ))}
        </ol>
      )}
      <div className="sales-between">
        <p className="sales-help">
          {project
            ? [
                project.name,
                done + ' of ' + work.length + ' tasks done',
                person(state, project.owner),
                'Due ' + stamp(project.due),
              ].join(' · ')
            : l.stage === 'Lost'
              ? 'Reopen the enquiry from the follow-up panel if the client returns.'
              : [
                  l.nextAction || 'Arrange a conversation',
                  person(state, l.owner),
                  stamp(l.followUp),
                ].join(' · ')}
        </p>
        {project && allowed(role, 'finance') && (
          <button className="sales-link" onClick={() => go('finance', project.id)}>
            Project billing
          </button>
        )}
      </div>
    </section>
  )
}

function LeadDetail({ p, l }: { p: PanelProps; l: Lead }) {
  const { state, go, update, member, view } = p
  const [modal, setModal] = useState<'edit' | 'repeat' | ''>('')
  const quotes = byLead(state, l)
  const project = state.projects.find((pr) => pr.leadId === l.id)
  const linked = state.leads.filter((x) => keyFor(x) === keyFor(l) && x.id !== l.id)
  const currentQuote = quotes.find((q) => q.status === 'Draft' || q.status === 'Shared')
  const [saving, setSaving] = useState(false)
  async function saveNext(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const stage = String(data.get('stage')) as Lead['stage']
    const owner = String(data.get('owner'))
    const nextAction = String(data.get('nextAction')).trim()
    const followUp = String(data.get('followUp'))
    setSaving(true)
    await update((s) => {
      const item = s.leads.find((v) => v.id === l.id)!
      if (item.stage === 'Won') return
      Object.assign(item, { stage, owner, nextAction, followUp })
      log(
        item,
        person(s, member),
        [stage, person(s, owner), nextAction, followUp].filter(Boolean).join(' · '),
      )
    }, 'Follow-up saved')
    setSaving(false)
  }
  async function note(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const text = String(data.get('note')).trim()
    if (!text) return
    setSaving(true)
    if (
      await update((s) => {
        log(
          s.leads.find((v) => v.id === l.id)!,
          person(s, member),
          data.get('kind') + ' · ' + text,
        )
      }, 'Activity recorded')
    )
      form.reset()
    setSaving(false)
  }
  return (
    <>
      <button className="sales-link" onClick={() => go(view)}>
        <ChevronLeft />
        {view === 'contacts' ? 'Contacts' : 'Sales pipeline'}
      </button>
      <div className="sales-head">
        <div>
          <h2>{title(l)}</h2>
          <p className="sales-help">
            {l.source} · Received {stamp(l.created)}
          </p>
        </div>
        <div className="sales-actions">
          <button className="sales-btn" onClick={() => setModal('edit')}>
            <Pencil />
            Edit details
          </button>
          <button className="sales-btn" onClick={() => draftNote(p, l)}>
            <Mail />
            Draft outreach
          </button>
          <button className="sales-btn" onClick={() => go('inbox', l.id)}>
            <MessageSquare />
            Messages
          </button>
          {project ? (
            <button className="sales-btn sales-primary" onClick={() => go('projects', project.id)}>
              Open project
            </button>
          ) : (
            open(l) && (
              <button
                className="sales-btn sales-primary"
                onClick={() => go('proposals', currentQuote?.id || l.id)}
              >
                <FileText />
                {currentQuote ? 'Open proposal' : 'Create proposal'}
              </button>
            )
          )}
        </div>
      </div>
      <AccountProgress p={p} l={l} project={project} />
      <div className="sales-split">
        <div>
          <section className="sales-panel">
            <div className="sales-between">
              <h3>Project brief</h3>
              <Badge value={l.stage} />
            </div>
            <p className="sales-prose">{l.objective}</p>
            {!!l.requestedOffers?.length && (
              <div className="sales-request">
                <h3>Selected offers</h3>
                {l.requestedOffers.map((o) => (
                  <p key={o.id}>
                    <span>{o.label}</span>
                    <strong>{o.price ? money(o.price) : 'To price'}</strong>
                  </p>
                ))}
              </div>
            )}
            <dl className="sales-grid">
              <div>
                <dt>Service</dt>
                <dd>{serviceNames[l.service]}</dd>
              </div>
              <div>
                <dt>Project type</dt>
                <dd>{lookup(goals, l.goal)}</dd>
              </div>
              <div>
                <dt>Budget</dt>
                <dd>{l.budget || 'To discuss'}</dd>
              </div>
              <div>
                <dt>Timeframe</dt>
                <dd>{lookup(timeframes, l.timeframe)}</dd>
              </div>
            </dl>
          </section>
          {quotes.length > 0 && (
            <section className="sales-panel">
              <h3>Proposals</h3>
              <ProposalRows p={p} quotes={quotes} />
            </section>
          )}
          <section className="sales-panel">
            <h3>Internal activity</h3>
            <form onSubmit={note} className="sales-note">
              <textarea
                aria-label="Activity note"
                rows={3}
                name="note"
                placeholder="What did you learn? Record a decision or next step."
                required
                maxLength={1600}
              />
              <div className="sales-between">
                <select aria-label="Activity type" name="kind">
                  {['Note', 'Call', 'Meeting', 'Email', 'WhatsApp'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button className="sales-btn" disabled={saving}>
                  Log activity
                </button>
              </div>
            </form>
            <div className="sales-timeline">
              {[...l.activities]
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((a) => (
                  <article key={a.id}>
                    <small>
                      {a.author} · {stamp(a.at)} · {a.at.slice(11, 16)} UTC
                    </small>
                    <p>{a.body}</p>
                  </article>
                ))}
            </div>
          </section>
        </div>
        <div>
          <section className="sales-panel">
            <h3>Contact</h3>
            <p className="sales-person">
              <Avatar name={l.name} />
              <strong>{l.name}</strong>
            </p>
            <p className="sales-person">
              {l.preferred === 'email' ? <Mail /> : <Phone />}
              {lookup(channels, l.preferred)}
            </p>
            <p>{l.contact}</p>
            <button className="sales-link" onClick={() => setModal('repeat')}>
              <Plus />
              Another enquiry
            </button>
            {linked.length > 0 && (
              <div className="sales-related">
                <small>Other enquiries</small>
                {linked.map((item) => (
                  <button className="sales-link" key={item.id} onClick={() => go(view, item.id)}>
                    {serviceNames[item.service]} · {stamp(item.created)}
                  </button>
                ))}
              </div>
            )}
          </section>
          {l.stage !== 'Won' && (
            <section className="sales-panel">
              <h3>Next step</h3>
              <form
                className="sales-stack"
                key={JSON.stringify([l.owner, l.stage, l.followUp, l.nextAction])}
                onSubmit={saveNext}
              >
                <label>
                  Stage
                  <select name="stage" defaultValue={l.stage}>
                    {['New', 'Discovery', 'Proposal', 'Lost'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Owner
                  <select name="owner" defaultValue={l.owner || member}>
                    <OwnerOptions state={state} />
                  </select>
                </label>
                <label>
                  Next action
                  <input
                    maxLength={220}
                    name="nextAction"
                    defaultValue={l.nextAction}
                    placeholder="Discuss the brief with the client"
                  />
                </label>
                <label>
                  Follow-up date
                  <input name="followUp" type="date" defaultValue={l.followUp} />
                </label>
                <button className="sales-btn" disabled={saving}>
                  Save follow-up
                </button>
                <small>
                  Acceptance of a shared proposal moves this enquiry to Won and creates its delivery
                  project.
                </small>
              </form>
            </section>
          )}
        </div>
      </div>
      {modal && <EnquiryForm p={p} lead={l} repeat={modal === 'repeat'} close={() => setModal('')} />}
    </>
  )
}

function Proposals({ p }: { p: PanelProps }) {
  const { state, go } = p
  const [choose, setChoose] = useState(false)
  const [status, setStatus] = useState('')
  const quotes = state.quotes
    .filter((q) => !status || q.status === status)
    .sort((a, b) => b.created.localeCompare(a.created))
  const shared = state.quotes.filter((q) => q.status === 'Shared')
  return (
    <>
      <div className="sales-head">
        <div>
          <div className="sales-summary">
            <span>
              <FileText />
              <strong>{shared.length}</strong> shared
            </span>
            <span>
              <ChartNoAxesCombined /> <strong>{money(shared.reduce((v, q) => v + total(q), 0))}</strong>{' '}
              awaiting review
            </span>
          </div>
        </div>
        <button className="sales-btn sales-primary" onClick={() => setChoose(true)}>
          <Plus />
          New proposal
        </button>
      </div>
      <div className="sales-breakdown" role="group" aria-label="Filter by proposal status">
        {['Draft', 'Shared', 'Accepted', 'Declined'].map((value) => {
          const byStatus = state.quotes.filter((q) => q.status === value)
          return (
            <button
              key={value}
              aria-pressed={status === value}
              onClick={() => setStatus(status === value ? '' : value)}
            >
              <span>
                <Badge value={value} />
                <small>{byStatus.length}</small>
              </span>
              <strong>{money(byStatus.reduce((n, q) => n + total(q), 0))}</strong>
            </button>
          )
        })}
      </div>
      <DataTable
        title="Proposal register"
        rows={quotes}
        empty="No matching proposals. Start from an open enquiry."
        columns={[
          {
            key: 'title',
            label: 'Proposal',
            value: (q) => q.title,
            render: (q) => (
              <div>
                <button className="sales-link" onClick={() => go('proposals', q.id)}>
                  {q.title}
                </button>
                <small>{refNo(q)}</small>
              </div>
            ),
          },
          { key: 'ref', label: 'Reference', value: refNo },
          {
            key: 'client',
            label: 'Client',
            value: (q) =>
              state.leads.find((l) => l.id === q.leadId)?.organisation ||
              state.leads.find((l) => l.id === q.leadId)?.name ||
              'Unlinked',
            filter: true,
          },
          {
            key: 'status',
            label: 'Status',
            filter: true,
            value: (q) => q.status,
            render: (q) => <Badge value={q.status} />,
          },
          {
            key: 'expires',
            label: 'Valid until',
            value: (q) => q.validUntil,
            render: (q) => stamp(q.validUntil),
          },
          {
            key: 'amount',
            label: 'Value',
            value: total,
            render: (q) => money(total(q)),
            align: 'right',
          },
        ]}
        actions={(q) => {
          const l = state.leads.find((l) => l.id === q.leadId)
          const project = state.projects.find((pr) => pr.leadId === q.leadId)
          return [
            { label: 'Open proposal', run: () => go('proposals', q.id) },
            ...(l
              ? [
                  { label: 'View enquiry', run: () => go('crm', l.id) },
                  { label: 'Create branded copy', run: () => draftQuote(p, l, q) },
                ]
              : []),
            ...(project ? [{ label: 'Open project', run: () => go('projects', project.id) }] : []),
          ]
        }}
      />
      {choose && (
        <Dialog label="Choose an open enquiry" close={() => setChoose(false)}>
          <p className="sales-help">Open a current quote or prepare a new proposal for this client.</p>
          <div className="sales-choices">
            {state.leads.filter(open).map((l) => {
              const draft = byLead(state, l).find((q) => q.status === 'Shared' || q.status === 'Draft')
              return (
                <button key={l.id} onClick={() => go('proposals', draft?.id || l.id)}>
                  <span>
                    <strong>{title(l)}</strong>
                    <small>
                      {serviceNames[l.service]} · {l.name}
                    </small>
                  </span>
                  <Badge value={draft?.status || 'New'} />
                </button>
              )
            })}
            <button className="sales-link" onClick={() => go('crm')}>
              Open sales pipeline
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function proposalSeed(s: State, l: Lead): Quote {
  const offer = s.entries.find(
    (e) => e.kind === 'offer' && e.published && e.published.service === l.service,
  )?.published
  return {
    id: uid(),
    leadId: l.id,
    title: serviceNames[l.service] + ' for ' + title(l),
    created: now(),
    validUntil: offset(30),
    status: 'Draft',
    notes: '',
    items: l.requestedOffers?.length
      ? l.requestedOffers.map((o) => ({ label: o.label, qty: 1, price: o.price }))
      : [{ label: offer?.en.title || serviceNames[l.service], qty: 1, price: offer?.price || 0 }],
  }
}

type EntryStage = Exclude<Project['stage'], 'Complete'>
const entryPlans = {
  Discover: {
    label: serviceNames.identity,
    first: 'Confirm the audience and purpose',
    goal: 'Agree who the organisation serves and how the identity should communicate its purpose.',
  },
  Develop: {
    label: serviceNames.technology,
    first: 'Review the existing brief and design files',
    goal: 'Agree what to build, what to reuse and how the team will test the result.',
  },
  Deploy: {
    label: serviceNames.environment,
    first: 'Check site readiness and access',
    goal: 'Confirm what is ready to install, who needs training and how to hand over the work.',
  },
}

function startProject(s: State, l: Lead, q: Quote, owner: string, projectId: string, stage: EntryStage) {
  const project: Project = {
    id: projectId,
    leadId: l.id,
    name: q.title,
    client: title(l),
    owner: l.owner || owner,
    due: offset(42),
    description: [l.objective, 'Agreed scope', ...q.items.map((i) => i.qty + ' × ' + i.label), q.notes]
      .filter(Boolean)
      .join('\n'),
    stage,
    sprint: 'Sprint 1',
    sprintGoal: entryPlans[stage].goal,
    clientAccess: false,
    versions: [],
  }
  s.projects.unshift(project)
  const starters = [
    [entryPlans[stage].first, l.objective, 2],
    [
      'Document delivery constraints',
      'Review available budget, working environment, accessibility and users with ' + l.name + '.',
      4,
    ],
    ['Agree the delivery plan', q.items.map((i) => i.label).join(' · '), 7],
  ] as const
  starters.forEach(([title, description, days], i) =>
    s.tasks.push({
      id: uid(),
      projectId,
      title,
      description,
      assignee: project.owner,
      due: offset(days),
      sprint: project.sprint,
      status: i === 0 ? 'To do' : 'Backlog',
      points: i === 2 ? 3 : 2,
      priority: i === 0 ? 'High' : 'Medium',
      blocked: '',
    }),
  )
}

function Proposal({ p, l, quote }: { p: PanelProps; l: Lead; quote?: Quote }) {
  const { state, member, update, go } = p
  const [form, setForm] = useState<Quote>(() => quote || proposalSeed(state, l))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [decline, setDecline] = useState(false)
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState(false)
  const [editing, setEditing] = useState(!quote || quote.status === 'Draft')
  const [choice, setChoice] = useState<EntryStage | ''>('')
  const project = state.projects.find((pr) => pr.leadId === l.id)
  const q = editing ? form : quote || form
  const stages: EntryStage[] = projectEntryStages(l, q, state.entries)
  const start = stages.length === 1 ? stages[0] : choice && stages.includes(choice) ? choice : ''
  const expired = !!q.validUntil && q.validUntil < today()
  function line(index: number, values: Partial<Quote['items'][number]>) {
    setForm({
      ...form,
      items: form.items.map((item, i) => (i === index ? { ...item, ...values } : item)),
    })
  }
  async function save(status: Quote['status']) {
    if (busy || !open(l) || project) return
    const deciding = ['Accepted', 'Declined'].includes(status)
    if (
      !deciding &&
      (!q.title.trim() ||
        !q.items.length ||
        q.items.some(
          (i) =>
            !i.label.trim() ||
            !Number.isInteger(i.qty) ||
            i.qty < 1 ||
            i.qty > 1000 ||
            !Number.isInteger(i.price) ||
            i.price < 0 ||
            i.price > 1e11,
        ) ||
        total(q) <= 0 ||
        !q.validUntil)
    )
      return setError(
        'Enter a title, a validity date and at least one priced item. Use whole quantities and FCFA amounts.',
      )
    if (expired && status !== 'Declined')
      return setError('The quote has expired. Update its validity date and share it again.')
    if (deciding && quote?.status !== 'Shared') return
    if (status === 'Accepted' && !start) return
    const projectId = uid()
    const event =
      status === 'Draft'
        ? 'Proposal saved'
        : status === 'Shared'
          ? 'Proposal shared in the demo'
          : status === 'Accepted'
            ? 'Proposal accepted and project created'
            : 'Proposal declined'
    const body =
      event +
      ' · ' +
      refNo(q) +
      ' · ' +
      q.title +
      ' · ' +
      money(total(q)) +
      (status === 'Declined' && reason.trim() ? '\n' + reason.trim() : '')
    setBusy(true)
    const saved = await update((s) => {
      const item = s.leads.find((v) => v.id === l.id)!
      const index = s.quotes.findIndex((a) => a.id === q.id)
      if (
        !open(item) ||
        s.projects.some((pr) => pr.leadId === l.id) ||
        s.quotes.some((a) => a.leadId === l.id && a.status === 'Accepted')
      )
        return
      if (deciding && s.quotes[index]?.status !== 'Shared') return
      const next = { ...q, status }
      if (index === -1) s.quotes.unshift(next)
      else s.quotes[index] = next
      log(item, deciding ? l.name : person(s, member), body)
      if (status !== 'Draft') thread(s, l.id, body, deciding ? 'client' : 'team')
      if (status === 'Accepted' && start) {
        startProject(s, item, q, member, projectId, start)
        Object.assign(item, { stage: 'Won', followUp: '', nextAction: '', owner: item.owner || member })
      } else if (status === 'Declined') {
        Object.assign(item, {
          stage: 'Discovery',
          nextAction: 'Review feedback and adjust the scope',
          followUp: offset(1),
        })
      } else {
        item.stage = 'Proposal'
        if (status === 'Shared') {
          item.nextAction = 'Follow up on proposal ' + refNo(q)
          item.followUp = offset(3)
        }
      }
    }, event)
    setBusy(false)
    if (saved) {
      setEditing(false)
      setPreview(status === 'Shared')
      setDecline(false)
      setError('')
      if (status === 'Accepted') go('projects', projectId)
      else go('proposals', q.id)
    }
  }
  const offers = state.entries.filter((entry) => entry.kind === 'offer' && entry.published)
  const review = preview && q.status === 'Shared' && open(l) && !project
  const readOnly = !editing || !open(l) || !!project
  const paper = (
    <section className="sales-paper">
      <div className="sales-between">
        <img src="/brand/elcomware-dark.svg" alt="Elcomware" />
        <Badge value={q.status} />
      </div>
      <p className="sales-ref">Illustrative proposal · {refNo(q)}</p>
      <h2>{q.title}</h2>
      <div className="sales-between">
        <p>
          <small>Prepared for</small>
          <strong>{title(l)}</strong>
          {l.organisation && <small>{l.name}</small>}
        </p>
        <p>
          <small>Issued {stamp(q.created)}</small>Valid until {stamp(q.validUntil)}
        </p>
      </div>
      {q.items.map((i, index) => (
        <div className="sales-line" key={index}>
          <span>
            <strong>{i.label}</strong>
            <small>
              {i.qty} × {money(i.price)}
            </small>
          </span>
          <b>{money(i.qty * i.price)}</b>
        </div>
      ))}
      <div className="sales-amount">
        Estimated total <strong>{money(total(q))}</strong>
      </div>
      {q.notes && <p className="sales-prose">{q.notes}</p>}
      <DocumentContact state={state} />
      <small>Demo estimate only. This document does not create a commercial commitment.</small>
    </section>
  )
  return (
    <>
      <button className="sales-link" onClick={() => go('proposals')}>
        <ChevronLeft />
        Proposals
      </button>
      <div className="sales-head">
        <div>
          <h2>
            {readOnly
              ? review
                ? 'Client preview'
                : 'Proposal details'
              : quote
                ? 'Edit proposal'
                : 'New proposal'}
          </h2>
          <button className="sales-link" onClick={() => go('crm', l.id)}>
            {title(l)} · View enquiry
          </button>
        </div>
        <div className="sales-actions">
          {readOnly && !review && (
            <button className="sales-btn" onClick={() => draftQuote(p, l, q)}>
              <FileText />
              Create branded copy
            </button>
          )}
          {readOnly && (
            <button className="sales-btn" onClick={() => window.print()}>
              <Printer />
              Print / PDF
            </button>
          )}
          {readOnly && open(l) && !project && !review && q.status !== 'Accepted' && (
            <button
              className="sales-btn"
              onClick={() => {
                setForm(
                  q.status === 'Declined'
                    ? { ...q, id: uid(), created: now(), validUntil: offset(30), status: 'Draft' }
                    : q,
                )
                setEditing(true)
                setError('')
              }}
            >
              <Pencil />
              {q.status === 'Declined' ? 'Revise proposal' : 'Edit proposal'}
            </button>
          )}
          {readOnly && open(l) && !project && q.status === 'Shared' && (
            <button className="sales-btn" onClick={() => setPreview(!review)}>
              {review ? 'Team view' : 'Client preview'}
            </button>
          )}
          {project && (
            <button className="sales-btn sales-primary" onClick={() => go('projects', project.id)}>
              Open project
            </button>
          )}
        </div>
      </div>
      {!readOnly ? (
        <form
          className="sales-panel sales-builder"
          onSubmit={(e) => {
            e.preventDefault()
            void save(e.nativeEvent.submitter?.getAttribute('value') === 'share' ? 'Shared' : 'Draft')
          }}
        >
          <div className="sales-quotehead">
            <label>
              Proposal title
              <input
                required
                maxLength={250}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Valid until
              <input
                required
                type="date"
                value={form.validUntil}
                min={today()}
                onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
              />
            </label>
          </div>
          <div className="sales-between">
            <h3>Scope and pricing</h3>
            {offers.length > 0 && (
              <select
                aria-label="Add a published offer"
                value=""
                onChange={(e) => {
                  const offer = offers.find((entry) => entry.id === e.target.value)?.published
                  if (offer)
                    setForm({
                      ...form,
                      items: [...form.items, { qty: 1, label: offer.en.title, price: offer.price }],
                    })
                }}
              >
                <option value="">Add a published offer</option>
                {offers.map((o) => (
                  <option value={o.id} key={o.id}>
                    {o.published!.en.title}
                  </option>
                ))}
              </select>
            )}
          </div>
          {form.items.map((item, index) => (
            <div className="sales-item" key={index}>
              <label>
                Deliverable
                <input
                  required
                  maxLength={250}
                  value={item.label}
                  onChange={(e) => line(index, { label: e.target.value })}
                />
              </label>
              <label>
                Quantity
                <input
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={item.qty || ''}
                  onChange={(e) => line(index, { qty: Number(e.target.value) })}
                />
              </label>
              <label>
                Unit price (FCFA)
                <input
                  type="number"
                  min={0}
                  max={1e11}
                  required
                  value={item.price}
                  onChange={(e) => line(index, { price: Number(e.target.value) })}
                />
              </label>
              <button
                type="button"
                className="sales-icon"
                disabled={form.items.length === 1}
                aria-label={'Remove item ' + (index + 1)}
                onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="sales-link"
            type="button"
            onClick={() => setForm({ ...form, items: [...form.items, { qty: 1, label: '', price: 0 }] })}
          >
            <Plus />
            Add line item
          </button>
          <div className="sales-amount">
            Estimated total <strong>{money(total(form))}</strong>
          </div>
          <label>
            Delivery notes and terms
            <textarea
              rows={3}
              maxLength={2500}
              placeholder="Include milestones, taxes, payment dates or exclusions."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
          <small>
            Sharing opens a client preview and adds an entry to the demo inbox. No external message is
            sent.
          </small>
          <div className="sales-end">
            <button className="sales-btn" type="submit" value="draft" disabled={busy}>
              Save draft
            </button>
            <button className="sales-btn sales-primary" type="submit" value="share" disabled={busy}>
              <Send />
              Share for review
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="sales-document">{paper}</div>
          {createPortal(<div className="sales-print sales-root">{paper}</div>, document.body)}
          {q.status === 'Draft' && open(l) && !project && (
            <div className="sales-end">
              <button className="sales-btn sales-primary" disabled={busy} onClick={() => save('Shared')}>
                Share for review
              </button>
            </div>
          )}
          {q.status === 'Shared' && open(l) && !project && !review && (
            <p className="sales-notice">
              Shared in the demo inbox. Use Client preview to test the recipient’s decision.
            </p>
          )}
          {review && (
            <section className="sales-panel sales-decision">
              <h3>Review as {l.name}</h3>
              <p className="sales-help">
                {expired
                  ? 'This proposal has expired. Return to the team view to revise it.'
                  : 'Accepting this proposal opens a project for the agreed work and records your decision in the demo inbox.'}
              </p>
              {!decline && !expired && stages.length > 1 && (
                <label>
                  Which work should we start with?
                  <select value={start} onChange={(e) => setChoice(e.target.value as EntryStage | '')}>
                    <option value="">Choose the first priority</option>
                    {stages.map((stage) => (
                      <option key={stage} value={stage}>
                        {entryPlans[stage].label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {decline ? (
                <>
                  <label>
                    Feedback
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="What should change?"
                    />
                  </label>
                  <div className="sales-end">
                    <button className="sales-btn" onClick={() => setDecline(false)}>
                      Cancel
                    </button>
                    <button
                      className="sales-btn sales-primary"
                      disabled={busy}
                      onClick={() => save('Declined')}
                    >
                      Decline proposal
                    </button>
                  </div>
                </>
              ) : (
                <div className="sales-end">
                  <button className="sales-btn" onClick={() => setDecline(true)}>
                    Decline
                  </button>
                  <button
                    className="sales-btn sales-primary"
                    disabled={busy || expired || !start}
                    onClick={() => save('Accepted')}
                  >
                    <Check />
                    Accept and create project
                  </button>
                </div>
              )}
            </section>
          )}
          {l.stage === 'Lost' && (
            <p className="sales-notice">
              This enquiry is closed. Reopen it in the pipeline before resuming the proposal.
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="sales-warn">
          {error}
        </p>
      )}
    </>
  )
}

export function Sales(p: PanelProps) {
  const { state, view, id } = p
  const quote = view === 'proposals' ? state.quotes.find((q) => q.id === id) : undefined
  const lead = state.leads.find((l) => l.id === (quote?.leadId || id))
  const activeQuote =
    lead &&
    byLead(state, lead).find(
      (q) => q.status === 'Draft' || q.status === 'Shared' || q.status === 'Accepted',
    )
  return (
    <div className="sales-root" key={view + '-' + id}>
      {view === 'proposals' ? (
        lead ? (
          <Proposal p={p} l={lead} quote={quote || activeQuote} />
        ) : (
          <Proposals p={p} />
        )
      ) : lead ? (
        <LeadDetail p={p} l={lead} />
      ) : (
        <Directory p={p} />
      )}
    </div>
  )
}
