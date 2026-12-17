import { HelpTip } from './HelpTip'
import { useState, useRef, useEffect, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FilePenLine,
  FilePlus2,
  FileDown,
  Globe2,
  Image,
  LayoutPanelTop,
  Monitor,
  PanelTop,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Type,
  X,
  Link2,
  Layers3,
  PanelBottom,
} from 'lucide-react'
import { uid, type Lang, type PanelProps } from './model'
import { icons } from '../site/icons'
import { downloads, downloadPath } from '../site/resources'
import { allowed } from '../../scripts/roles.mjs'
import { Glyph } from '../site/Glyph'
import {
  block,
  imageURL,
  images,
  layouts,
  pageHref,
  pageLinks,
  pageURL,
  templates,
  type Layout,
  type PageBlock,
  type PageCopy,
  type PageConfig,
} from '../site/pages'
import './pages.css'

const tools = {
  text: { name: 'Text', icon: Type },
  feature: { name: 'Image and text', icon: Image },
  callout: { name: 'Call to action', icon: PanelBottom },
  download: { name: 'Publication or template', icon: FileDown },
}
const actionTypes = ['text', 'feature', 'callout', 'download'] as const
const downloadFields = (item?: (typeof downloads)[number]): Partial<PageBlock> => ({
  icon: item?.icon ?? 'booklet',
  href: item ? downloadPath(item, 'en') : '',
  en: { marker: 'Publication', title: '', text: '', action: 'Download', alt: '', ...item?.en },
  fr: { marker: 'Publication', title: '', text: '', action: 'Télécharger', alt: '', ...item?.fr },
})
const serial = (item: Layout) => JSON.stringify(item)
const fieldNames = {
  title: 'Heading',
  marker: 'Section label',
  text: 'Body text',
  action: 'Button label',
  alt: 'Image description',
}
const cleanSlug = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 70)
    .replace(/^-|-$/g, '')
function withLayout(current: PageConfig | undefined, page: Layout, remove = false) {
  const items = (current?.items ?? []).filter((item) => item.id !== page.id)
  if (!remove) items.push(page)
  return { items }
}
function readLocal(key: string): { base: string; page: Layout } | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
function remember(key: string, item: { base: string; page: Layout } | null) {
  try {
    if (item) sessionStorage.setItem(key, JSON.stringify(item))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
function Modal({
  name,
  close,
  children,
  toolbar,
}: {
  name: string
  close: () => void
  children: ReactNode
  toolbar?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'pg-modal' + (toolbar ? ' pg-full' : '')}
      aria-label={name}
      onCancel={close}
    >
      <div className="pg-modal-title">
        <h2>{name}</h2>
        {toolbar}
        <button aria-label="Close dialog" type="button" className="pg-tool" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

function Preview({ page, lang, close }: { page: Layout; lang: Lang; close: () => void }) {
  const [small, setSmall] = useState(false)
  const [token] = useState(uid)
  const url = new URL(pageURL(page, lang), location.origin)
  url.searchParams.set('layout-preview', token)
  return (
    <Modal
      close={close}
      name="Draft preview"
      toolbar={
        <div className="pg-framebar">
          <span>
            {lang.toUpperCase()} · {page.title[lang] || page.title.en}
          </span>
          <div className="pg-tabs" role="group" aria-label="Preview device">
            <button aria-pressed={!small} onClick={() => setSmall(false)}>
              <Monitor size={15} />
              Desktop
            </button>
            <button aria-pressed={small} onClick={() => setSmall(true)}>
              <Smartphone size={15} />
              Mobile
            </button>
          </div>
        </div>
      }
    >
      <iframe
        className={small ? 'pg-narrow' : ''}
        title="Website draft"
        src={url.href}
        onLoad={(e) =>
          e.currentTarget.contentWindow?.postMessage(
            { layoutToken: token, layout: page },
            location.origin,
          )
        }
      />
    </Modal>
  )
}

function NewPage({
  all,
  save,
  close,
}: {
  all: Layout[]
  save: (page: Layout) => Promise<boolean>
  close: () => void
}) {
  const [title, setTitle] = useState('')
  const [french, setFrench] = useState('')
  const [slug, setSlug] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [start, setStart] = useState<'text' | 'feature'>('text')
  const path = cleanSlug(slug || title)
  return (
    <Modal name="New page" close={close}>
      <form
        className="pg-form"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!title.trim() || !path)
            return setError('Enter a title and a web address with at least one letter or number.')
          if (all.some((item) => item.slug === path))
            return setError('Another page already uses that address. Choose a different one.')
          setBusy(true)
          const first = block(start)
          const ok = await save({
            id: uid(),
            title: { en: title.trim(), fr: french.trim() },
            slug: path,
            blocks: [first],
          })
          if (!ok) {
            setBusy(false)
            setError('Could not create the draft. Try again.')
          }
        }}
      >
        <label>
          Page title
          <input
            autoFocus
            required
            value={title}
            maxLength={125}
            placeholder="For example, Training workshops"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          French title (optional)
          <input value={french} maxLength={125} lang="fr" onChange={(e) => setFrench(e.target.value)} />
        </label>
        <label>
          Web address
          <input
            value={slug}
            maxLength={70}
            placeholder={path || 'training-workshops'}
            onChange={(e) => setSlug(e.target.value)}
          />
          <small>/en/page/?slug={path || '…'}</small>
        </label>
        <label>
          First section
          <select value={start} onChange={(e) => setStart(e.target.value as 'text' | 'feature')}>
            <option value="text">Text</option>
            <option value="feature">Image and text</option>
          </select>
        </label>
        <p>Add this page to a menu after publishing. Its address stays the same when you rename it.</p>
        {error && (
          <p className="pg-warning" role="alert">
            {error}
          </p>
        )}
        <div className="pg-end">
          <button type="button" className="pg-button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="ws-action" type="submit">
            <FilePlus2 size={17} />
            Create draft
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function Pages(props: PanelProps) {
  const all = layouts(props.state.pages?.draft)
  const page = all.find((p) => p.id === props.id) ?? all[0]
  const live = layouts(props.state.pages?.published).find((p) => p.id === page.id)
  return <Editor {...props} all={all} saved={page} live={live} key={props.member + page.id} />
}

function Editor({
  all,
  saved,
  live,
  state,
  go,
  update,
  member,
}: PanelProps & { all: Layout[]; saved: Layout; live?: Layout }) {
  const key = 'ew-editor:layout:' + member + ':' + saved.id
  const [local] = useState(() => readLocal(key))
  const [draft, setDraft] = useState(local?.page ?? saved)
  const [base, setBase] = useState(local?.base ?? serial(saved))
  const [selected, setSelected] = useState(draft.blocks[0]?.id ?? '')
  const [lang, setLang] = useState<Lang>('en')
  const [dialog, setDialog] = useState<
    '' | 'preview' | 'create' | 'discard' | 'unpublish' | 'reset' | 'remove'
  >('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stored, setStored] = useState(true)
  const [tab, setTab] = useState<'copy' | 'style'>('copy')
  const [drag, setDrag] = useState('')
  const [indicator, setIndicator] = useState('')
  const inspector = useRef<HTMLDivElement>(null)
  const template = templates.find((t) => t.id === draft.id)
  const dirty = serial(draft) !== serial(saved)
  const published = live && serial(live) === serial(draft)
  const stale = base !== serial(saved) && !busy
  const chosen = draft.blocks.find((b) => b.id === selected) ?? draft.blocks[0]
  const info = (item: PageBlock) => template?.parts.find((b) => b.id === item.id)
  const native = chosen && info(chosen)
  const offersAccess = allowed(state.members.find((m) => m.id === member)?.role, 'offers')
  const source = state.entries.find((e) => e.id === native?.edit)?.published
  const label = (item: PageBlock) =>
    info(item)?.name ||
    item[lang].title ||
    item.en.title ||
    (item.kind === 'built-in' ? 'Section' : tools[item.kind].name)
  const status = dirty ? 'Unsaved changes' : published ? 'Published' : live ? 'Draft changes' : 'Draft'
  const publishReady = draft.blocks.some((b) => b.visible)
  const untitled = lang === 'en' ? 'Untitled page' : 'Page sans titre'
  const liveTitle = draft.title[lang] || draft.title.en || untitled
  function change(next: Layout) {
    setError('')
    setDraft(next)
    setStored(remember(key, serial(next) === serial(saved) ? null : { page: next, base }))
  }
  function changeBlock(item: PageBlock, values: Partial<PageBlock>) {
    change({ ...draft, blocks: draft.blocks.map((b) => (b.id === item.id ? { ...b, ...values } : b)) })
  }
  function focusBlock(id: string) {
    setSelected(id)
    setTab('copy')
    requestAnimationFrame(() => {
      const element = inspector.current
      if (element && (window.innerWidth < 985 || element.getBoundingClientRect().top < 64))
        element.scrollIntoView({ block: 'start' })
    })
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= draft.blocks.length || from === to) return
    const next = draft.blocks.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    change({ ...draft, blocks: next })
  }
  function insert(item: PageBlock, index = draft.blocks.length) {
    const next = draft.blocks.slice()
    next.splice(index, 0, item)
    change({ ...draft, blocks: next })
    focusBlock(item.id)
  }
  async function persist(how: 'draft' | 'publish' | 'unpublish') {
    if (busy || stale) return
    if (how !== 'unpublish') {
      if (!draft.title.en.trim()) return setError('Enter the English page title.')
      if (how === 'publish' && !publishReady)
        return setError('Show at least one section before publishing.')
      for (const item of draft.blocks) {
        if (item.kind === 'built-in') continue
        let problem = ''
        if (item.href.trim() && !pageHref(item.href, lang))
          problem = 'Enter a link beginning with /, # or https://.'
        else if (
          item.kind === 'download' &&
          item.href.trim() &&
          !/^https:\/\//i.test(item.href.trim()) &&
          !/^\/downloads\/[a-z0-9-]+\.(?:pdf|docx)$/i.test(item.href.trim())
        )
          problem = 'Choose a library file or enter an HTTPS address for a published document.'
        else if (how === 'publish' && item.visible) {
          if (item.kind === 'download' && (!item.href.trim() || !item.en.title.trim()))
            problem = 'Add an English document heading and choose a file before publishing.'
          else if (
            !!item.href.trim() !== !!item.en.action.trim() ||
            (item.fr.action.trim() && !item.href.trim())
          )
            problem = 'Set both an English button label and a link, or clear both.'
          else if (
            !item.en.title.trim() &&
            !item.en.text.trim() &&
            !item.image &&
            !item.en.action.trim()
          )
            problem =
              'Add a heading, text, image or button to this section, or hide it before publishing.'
        }
        if (problem) {
          focusBlock(item.id)
          setLang('en')
          setError(problem)
          return
        }
      }
    }
    setError('')
    setBusy(true)
    const message =
      how === 'publish'
        ? 'Page published'
        : how === 'unpublish'
          ? 'Page unpublished'
          : 'Page draft saved'
    const ok = await update(
      (s) => {
        const existing = s.pages ?? { draft: { items: [] }, published: { items: [] } }
        s.pages = {
          draft: withLayout(existing.draft, draft),
          published:
            how === 'draft'
              ? existing.published
              : withLayout(existing.published, draft, how === 'unpublish'),
        }
      },
      message + ' · ' + draft.title.en,
    )
    if (ok) {
      remember(key, null)
      setBase(serial(draft))
      setDialog('')
    } else setError('Could not save your page. Check the workspace notice and retry.')
    setBusy(false)
  }
  function reset() {
    setDialog('')
    setError('')
    setBase(serial(saved))
    remember(key, null)
    setDraft(saved)
    setSelected(saved.blocks[0]?.id ?? '')
    setTab('copy')
  }
  const field = (k: keyof PageCopy) => {
    const text = chosen[lang][k]
    const onValue = (v: string) => changeBlock(chosen, { [lang]: { ...chosen[lang], [k]: v } })
    const placeholder = native
      ? 'Use the original text'
      : lang === 'fr'
        ? chosen.en[k]
        : k === 'title'
          ? 'What should the visitor know?'
          : ''
    return (
      <label>
        {fieldNames[k]}
        {k === 'text' ? (
          <textarea
            lang={lang}
            rows={5}
            value={text}
            maxLength={8000}
            placeholder={placeholder}
            onChange={(e) => onValue(e.target.value)}
          />
        ) : (
          <input
            lang={lang}
            value={text}
            maxLength={250}
            placeholder={placeholder}
            onChange={(e) => onValue(e.target.value)}
          />
        )}
      </label>
    )
  }
  return (
    <section className="pg" aria-label="Page builder">
      <div className="pg-top">
        <div className="pg-picker">
          <LayoutPanelTop size={20} />
          <select
            aria-label="Select page"
            value={draft.id}
            onChange={(e) => go('pages', e.target.value)}
          >
            <optgroup label="Website pages">
              {all
                .filter((item) => !item.slug)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title.en}
                  </option>
                ))}
            </optgroup>
            {all.some((item) => item.slug) && (
              <optgroup label="Custom pages">
                {all
                  .filter((item) => item.slug)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title.en}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
          <ChevronDown size={16} />
        </div>
        <button
          type="button"
          className="pg-button pg-create"
          aria-label="New page"
          disabled={busy}
          onClick={() => setDialog('create')}
        >
          <Plus size={17} />
          <span>New page</span>
        </button>
        <div className="pg-spacer" />
        {live && (
          <a
            className="pg-action"
            aria-label="View live"
            href={pageURL(live, lang)}
            target="_blank"
            rel="noreferrer"
          >
            <span>View live</span>
            <ExternalLink size={14} />
          </a>
        )}
        <button className="pg-button" onClick={() => setDialog('preview')}>
          <Eye size={16} />
          Preview
        </button>
      </div>
      <div className="pg-grid">
        <div className="pg-panel pg-left">
          <div className="pg-heading">
            <span>
              <Layers3 size={17} />
              Page outline
            </span>
            <small>{draft.blocks.filter((b) => b.visible).length} visible</small>
          </div>
          <div className="pg-outline">
            {draft.blocks.map((item, i) => {
              const title = label(item)
              const Icon = item.kind === 'built-in' ? PanelTop : tools[item.kind].icon
              return (
                <div
                  key={item.id}
                  className={
                    'pg-row' +
                    (item.id === chosen?.id ? ' pg-on' : '') +
                    (item.visible ? '' : ' pg-off') +
                    (indicator === item.id ? ' pg-over' : '')
                  }
                  draggable
                  onDragStart={(e) => {
                    setDrag(item.id)
                    e.dataTransfer.setData('text/plain', item.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(e) => {
                    if (drag && drag !== item.id) {
                      e.preventDefault()
                      setIndicator(item.id)
                    }
                  }}
                  onDragEnd={() => {
                    setDrag('')
                    setIndicator('')
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    move(
                      draft.blocks.findIndex((b) => b.id === drag),
                      i,
                    )
                    setDrag('')
                    setIndicator('')
                  }}
                >
                  <button
                    className="pg-item"
                    aria-label={'Edit ' + title}
                    aria-pressed={item.id === chosen?.id}
                    onClick={() => focusBlock(item.id)}
                  >
                    <Icon size={16} />
                    <span>{title}</span>
                  </button>
                  <button
                    className="pg-tool"
                    title={'Move ' + title + ' up'}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className="pg-tool"
                    title={'Move ' + title + ' down'}
                    disabled={i === draft.blocks.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    className="pg-tool"
                    title={(item.visible ? 'Hide ' : 'Show ') + title}
                    onClick={() => changeBlock(item, { visible: !item.visible })}
                  >
                    {item.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                </div>
              )
            })}
          </div>
          <div className="pg-add">
            <h3>Add a section</h3>
            {actionTypes.map((k) => {
              const Icon = tools[k].icon
              return (
                <button
                  key={k}
                  disabled={draft.blocks.length >= 60}
                  onClick={() =>
                    insert(k === 'download' ? { ...block(k), ...downloadFields() } : block(k))
                  }
                  aria-label={'Add ' + tools[k].name.toLowerCase()}
                >
                  <Icon size={17} />
                  {tools[k].name}
                  <Plus size={16} />
                </button>
              )
            })}
          </div>
          <div className="pg-bottom">
            <button className="pg-action" onClick={() => go('menus')}>
              <Link2 size={15} />
              Menu builder <ArrowUpRight size={14} />
            </button>
            {template && (
              <button className="pg-action" onClick={() => setDialog('reset')}>
                <RotateCcw size={14} />
                Reset layout
              </button>
            )}
          </div>
        </div>
        <div className="pg-panel pg-inspector" ref={inspector}>
          <div className="pg-heading">
            <span>
              <FilePenLine size={17} />
              Section editor
              <HelpTip label="Section editor">
                {native
                  ? 'Leave fields empty to keep the original wording. Use the outline to move or hide this section and preview the result.'
                  : 'Separate paragraphs with a blank line. Start each list item with a hyphen and a space. Empty French fields use the English version.'}
              </HelpTip>
            </span>
            <div className="pg-tabs" role="group" aria-label="Editing language">
              {(['en', 'fr'] as const).map((code) => (
                <button
                  type="button"
                  key={code}
                  aria-pressed={code === lang}
                  onClick={() => setLang(code)}
                >
                  {code === 'en' ? 'English' : 'Français'}
                </button>
              ))}
            </div>
          </div>
          {!template && (
            <div className="pg-form pg-titles">
              <label>
                Page title
                <input
                  lang={lang}
                  value={draft.title[lang]}
                  maxLength={125}
                  placeholder={draft.title.en}
                  onChange={(e) =>
                    change({ ...draft, title: { ...draft.title, [lang]: e.target.value } })
                  }
                />
              </label>
              <span className="pg-path">{pageURL(draft, lang)}</span>
            </div>
          )}
          {chosen ? (
            <div className="pg-editor">
              <div className="pg-edit-title">
                <h3>
                  {native?.name || (chosen.kind === 'built-in' ? 'Section' : tools[chosen.kind].name)}
                </h3>
                {!native && (
                  <>
                    <div className="pg-tabs pg-mode" role="group" aria-label="Section options">
                      <button aria-pressed={tab === 'copy'} onClick={() => setTab('copy')}>
                        Content
                      </button>
                      <button aria-pressed={tab === 'style'} onClick={() => setTab('style')}>
                        Design &amp; icons
                      </button>
                    </div>
                    <button
                      className="pg-tool"
                      title="Duplicate section"
                      disabled={draft.blocks.length >= 60}
                      onClick={() => insert({ ...chosen, id: uid() }, draft.blocks.indexOf(chosen) + 1)}
                    >
                      <Copy size={16} />
                    </button>
                    <button
                      className="pg-tool"
                      title="Remove section"
                      onClick={() => setDialog('remove')}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
              {!chosen.visible && (
                <p className="pg-warning">
                  Hidden on the website.{' '}
                  <button className="pg-action" onClick={() => changeBlock(chosen, { visible: true })}>
                    Show section
                  </button>
                </p>
              )}
              {native ? (
                <div className="pg-form pg-flush">
                  {source && (
                    <div className="pg-spot">
                      <img src={imageURL(source.image, true)} alt="" />
                      <div>
                        <small>Published content</small>
                        <strong>{source[lang].title}</strong>
                        <p>{source[lang].summary}</p>
                      </div>
                    </div>
                  )}

                  {native.marker && field('marker')}
                  {native.title && field('title')}
                  {native.text && field('text')}
                  {native.edit && (
                    <div className="pg-linked">
                      <p>
                        {native.edit === 'offers'
                          ? offersAccess
                            ? 'The same offers appear in service details and project briefs.'
                            : 'The revenue team manages package details and prices.'
                          : 'This section uses shared website content. Edit the source to update every page that uses it.'}
                      </p>
                      {(native.edit !== 'offers' || offersAccess) && (
                        <button
                          className="pg-action"
                          onClick={() =>
                            native.edit === 'offers'
                              ? go('offers')
                              : go('cms', native.edit === 'cms' ? '' : native.edit)
                          }
                        >
                          {native.edit === 'offers' ? 'View offers' : 'Edit shared content'}
                          <ArrowUpRight size={15} />
                        </button>
                      )}
                    </div>
                  )}
                  {!native.edit && !native.marker && !native.title && !native.text && (
                    <p>Use the outline to hide this section or move it. Preview to check the result.</p>
                  )}
                </div>
              ) : (
                <>
                  {tab === 'copy' ? (
                    <div className="pg-form pg-flush">
                      {chosen.kind === 'download' && (
                        <label>
                          Document
                          <select
                            aria-label="Document"
                            value={
                              downloads.find((file) => downloadPath(file, 'en') === chosen.href)?.id ??
                              ''
                            }
                            onChange={(e) => {
                              const file = downloads.find((file) => file.id === e.target.value)
                              changeBlock(chosen, file ? downloadFields(file) : { href: '' })
                            }}
                          >
                            <option value="">Custom HTTPS link</option>
                            {downloads.map((file) => (
                              <option key={file.id} value={file.id}>
                                {file[lang].title} · {file.format.toUpperCase()}
                              </option>
                            ))}
                          </select>
                          <small>
                            Choosing a library file fills both languages and replaces this section’s
                            copy. Visitors get the matching English, French or Arabic edition.
                          </small>
                        </label>
                      )}
                      {field('marker')}
                      {field('title')}
                      {field('text')}
                      {chosen.image && field('alt')}
                      {field('action')}
                      <label>
                        {chosen.kind === 'download' ? 'File link' : 'Button link'}
                        <input
                          value={chosen.href}
                          maxLength={1790}
                          list={chosen.kind === 'download' ? undefined : 'pg-links'}
                          placeholder={
                            chosen.kind === 'download' ? 'https://example.org/guide.pdf' : '/en/contact/'
                          }
                          onChange={(e) => changeBlock(chosen, { href: e.target.value })}
                        />
                        <small>
                          {chosen.kind === 'download'
                            ? 'For a custom document, paste a public HTTPS link. All languages will use that file.'
                            : 'Choose a page, enter a site path or paste an HTTPS link. Site links follow the visitor’s language.'}
                        </small>
                      </label>
                      <datalist id="pg-links">
                        {pageLinks(state.pages?.published).map((p) => (
                          <option key={p.href} value={p.href}>
                            {p[lang]}
                          </option>
                        ))}
                      </datalist>
                    </div>
                  ) : (
                    <div className="pg-form pg-flush">
                      <h4>Section background</h4>
                      <div className="pg-swatches">
                        {(['paper', 'soft', 'ink', 'gold'] as const).map((tone) => (
                          <button
                            key={tone}
                            data-tone={tone}
                            aria-pressed={chosen.tone === tone}
                            onClick={() => changeBlock(chosen, { tone })}
                          >
                            <i />
                            {tone === 'paper' ? 'Default' : tone}
                          </button>
                        ))}
                      </div>
                      <label>
                        Pattern
                        <select
                          value={chosen.pattern}
                          onChange={(e) =>
                            changeBlock(chosen, { pattern: e.target.value as PageBlock['pattern'] })
                          }
                        >
                          <option value="none">Solid</option>
                          <option value="grid">Grid</option>
                          <option value="lines">Diagonal lines</option>
                          <option value="dots">Dots</option>
                        </select>
                      </label>
                      <h4>Section icon</h4>
                      <div className="pg-icons">
                        <button
                          aria-pressed={!chosen.icon}
                          title="No icon"
                          onClick={() => changeBlock(chosen, { icon: '' })}
                        >
                          <X size={17} />
                        </button>
                        {Object.keys(icons).map((icon) => (
                          <button
                            key={icon}
                            aria-pressed={icon === chosen.icon}
                            title={'Use ' + icon + ' icon'}
                            onClick={() => changeBlock(chosen, { icon })}
                          >
                            <Glyph name={icon} size={20} />
                          </button>
                        ))}
                      </div>
                      <h4>Image</h4>
                      <div className="pg-images">
                        <button
                          aria-pressed={!chosen.image}
                          onClick={() => changeBlock(chosen, { image: '' })}
                        >
                          <X size={18} />
                          No image
                        </button>
                        {Object.entries(images).map(([value, name]) => (
                          <button
                            key={value}
                            onClick={() => changeBlock(chosen, { image: value })}
                            aria-pressed={chosen.image === value}
                          >
                            <img src={imageURL(value, true)} alt="" />
                            {name}
                          </button>
                        ))}
                      </div>
                      {chosen.image && (
                        <label>
                          Image position
                          <select
                            value={chosen.flipped ? 'before' : 'after'}
                            onChange={(e) =>
                              changeBlock(chosen, { flipped: e.target.value === 'before' })
                            }
                          >
                            <option value="after">After text</option>
                            <option value="before">Before text</option>
                          </select>
                        </label>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="pg-editor">Choose a section type to start building this page.</div>
          )}
        </div>
      </div>
      <div className="pg-panel pg-save">
        {!stored && (
          <p className="pg-warning">
            Save this draft before changing pages. The browser could not retain edits.
          </p>
        )}
        {error && (
          <p className="pg-warning" role="alert">
            {error}
          </p>
        )}
        {stale && (
          <p role="alert" className="pg-warning">
            Another editor changed this page.{' '}
            <button className="pg-action" onClick={reset}>
              Load saved version
            </button>{' '}
            or{' '}
            <button
              className="pg-action"
              onClick={() => {
                setBase(serial(saved))
                remember(key, { page: draft, base: serial(saved) })
              }}
            >
              keep my edits
            </button>
          </p>
        )}
        <div className="pg-tools">
          <span className={'pg-state' + (status === 'Published' ? ' pg-live' : '')}>
            {published ? <Check size={15} /> : <FilePenLine size={14} />}
            {status}
          </span>
          {dirty ? (
            <button className="pg-action" onClick={() => setDialog('discard')}>
              Discard edits
            </button>
          ) : live && !template ? (
            <button className="pg-action" onClick={() => setDialog('unpublish')}>
              Unpublish
            </button>
          ) : null}
          <div className="pg-spacer" />
          <button
            className="pg-button"
            disabled={!dirty || stale || busy}
            onClick={() => persist('draft')}
          >
            <Save size={16} />
            Save draft
          </button>
          <button
            className="ws-action"
            disabled={published || stale || busy}
            onClick={() => persist('publish')}
          >
            <Globe2 size={16} />
            Publish
          </button>
        </div>
      </div>
      {dialog === 'preview' && <Preview page={draft} lang={lang} close={() => setDialog('')} />}
      {dialog === 'create' && (
        <NewPage
          all={all}
          close={() => setDialog('')}
          save={async (page) => {
            const ok = await update((s) => {
              const existing = s.pages ?? { draft: { items: [] }, published: { items: [] } }
              s.pages = { ...existing, draft: withLayout(existing.draft, page) }
            }, 'Created page draft · ' + page.title.en)
            if (ok) {
              setDialog('')
              go('pages', page.id)
            }
            return ok
          }}
        />
      )}
      {dialog && dialog !== 'preview' && dialog !== 'create' && (
        <Modal
          name={
            dialog === 'discard'
              ? 'Discard edits?'
              : dialog === 'remove'
                ? 'Remove section?'
                : dialog === 'reset'
                  ? 'Reset layout?'
                  : 'Unpublish page?'
          }
          close={() => setDialog('')}
        >
          <div className="pg-form">
            <p>
              {dialog === 'discard'
                ? 'Your unsaved changes will be lost.'
                : dialog === 'remove'
                  ? 'This section will be removed from your draft. The live page will stay as it is until you publish.'
                  : dialog === 'reset'
                    ? 'Return this draft to the original sections and ordering. Shared website content stays as it is.'
                    : 'Remove “' +
                      liveTitle +
                      '” from the website and keep a draft. Remove any links to this page from your menus.'}
            </p>
            <div className="pg-end">
              <button className="pg-button" onClick={() => setDialog('')}>
                Cancel
              </button>
              <button
                className="ws-action"
                disabled={busy || stale}
                onClick={() => {
                  if (dialog === 'unpublish') {
                    persist('unpublish')
                    return
                  }
                  if (dialog === 'discard') reset()
                  if (dialog === 'reset') {
                    const initial = layouts().find((p) => p.id === draft.id)!
                    change(initial)
                    focusBlock(initial.blocks[0].id)
                  }
                  if (dialog === 'remove') {
                    const blocks = draft.blocks.filter((b) => b.id !== chosen.id)
                    change({ ...draft, blocks })
                    setSelected(blocks[0]?.id ?? '')
                    setTab('copy')
                  }
                  setDialog('')
                }}
              >
                Confirm {dialog}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
