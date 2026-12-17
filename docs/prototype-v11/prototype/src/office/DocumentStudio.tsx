import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  BriefcaseBusiness,
  Check,
  Copy,
  Download,
  FilePenLine,
  FileText,
  History,
  LibraryBig,
  ContactRound,
  FileCheck2,
  ShieldCheck,
  Mail,
  Palette,
  Plus,
  Printer,
  Save,
  Stamp,
  Undo2,
} from 'lucide-react'
import { EditorTabs } from './EditorTabs'
import { HelpTip } from './HelpTip'
import { PreviewFrame } from './PreviewFrame'
import { RichEditor, RichText } from './RichEditor'
import { plainBody, escaped } from './documentMarkup'
import { DataTable } from './DataTable'
import { money, now, today, uid, type PanelProps, type State } from './model'
import {
  clearIncoming,
  formats,
  markURL,
  readIncoming,
  standardBrands,
  starters,
  type Brand,
  type DocumentRecord,
  type Draft,
  type Incoming,
  type StudioState,
  type Template,
} from './documentBrand'
import { dateLabel, exportDraft, plainText, rasterLogo } from './documentExport'
import './document-studio.css'
export type { StudioState } from './documentBrand'

type MergeSource = { key: string; label: string; fields: Record<string, string>; email?: string }
function mergeOptions(s: State) {
  const contacts = s.leads.map((l) => ({
    key: 'lead:' + l.id,
    label: l.organisation || l.name,
    fields: {
      recipient: l.name,
      organisation: l.organisation || l.name,
      objective: l.objective,
      next: l.nextAction,
      items: l.requestedOffers?.map((o) => '- ' + o.label).join('\n') || '',
    },
    email: l.contact.includes('@') ? l.contact : '',
  }))
  const find = (id: string) => contacts.find((c) => c.key === 'lead:' + id)
  const quotes = s.quotes.map((q) => {
    const client = find(q.leadId)
    return {
      key: 'quote:' + q.id,
      label: q.title + ' · ' + (client?.label ?? q.status),
      email: client?.email,
      fields: {
        ...client?.fields,
        terms: [q.notes, q.validUntil && 'Valid until ' + dateLabel(q.validUntil) + '.']
          .filter(Boolean)
          .join('\n'),
        items: [
          ...q.items.map((i) => '- ' + i.label + ' × ' + i.qty + '  ·  ' + money(i.qty * i.price)),
          'Total  ·  ' + money(q.items.reduce((acc, i) => acc + i.qty * i.price, 0)),
        ].join('\n'),
      },
    }
  })
  const projects = s.projects.map((p) => {
    const client = find(p.leadId)
    const tasks = s.tasks.filter((t) => t.projectId === p.id)
    const complete = tasks.filter((t) => t.status === 'Done')
    const risks = tasks.filter((t) => t.blocked && t.status !== 'Done')
    const due = tasks.filter((t) => t.status !== 'Done').sort((a, b) => a.due.localeCompare(b.due))[0]
    return {
      key: 'project:' + p.id,
      label: p.name,
      email: client?.email,
      fields: {
        ...client?.fields,
        organisation: p.client,
        project: p.name,
        recipient: client?.fields.recipient || p.client,
        progress: [
          p.stage,
          complete.length + ' of ' + tasks.length + ' tasks complete',
          p.due && 'Due ' + dateLabel(p.due),
        ]
          .filter(Boolean)
          .join('  ·  '),
        completed: complete.map((t) => '- ' + t.title).join('\n') || 'No tasks marked complete.',
        risks:
          risks.map((t) => '- ' + t.title + ' · ' + t.blocked).join('\n') || 'No blockers recorded.',
        next: due
          ? [due.title, dateLabel(due.due)].filter(Boolean).join('  ·  ')
          : p.sprintGoal || 'Confirm handover and next steps.',
        objective: p.description || client?.fields.objective || '',
      },
    }
  })
  return [
    { name: 'Client records', rows: contacts },
    { name: 'Proposals', rows: quotes },
    { name: 'Projects', rows: projects },
  ] as { name: string; rows: MergeSource[] }[]
}

const latest = (r: DocumentRecord) => r.revisions[0]
const short = (s: string) => s.slice(0, 255)
const tabs = ['Compose', 'Library', 'Letterheads', 'Templates'] as const
const icons = [FilePenLine, LibraryBig, Palette, Stamp]
const hasGap = (s: string) => /\{\{\w+\}\}|\[[^\]]{1,110}\]/.test(s)
const stamp = () => 'EW-' + today().replaceAll('-', '') + '-' + uid().slice(0, 4).toUpperCase()
function StudioPaper({ d }: { d: Draft }) {
  const b = d.brand
  // Keep explicit page breaks in the proof and the print view. Long sections
  // can flow beyond a single sheet and paginate at the printer’s font metrics.
  const sheets = d.body
    .split(/(?:^|\r?\n)(?::(?:left|center|right|justify): )?[^\S\r\n]*---[^\S\r\n]*(?=\r?\n|$)/)
    .filter((section) => section.trim())
  if (!sheets.length) sheets.push('')
  return (
    <div className="ds-sheets">
      {sheets.map((body, index) => (
        <article
          className={'ds-paper ds-' + b.layout}
          style={{ '--d-ink': b.ink, '--d-accent': b.accent, '--d-type': b.typeface } as CSSProperties}
          aria-label="Document sheet"
          key={index}
        >
          <header>
            <div>
              {b.logo && <img alt="" src={markURL(b)} />}
              <strong>{b.organisation}</strong>
            </div>
            <small>{b.address}</small>
          </header>
          <div className="ds-code">
            <span>
              {d.kind}
              {d.reference && '  /  ' + d.reference}
            </span>
            <span>{dateLabel(d.date)}</span>
          </div>
          {index === 0 && (
            <>
              {d.recipient && <div className="ds-recipient">{d.recipient}</div>}
              {d.title && <h2 dir="auto">{d.title}</h2>}
            </>
          )}
          <RichText value={index === 0 ? body : body.replace(/^\r?\n/, '')} className="ds-copy" />
          {index === sheets.length - 1 && (
            <div className="ds-signature">
              {d.closing}
              <strong>{d.signer}</strong>
              <span>{d.role}</span>
            </div>
          )}
          <footer>
            <b>{b.footer}</b>
            <span>{b.contact}</span>
          </footer>
        </article>
      ))}
    </div>
  )
}

function Paper({ d, tools, active = true }: { d: Draft; tools?: ReactNode; active?: boolean }) {
  const words = active ? plainBody(d.body).trim().split(/\s+/).filter(Boolean).length : 0
  return (
    <div className="ds-proof">
      {active && (
        <PreviewFrame
          label="Document preview"
          storageKey="studio"
          pageWidth={794}
          toolbar={
            <div className="ds-output">
              <div className="ds-label">
                {templateIcons(d.kind)}
                <span>
                  {d.kind} · A4 · {words.toLocaleString()} {words === 1 ? 'word' : 'words'}
                </span>
                <HelpTip label="About the document proof">
                  The preview uses your letterhead and shows manual page breaks. Long text flows onto
                  additional sheets when printed. Check the final page breaks in Print / PDF.
                </HelpTip>
              </div>
              {tools}
            </div>
          }
        >
          <StudioPaper d={d} />
        </PreviewFrame>
      )}
      {createPortal(
        <div className="ds-print">
          <StudioPaper d={d} />
        </div>,
        document.body,
      )}
    </div>
  )
}
function BrandChooser({
  rows,
  brand,
  change,
}: {
  rows: Brand[]
  brand: Brand
  change: (b: Brand) => void
}) {
  const old = !rows.some((b) => JSON.stringify(b) === JSON.stringify(brand))
  return (
    <label>
      Letterhead
      <select
        value={old ? 'saved' : brand.id}
        onChange={(e) => {
          const b = rows.find((x) => x.id === e.target.value)
          if (b) change(b)
        }}
      >
        {old && <option value="saved">Saved version · {brand.name}</option>}
        {rows.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  )
}
function defaultRecord(): StudioState {
  return { brands: [], templates: [], records: [] }
}
function templateIcons(kind: string) {
  const Icon =
    kind === 'Email'
      ? Mail
      : kind === 'Publication'
        ? BookOpen
        : kind === 'Contract' || kind === 'Proposal'
          ? BriefcaseBusiness
          : FileText
  return <Icon size={19} aria-hidden="true" />
}
function brandingReady(brand: Brand) {
  return !!brand.organisation.trim() && !!brand.name.trim()
}

export function DocumentStudio(props: PanelProps) {
  return <StudioSession key={props.id + '-' + props.member} {...props} />
}
function StudioSession({ state, update, member, id }: PanelProps) {
  const me = state.members.find((m) => m.id === member)!
  const publisher = ['Executive Director', 'Communications Officer'].includes(me.role)
  const storage = state.studio ?? defaultRecord()
  const defaults = standardBrands(state)
  const brands = [...storage.brands, ...defaults]
  const templates = [...storage.templates, ...starters]
  const defaultBrand = (key: string) => brands.find((b) => b.id === key) ?? brands[0]
  const forTemplate = (t: Template) => {
    const b = starters.some((s) => s.id === t.id)
      ? storage.brands.find((b) => b.uses?.includes(t.kind))
      : undefined
    return b ?? defaultBrand(t.brandId)
  }
  const [incoming] = useState(() => readIncoming(id))
  useEffect(() => clearIncoming(id), [id])
  function create(t: Template, input?: Incoming): Draft {
    const kind = input?.kind || t.kind
    const base = starters.find((s) => s.kind === kind)!
    return {
      kind,
      imported: !!input,
      title: input?.title ?? t.title,
      body: input ? escaped(input.body) : t.body,
      closing: input ? base.closing : t.closing,
      recipient: (input?.recipient ?? '').slice(0, 500),
      email: short(input?.email ?? '').replace(/[\r\n]/g, ''),
      date: today(),
      signer: short(me.name),
      role: short(me.role),
      reference: short(input?.reference ?? stamp()),
      brand: forTemplate(input ? base : t),
    }
  }
  const [draft, setDraft] = useState(() => create(starters[0], incoming))
  const [tab, setTab] = useState<(typeof tabs)[number]>('Compose')
  const [section, setSection] = useState(incoming ? 1 : 0)
  const [history, toggleHistory] = useState(false)
  const [recordId, selectRecord] = useState('')
  const [source, setSource] = useState('')
  const [template, setTemplate] = useState<Template>({ ...starters[0], id: '', name: '' })
  const [brand, setBrand] = useState<Brand>(brands[0])
  const [note, notify] = useState(() =>
    incoming
      ? 'Transferred for your review. No message has been sent.'
      : id.startsWith('handoff-')
        ? 'The temporary handoff has expired. Open the original record to start again.'
        : '',
  )
  const [revision, setRevision] = useState(0)
  const [dirty, mark] = useState(!!incoming)
  const [replacement, setReplacement] = useState<null | { draft: Draft; id: string; revision: number }>(
    null,
  )
  const [busy, lock] = useState(false)
  const [templating, editTemplate] = useState(false)
  const record = storage.records.find((r) => r.id === recordId)
  const groups = mergeOptions(state)
  const options = groups.flatMap((g) => g.rows)
  const linked = options.find((c) => c.key === source)
  const pick = (changes: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...changes }))
    mark(true)
    notify('')
  }
  const newBrand = (changes: Partial<Brand>) => setBrand((b) => ({ ...b, ...changes }))
  const edit = (changes: Partial<Template>) => setTemplate((t) => ({ ...t, ...changes }))
  const resolved = (s: string, body = false) =>
    draft.recipient.trim()
      ? s.replaceAll('{{recipient}}', () =>
          body ? escaped(draft.recipient.trim()) : draft.recipient.trim(),
        )
      : s
  const readyDraft = { ...draft, title: resolved(draft.title), body: resolved(draft.body, true) }
  const validation =
    !draft.title.trim() || !plainBody(draft.body).trim() || !draft.date || !brandingReady(draft.brand)
      ? 'Enter a subject, body, date and organisation.'
      : readyDraft.title.length > 255 || readyDraft.body.length > 24000
        ? 'Limit the title to 255 characters and the text to 24,000 characters.'
        : draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)
          ? 'Enter a valid recipient email address.'
          : ''
  const incomplete = hasGap(
    [
      readyDraft.title,
      readyDraft.body,
      draft.recipient,
      draft.closing,
      draft.brand.contact,
      draft.brand.address,
      draft.brand.footer,
    ].join(' '),
  )
  function replace(draft: Draft, recordId = '', rev = 0, force = false) {
    if (dirty && !force) {
      setReplacement({ draft, id: recordId, revision: rev })
      return
    }
    setReplacement(null)
    selectRecord(recordId)
    setSource('')
    setDraft(draft)
    setRevision(rev)
    setTab('Compose')
    setSection(recordId ? 1 : 0)
    toggleHistory(false)
    notify('')
    mark(false)
  }
  function applySource() {
    if (!linked || draft.imported) return
    const fill = (s: string, body = false) =>
      s.replace(/\{\{(\w+)\}\}/g, (tag, k) =>
        Object.hasOwn(linked.fields, k) && linked.fields[k]
          ? body
            ? escaped(linked.fields[k])
            : linked.fields[k]
          : tag,
      )
    const title = fill(draft.title),
      body = fill(draft.body, true)
    if (title.length > 255 || body.length > 24000)
      return notify('This record is too long. Shorten the document before inserting it.')
    pick({
      imported: true,
      recipient: linked.fields.recipient ?? '',
      email: linked.email ?? '',
      title,
      body,
    })
    notify('Recipient and available fields inserted. Review the result before saving.')
    setSource('')
  }
  async function save(ready: boolean) {
    if (validation) {
      setSection(!plainBody(draft.body).trim() && draft.title.trim() ? 1 : 0)
      return notify(validation)
    }
    if (ready && incomplete)
      return notify('Replace all bracketed placeholders before marking this document ready.')
    if (record && latest(record).number !== revision)
      return notify('A newer version exists. Reopen it from the library or save a copy.')
    const savedId = recordId || uid(),
      number = revision + 1
    lock(true)
    const saved = await update(
      (s) => {
        const ds = (s.studio ??= defaultRecord())
        const previous = ds.records.find((row) => row.id === savedId)
        const rev = { number, at: now(), by: me.name, draft: readyDraft }
        if (previous) {
          previous.revisions = [rev, ...previous.revisions].slice(0, 6)
          previous.status = ready ? 'Ready' : 'Draft'
        } else
          ds.records.unshift({
            id: savedId,
            owner: member,
            status: ready ? 'Ready' : 'Draft',
            revisions: [rev],
          })
      },
      ready ? 'Document marked ready' : 'Document version saved',
    )
    lock(false)
    if (saved) {
      selectRecord(savedId)
      setDraft(readyDraft)
      mark(false)
      setRevision(number)
      notify('Version ' + number + ' saved. No document has been sent.')
    }
  }
  async function archive(records: DocumentRecord[], archive = true) {
    await update(
      (s) => {
        for (const row of s.studio!.records)
          if (records.some((r) => r.id === row.id)) row.status = archive ? 'Archived' : 'Draft'
      },
      archive ? 'Documents archived' : 'Documents reopened',
    )
  }
  async function saveTemplate() {
    if (
      !publisher ||
      !template.name.trim() ||
      !template.title.trim() ||
      !plainBody(template.body).trim()
    )
      return notify('Complete the template name, subject and content first.')
    const row = { ...template, id: template.id || uid() }
    lock(true)
    const ok = await update((s) => {
      const ds = (s.studio ??= defaultRecord())
      ds.templates = [row, ...ds.templates.filter((r) => r.id !== row.id)]
    }, 'Team template saved')
    lock(false)
    if (ok) {
      setTemplate(row)
      editTemplate(false)
      notify('This template is now available to all staff.')
    }
  }
  async function saveBrand(copy: boolean) {
    if (!publisher || !brandingReady(brand)) return notify('Add a letterhead name and organisation.')
    const original = storage.brands.some((b) => b.id === brand.id)
    const saved = { ...brand, id: copy || !original ? uid() : brand.id }
    lock(true)
    const ok = await update((s) => {
      const ds = (s.studio ??= defaultRecord())
      ds.brands = [
        saved,
        ...ds.brands
          .filter((r) => r.id !== saved.id)
          .map((b) => (b.uses ? { ...b, uses: b.uses.filter((k) => !saved.uses?.includes(k)) } : b)),
      ]
    }, 'Team letterhead saved')
    lock(false)
    if (ok) {
      setBrand(saved)
      notify('Saved for the team. Existing document versions retain their original letterheads.')
    }
  }
  async function logo(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024)
      return notify('Choose a PNG, JPEG or WebP file up to 3 MB.')
    const src = URL.createObjectURL(file)
    lock(true)
    try {
      const logo = await rasterLogo(src)
      newBrand({ logo })
      notify('Logo preview updated. Save the letterhead to keep it.')
    } catch {
      notify('This logo could not be read. Try a smaller image.')
    } finally {
      URL.revokeObjectURL(src)
      lock(false)
    }
  }
  async function output(action: 'print' | 'copy' | 'docx' | 'eml') {
    if (validation) return notify(validation)
    try {
      if (action === 'copy') {
        await navigator.clipboard.writeText(plainText(readyDraft))
        notify('Text copied.')
      } else if (action === 'print') window.print()
      else {
        await exportDraft(readyDraft, action)
        notify(
          action === 'eml'
            ? 'Email draft downloaded. Nothing was sent.'
            : 'Editable Word file downloaded.',
        )
      }
    } catch {
      notify('The export could not finish. Check the logo or your browser permissions and try again.')
    }
  }
  const goToWriting = () => {
    setSection(1)
    requestAnimationFrame(() => {
      const panel = document.getElementById('studio-panel-1')
      panel?.scrollIntoView({ block: 'nearest' })
      panel
        ?.querySelector<HTMLElement>('[contenteditable=true],textarea')
        ?.focus({ preventScroll: true })
    })
  }
  const bodyEditor = (isTemplate = false) => (
    <div className="wide">
      <RichEditor
        heading={
          isTemplate ? undefined : (
            <div className="ds-writing-title">
              {templateIcons(draft.kind)}
              <strong dir="auto">{readyDraft.title || 'Untitled ' + draft.kind.toLowerCase()}</strong>
              <span>{draft.brand.name}</span>
              <HelpTip label="Writing with merge fields">
                Choose Insert field in the toolbar to add a placeholder. In Details, insert a contact,
                project or proposal to complete matching fields. You can also replace fields by hand.
              </HelpTip>
            </div>
          )
        }
        value={isTemplate ? template.body : draft.body}
        onChange={(body) => (isTemplate ? edit({ body }) : pick({ body }))}
        typeface={(isTemplate ? defaultBrand(template.brandId) : draft.brand).typeface}
        pageBreaks
        mergeFields={[
          'recipient',
          'organisation',
          'objective',
          'items',
          'terms',
          'project',
          'progress',
          'completed',
          'risks',
          'next',
        ]}
      />
    </div>
  )
  const exports = (
    <div className="ds-actions">
      <button aria-label="Print / PDF" className="suite-btn" onClick={() => output('print')}>
        <Printer size={15} />
        <span>Print / PDF</span>
      </button>
      <button aria-label="Word" className="suite-btn" onClick={() => output('docx')}>
        <Download size={15} />
        <span>Word</span>
      </button>
      <button aria-label="Email draft" className="suite-btn" onClick={() => output('eml')}>
        <Mail size={15} />
        <span>Email draft</span>
      </button>
      <button aria-label="Copy" className="suite-btn" onClick={() => output('copy')}>
        <Copy size={15} />
        <span>Copy</span>
      </button>
    </div>
  )
  const custom = storage.brands.some((x) => x.id === brand.id)
  const currentBrand =
    tab === 'Templates' ? defaultBrand(template.brandId) : tab === 'Letterheads' ? brand : draft.brand
  return (
    <div className="suite ds-studio">
      <div className="ds-studio-head">
        <div className="ds-nav">
          <nav className="suite-tabs" aria-label="Document studio">
            {tabs.map((t, i) => {
              const Icon = icons[i]
              return (
                <button
                  key={t}
                  aria-label={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    setTab(t)
                    notify('')
                    setReplacement(null)
                  }}
                >
                  <Icon size={16} />
                  <span>{t}</span>
                </button>
              )
            })}
          </nav>
          <button
            className="suite-btn ds-blank"
            aria-label="Blank document"
            onClick={() => replace({ ...create(starters[0]), title: '', body: '', brand: draft.brand })}
          >
            <Plus size={16} />
            <span>Blank document</span>
          </button>
        </div>
        {tab === 'Compose' && (
          <>
            <div className="ds-draft-status">
              <span className="ds-state">
                {record ? 'Version ' + revision + ' · ' + record.status : 'New document'}
              </span>
              {dirty && <span className="ds-unsaved">Unsaved</span>}
              <HelpTip label="Saving and sharing documents">
                Only the author and the executive director can read saved correspondence. Save draft
                keeps a version in the library. Mark ready records your review. Email export creates a
                draft for you to send.
              </HelpTip>
            </div>
            <div className="ds-compose-tools">
              <EditorTabs
                id="studio"
                tabs={['Details', 'Write', 'Preview']}
                active={section}
                onChange={setSection}
              />
              <div className="ds-save-actions">
                {record && (
                  <button
                    aria-label="Versions"
                    className="suite-btn"
                    aria-expanded={history}
                    onClick={() => toggleHistory(!history)}
                  >
                    <History size={15} />
                    <span>Versions</span>
                  </button>
                )}
                {record && (
                  <button
                    aria-label="Make a copy"
                    className="suite-btn"
                    onClick={() => {
                      selectRecord('')
                      setRevision(0)
                      pick({ reference: stamp() })
                    }}
                  >
                    <Copy size={15} />
                    <span>Make a copy</span>
                  </button>
                )}
                <button
                  aria-label="Save draft"
                  className="suite-btn"
                  disabled={busy}
                  onClick={() => save(false)}
                >
                  <Save size={15} />
                  <span>Save draft</span>
                </button>
                <button
                  aria-label="Mark ready"
                  className="suite-btn primary"
                  disabled={busy}
                  onClick={() => save(true)}
                >
                  <Check size={15} />
                  <span>Mark ready</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      {note && (
        <div role="status" className="ds-note">
          {note}
        </div>
      )}
      {replacement && (
        <div className="ds-note suite-head" role="alert">
          <strong>Replace unsaved changes?</strong>
          <div className="suite-row">
            <button
              className="suite-btn"
              onClick={() => {
                setReplacement(null)
                setTab('Compose')
              }}
            >
              Keep editing
            </button>
            <button
              className="suite-btn danger"
              onClick={() => replace(replacement.draft, replacement.id, replacement.revision, true)}
            >
              Replace draft
            </button>
          </div>
        </div>
      )}
      {tab === 'Compose' && (
        <>
          {record && history && (
            <div className="suite-card ds-history">
              <h3>Six most recent versions</h3>
              {record.revisions.map((v) => (
                <div key={v.number} className="suite-head">
                  <span>
                    Version {v.number} · {v.by} · {new Date(v.at).toLocaleString('en-GB')}
                  </span>
                  <button
                    className="suite-btn"
                    onClick={() => {
                      pick(v.draft)
                      toggleHistory(false)
                      notify('Version ' + v.number + ' loaded. Save to create a new version.')
                    }}
                  >
                    <Undo2 size={14} />
                    Load version {v.number}
                  </button>
                </div>
              ))}
            </div>
          )}
          <div
            id="studio-panel-0"
            role="tabpanel"
            aria-labelledby="studio-tab-0"
            hidden={section !== 0}
            className="ds-details"
          >
            <section className="suite-card ds-controls">
              <h3 className="ds-label">
                <FileText size={18} />
                Document details
              </h3>
              <div className="suite-form">
                <label>
                  Starting template
                  <select
                    value=""
                    onChange={(e) => {
                      const t = templates.find((t) => t.id === e.target.value)
                      if (t) replace(create(t))
                    }}
                  >
                    <option value="">Choose a template</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <BrandChooser rows={brands} brand={draft.brand} change={(brand) => pick({ brand })} />
                <label>
                  Document type
                  <select
                    value={draft.kind}
                    onChange={(e) => {
                      const kind = e.target.value as Draft['kind']
                      const prior = forTemplate(starters.find((s) => s.kind === draft.kind)!)
                      const brand =
                        draft.brand.id === prior.id
                          ? forTemplate(starters.find((s) => s.kind === kind)!)
                          : draft.brand
                      pick({ kind, brand })
                    }}
                  >
                    {formats.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Issue date
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => pick({ date: e.target.value })}
                  />
                </label>
                <label className="wide">
                  Subject or title
                  <input
                    value={draft.title}
                    maxLength={255}
                    onChange={(e) => pick({ title: e.target.value })}
                  />
                </label>
                <label className="wide">
                  Reference
                  <input
                    maxLength={255}
                    value={draft.reference}
                    onChange={(e) => pick({ reference: e.target.value })}
                  />
                </label>
              </div>
            </section>
            <section className="suite-card ds-controls">
              <h3 className="ds-label">
                <ContactRound size={18} />
                Recipient and signature
                <HelpTip label="Inserting details">
                  Choose a contact, proposal or project and select Insert details. The editor fills in
                  matching fields. You can edit the result before saving.
                </HelpTip>
              </h3>
              <div className="suite-form">
                {draft.imported && (
                  <div className="wide ds-label">
                    <Check size={15} /> Record inserted
                    <HelpTip label="Changing records">
                      Start from a fresh template to insert details for a different recipient.
                    </HelpTip>
                  </div>
                )}
                {options.length > 0 && !draft.imported && (
                  <div className="wide ds-link">
                    <label>
                      Insert details from
                      <select value={source} onChange={(e) => setSource(e.target.value)}>
                        <option value="">Choose a record</option>
                        {groups
                          .filter((g) => g.rows.length)
                          .map((g) => (
                            <optgroup key={g.name} label={g.name}>
                              {g.rows.map((r) => (
                                <option key={r.key} value={r.key}>
                                  {r.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                      </select>
                    </label>
                    <button className="suite-btn" disabled={!linked} onClick={applySource}>
                      Insert details
                    </button>
                  </div>
                )}
                <label>
                  Recipient
                  <input
                    maxLength={500}
                    value={draft.recipient}
                    onChange={(e) => pick({ recipient: e.target.value })}
                  />
                </label>
                <label>
                  Recipient email
                  <input
                    type="email"
                    maxLength={255}
                    value={draft.email}
                    onChange={(e) => pick({ email: e.target.value })}
                  />
                </label>
                <label className="wide">
                  Sign-off
                  <input
                    maxLength={255}
                    value={draft.closing}
                    onChange={(e) => pick({ closing: e.target.value })}
                  />
                </label>
                <label>
                  Signed by
                  <input
                    maxLength={255}
                    value={draft.signer}
                    onChange={(e) => pick({ signer: e.target.value })}
                  />
                </label>
                <label>
                  Position
                  <input
                    maxLength={255}
                    value={draft.role}
                    onChange={(e) => pick({ role: e.target.value })}
                  />
                </label>
              </div>
            </section>
            <div className="ds-continue">
              <button type="button" className="suite-btn primary" onClick={goToWriting}>
                <FilePenLine size={16} /> Write document
              </button>
            </div>
          </div>
          <div
            id="studio-panel-1"
            role="tabpanel"
            aria-labelledby="studio-tab-1"
            hidden={section !== 1}
            className="ds-writing"
          >
            {bodyEditor()}
          </div>
          <div id="studio-panel-2" role="tabpanel" aria-labelledby="studio-tab-2" hidden={section !== 2}>
            <Paper
              d={readyDraft}
              active={section === 2}
              tools={
                <>
                  {incomplete && (
                    <div className="ds-label ds-review" role="group" aria-label="Fields to review">
                      <FileCheck2 size={16} />
                      <span>Fields to review</span>
                      <HelpTip label="Review unfinished fields">
                        Replace the bracketed text in the document or letterhead before you mark it
                        ready.
                      </HelpTip>
                    </div>
                  )}
                  {exports}
                </>
              }
            />
          </div>
        </>
      )}
      {tab === 'Library' && (
        <div className="suite-card">
          <DataTable<DocumentRecord>
            rows={storage.records}
            title="Saved correspondence"
            empty="Save your first draft to keep a version here."
            columns={[
              {
                key: 'title',
                label: 'Subject',
                value: (r) => latest(r).draft.title,
                render: (r) => (
                  <button
                    className="ds-link-title"
                    onClick={() => replace(latest(r).draft, r.id, latest(r).number)}
                  >
                    {latest(r).draft.title}
                  </button>
                ),
              },
              { key: 'type', label: 'Type', value: (r) => latest(r).draft.kind, filter: true },
              { key: 'recipient', label: 'Recipient', value: (r) => latest(r).draft.recipient },
              {
                key: 'owner',
                label: 'Author',
                value: (r) => state.members.find((m) => m.id === r.owner)?.name ?? r.owner,
                filter: true,
              },
              { key: 'version', label: 'Version', value: (r) => latest(r).number },
              {
                key: 'status',
                label: 'Status',
                value: (r) => r.status,
                filter: true,
                render: (r) => <span className="suite-pill">{r.status}</span>,
              },
              {
                key: 'updated',
                label: 'Saved',
                value: (r) => latest(r).at,
                render: (r) => dateLabel(latest(r).at.slice(0, 10)),
              },
            ]}
            actions={(r) => [
              { label: 'Open document', run: () => replace(latest(r).draft, r.id, latest(r).number) },
              {
                label: 'Duplicate',
                run: () => replace({ ...latest(r).draft, reference: stamp(), date: today() }),
              },
              {
                label: r.status === 'Archived' ? 'Reopen draft' : 'Archive',
                run: () => archive([r], r.status !== 'Archived'),
              },
            ]}
            bulk={[
              { label: 'Archive', run: (rows) => archive(rows) },
              { label: 'Return to drafts', run: (rows) => archive(rows, false) },
            ]}
          />
        </div>
      )}
      {tab === 'Letterheads' && (
        <div className="ds-split">
          <div className="suite-card ds-controls">
            <div className="suite-head">
              <h3>Team stationery</h3>
              <button
                className="suite-btn"
                disabled={!brandingReady(brand)}
                onClick={() => {
                  pick({ brand })
                  setTab('Compose')
                  setSection(0)
                }}
              >
                Apply to draft
              </button>
            </div>
            <div className="ds-brand-list">
              {brands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setBrand(b)
                    notify('')
                  }}
                  aria-pressed={b.id === brand.id}
                >
                  <span
                    style={{
                      background: 'linear-gradient(112deg, ' + b.ink + ' 64%, ' + b.accent + ' 65%)',
                    }}
                  ></span>
                  <b>{b.name}</b>
                  <small>{b.layout}</small>
                </button>
              ))}
            </div>
            {!publisher ? (
              <div className="ds-label">
                <ShieldCheck size={16} />
                View only
                <HelpTip label="Letterhead permissions">
                  Communications and the executive director manage the team’s stationery. You can apply
                  any saved design to your document.
                </HelpTip>
              </div>
            ) : (
              <>
                <div className="suite-form">
                  <label>
                    Letterhead name
                    <input
                      maxLength={120}
                      value={brand.name}
                      onChange={(e) => newBrand({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    Organisation
                    <input
                      maxLength={180}
                      value={brand.organisation}
                      onChange={(e) => newBrand({ organisation: e.target.value })}
                    />
                  </label>
                  <label className="wide">
                    Postal address
                    <textarea
                      maxLength={500}
                      rows={2}
                      value={brand.address}
                      onChange={(e) => newBrand({ address: e.target.value })}
                    />
                  </label>
                  <label className="wide">
                    Contact line
                    <input
                      maxLength={500}
                      value={brand.contact}
                      onChange={(e) => newBrand({ contact: e.target.value })}
                    />
                  </label>
                  <label className="wide">
                    Footer
                    <input
                      maxLength={500}
                      value={brand.footer}
                      onChange={(e) => newBrand({ footer: e.target.value })}
                    />
                  </label>
                  <label>
                    Layout
                    <select
                      value={brand.layout}
                      onChange={(e) => newBrand({ layout: e.target.value as Brand['layout'] })}
                    >
                      {['Classic', 'Band', 'Editorial'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Typeface
                    <select
                      value={brand.typeface}
                      onChange={(e) => newBrand({ typeface: e.target.value as Brand['typeface'] })}
                    >
                      {['Georgia', 'Arial', 'Cambria'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Ink colour
                    <input
                      type="color"
                      value={brand.ink}
                      onChange={(e) => newBrand({ ink: e.target.value })}
                    />
                  </label>
                  <label>
                    Accent colour
                    <input
                      type="color"
                      value={brand.accent}
                      onChange={(e) => newBrand({ accent: e.target.value })}
                    />
                  </label>
                  <label className="wide">
                    Logo image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={busy}
                      onChange={(e) => {
                        logo(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>
                <div className="suite-row">
                  <button className="suite-btn" onClick={() => newBrand({ logo: 'mark' })}>
                    Original logo
                  </button>
                  <button className="suite-btn" onClick={() => newBrand({ logo: '' })}>
                    Text only
                  </button>
                </div>
                <fieldset className="ds-defaults">
                  <legend>
                    <span className="ds-label">
                      Default letterhead for
                      <HelpTip label="Letterhead defaults">
                        Defaults apply to new drafts and imported records. Saved versions and custom
                        templates keep their own stationery.
                      </HelpTip>
                    </span>
                  </legend>
                  <div>
                    {formats.map((kind) => (
                      <label key={kind}>
                        <input
                          type="checkbox"
                          checked={!!brand.uses?.includes(kind)}
                          onChange={(e) =>
                            newBrand({
                              uses: e.target.checked
                                ? [...(brand.uses ?? []), kind]
                                : (brand.uses ?? []).filter((k) => k !== kind),
                            })
                          }
                        />
                        {kind}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="suite-row">
                  {custom && (
                    <button className="suite-btn" disabled={busy} onClick={() => saveBrand(true)}>
                      Save a copy
                    </button>
                  )}
                  <button className="suite-btn primary" disabled={busy} onClick={() => saveBrand(false)}>
                    <Save size={15} />
                    {custom ? 'Update letterhead' : 'Save team letterhead'}
                  </button>
                </div>
              </>
            )}
          </div>
          <Paper d={{ ...readyDraft, brand: currentBrand }} />
        </div>
      )}
      {tab === 'Templates' &&
        (!templating ? (
          <>
            <div className="suite-head">
              <div>
                <h3 className="ds-label">
                  Start with a template
                  <HelpTip label="Using a template">
                    Choose a layout and insert a client, proposal or project from your workspace in
                    Details.
                  </HelpTip>
                </h3>
              </div>
              {publisher && (
                <button
                  className="suite-btn"
                  onClick={() => {
                    editTemplate(true)
                    setTemplate({ ...starters[0], id: '', name: '', title: '', body: '' })
                  }}
                >
                  <Plus size={15} />
                  New template
                </button>
              )}
            </div>
            <div className="ds-templates">
              {templates.map((t) => {
                const shared = storage.templates.some((row) => row.id === t.id)
                return (
                  <div className="suite-card" key={t.id}>
                    <div className="suite-head">
                      {templateIcons(t.kind)}
                      <small className="suite-muted">{shared ? 'Team' : 'Built-in'}</small>
                    </div>
                    <div>
                      <h3>{t.name}</h3>
                      <small className="suite-muted">
                        {t.kind} · {forTemplate(t).name}
                      </small>
                    </div>
                    <div className="suite-row">
                      <button className="suite-btn" onClick={() => replace(create(t))}>
                        Use template
                      </button>
                      {publisher && (
                        <button
                          className="suite-btn"
                          onClick={() => {
                            setTemplate(shared ? t : { ...t, id: '', name: t.name + ' copy' })
                            editTemplate(true)
                          }}
                        >
                          {shared ? 'Edit' : 'Customise'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="ds-split">
            <div className="suite-card ds-controls">
              <div className="suite-head">
                <h3 className="ds-label">
                  Shared template
                  <HelpTip label="Template privacy">
                    All staff can see saved templates. Use merge fields for names, fees and other private
                    details.
                  </HelpTip>
                </h3>
                <button className="suite-btn" onClick={() => editTemplate(false)}>
                  Back to templates
                </button>
              </div>
              <div className="suite-form">
                <label className="wide">
                  Template name
                  <input
                    maxLength={140}
                    value={template.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  Document type
                  <select
                    value={template.kind}
                    onChange={(e) => edit({ kind: e.target.value as Draft['kind'] })}
                  >
                    {formats.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <BrandChooser
                  rows={brands}
                  brand={currentBrand}
                  change={(b) => edit({ brandId: b.id })}
                />
                <label className="wide">
                  Default subject
                  <input
                    maxLength={255}
                    value={template.title}
                    onChange={(e) => edit({ title: e.target.value })}
                  />
                </label>
                {bodyEditor(true)}
                <label className="wide">
                  Sign-off
                  <input
                    maxLength={255}
                    value={template.closing}
                    onChange={(e) => edit({ closing: e.target.value })}
                  />
                </label>
              </div>
              <button className="suite-btn primary" disabled={busy} onClick={saveTemplate}>
                Save team template
              </button>
            </div>
            <Paper d={{ ...create(template), reference: draft.reference }} />
          </div>
        ))}
    </div>
  )
}
