import { HelpTip } from './HelpTip'
import { ContactFields, menuDraftKey } from './ContactFields'
import { contactIssue } from '../../scripts/contact.mjs'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  LayoutPanelTop,
  PanelBottom,
  PencilLine,
  Plus,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Glyph as Mark } from '../site/Glyph'
import { icons } from '../site/icons'
import { pageLinks } from '../site/pages'
import {
  defaultMenus,
  publicContact,
  menuHref,
  type MenuColumn,
  type MenuConfig,
  type MenuGroup,
  type MenuLink,
} from '../site/menus'
import { uid, type Lang, type PanelProps } from './model'
import './cms.css'
import './menus.css'

type Zone = 'header' | 'footer'
type Item = MenuGroup | MenuColumn | MenuLink
type Row = { item: Item; group?: MenuGroup; column?: MenuColumn; peers: Item[] }
type Scratch = { base: string; draft: MenuConfig }
const languages = { en: 'English', fr: 'French' }
const zones = { header: 'Header', footer: 'Footer' }
const concise = (zone: Zone, group: MenuGroup) => zone === 'footer' || group.id === 'workspace'
const title = (item: Item, lang: Lang) =>
  item[lang].trim() || item.en.trim() || item.fr.trim() || 'Untitled'

// Only the visible tree is flattened for editing. Each row points back to its own sibling list.
function outline(menu: MenuConfig, zone: Zone) {
  const rows: Row[] = []
  for (const group of menu[zone]) {
    rows.push({ item: group, group, peers: menu[zone] })
    for (const column of group.columns) {
      if (!concise(zone, group)) rows.push({ item: column, group, column, peers: group.columns })
      for (const item of column.links) rows.push({ item, group, column, peers: column.links })
    }
  }
  if (zone === 'footer') rows.unshift({ item: menu.cta, peers: [] })
  return rows
}
function untouched(menu: MenuConfig, other: MenuConfig) {
  return JSON.stringify(menu) === JSON.stringify(other)
}
function recover(key: string): Scratch | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Scratch | null
    return saved?.draft?.cta && saved.draft.header && saved.draft.footer ? saved : null
  } catch {
    return null
  }
}
function MenuPreview({
  draft,
  lang,
  zone,
  select,
}: {
  draft: MenuConfig
  lang: Lang
  zone: Zone
  select: (id: string) => void
}) {
  const [tab, setTab] = useState('')
  const groups = draft[zone].filter((g) => !g.hidden)
  const active = groups.find((g) => g.id === tab) ?? groups[0]
  const footer = zone === 'footer'
  function link(item: MenuLink) {
    return (
      <button type="button" className="mn-preview-link" key={item.id} onClick={() => select(item.id)}>
        <Mark name={item.icon} />
        <span>
          <b>{title(item, lang)}</b>
          {!footer && item.desc?.[lang] && <small>{item.desc[lang]}</small>}
        </span>
      </button>
    )
  }
  return (
    <div className="cms-panel mn-preview" aria-label="Menu preview" role="region">
      <div className="mn-caption">
        <Eye size={17} /> Draft preview · {languages[lang]}
        <HelpTip label="Menu preview">Choose a link to edit it.</HelpTip>
      </div>
      <div className="mn-sample" lang={lang}>
        {footer ? (
          <>
            {!draft.cta.hidden && (
              <button className="mn-cta" type="button" onClick={() => select(draft.cta.id)}>
                <span>{draft.cta.desc?.[lang]}</span>
                <b>
                  {title(draft.cta, lang)} <Mark name={draft.cta.icon} />
                </b>
              </button>
            )}
            <address style={{ whiteSpace: 'pre-line', fontStyle: 'normal' }}>
              {Object.values(draft.contact ?? publicContact)
                .filter(Boolean)
                .join('\n')}
            </address>
            <p>{draft.tagline[lang]}</p>
          </>
        ) : (
          <div className="mn-ribbon">
            <img src="/brand/mark.svg" alt="Elcomware" width={48} />
            {groups.map((g) => (
              <button
                type="button"
                key={g.id}
                aria-pressed={active === g}
                onClick={() => (g.columns.length ? setTab(g.id) : select(g.id))}
              >
                {title(g, lang)}
                {g.columns.length > 0 && <ChevronDown size={14} />}
              </button>
            ))}
          </div>
        )}
        <div className="mn-deck">
          {footer
            ? groups.map((g) => (
                <section key={g.id}>
                  <button className="mn-column" type="button" onClick={() => select(g.id)}>
                    <Mark name={g.icon} size={18} />
                    {title(g, lang)}
                  </button>
                  {g.columns
                    .filter((c) => !c.hidden)
                    .flatMap((c) => c.links.filter((l) => !l.hidden).map(link))}
                </section>
              ))
            : active?.columns
                .filter((c) => !c.hidden)
                .map((c) => (
                  <section key={c.id}>
                    <button
                      className="mn-column"
                      type="button"
                      onClick={() => select(active.id === 'workspace' ? active.id : c.id)}
                    >
                      <Mark name={c.icon} size={21} />
                      {title(c, lang)}
                    </button>
                    {c.links.filter((l) => !l.hidden).map(link)}
                  </section>
                ))}
        </div>
        {!groups.length && <p>No menus are visible.</p>}
      </div>
    </div>
  )
}

// The member key keeps an unfinished local draft out of other staff views.
export function Menus(props: PanelProps) {
  return <Builder key={props.member} {...props} />
}
function Builder({ state, member, update, go }: PanelProps) {
  const key = menuDraftKey(member)
  const saved = state.menus?.draft ?? defaultMenus
  const published = state.menus?.published ?? defaultMenus
  const [scratch, setScratch] = useState(() => recover(key))
  const [zone, setZone] = useState<Zone>('header')
  const [lang, setLang] = useState<Lang>('en')
  const [selected, setSelected] = useState('')
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const [noBackup, setNoBackup] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'discard' | 'restore' | ''>('')
  const inspector = useRef<HTMLDivElement>(null)
  const draft = scratch?.draft ?? saved
  const dirty = !untouched(saved, draft)
  const stale = dirty && scratch?.base !== JSON.stringify(saved)
  const live = untouched(published, draft)
  const rows = outline(draft, zone)
  const row = rows.find((r) => r.item.id === selected) ?? rows[0]
  const item = row?.item
  const currentGroup = row?.group
  const position = row?.peers.indexOf(item) ?? -1
  const isHeader = zone === 'header'
  const isCta = item === draft.cta
  const isGroup = item && 'columns' in item
  const isColumn = item && 'links' in item
  const isLink = item && !isGroup && !isColumn
  const control = isCta
    ? 'Footer message'
    : isGroup
      ? isHeader
        ? 'Main menu'
        : 'Footer group'
      : isColumn
        ? 'Submenu column'
        : 'Menu link'
  const headerEnd = isHeader && row?.peers.at(-1)?.id === 'workspace' ? 1 : 0
  const pages = useMemo(() => pageLinks(state.pages?.published), [state.pages?.published])
  const anchors = outline(defaultMenus, 'header')
    .map((r) => r.item)
    .filter((i) => i.href.includes('#') || i.href.startsWith('/office/'))
  const choices = [...new Map([...pages, ...anchors].map((p) => [p.href, p])).values()]
  const currentTarget = choices.find((p) => p.href === item?.href)
  const [customTarget, setCustomTarget] = useState('')
  function store(value: Scratch | null) {
    setScratch(value)
    setConfirm('')
    setProblem('')
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value))
      else sessionStorage.removeItem(key)
      setNoBackup(false)
    } catch {
      setNoBackup(true)
    }
  }
  function choose(id: string, focus = false) {
    setSelected(id)
    setPreview(false)
    setConfirm('')
    setProblem('')
    setCustomTarget('')
    requestAnimationFrame(() => {
      if (!inspector.current) return
      if (
        inspector.current.getBoundingClientRect().top > window.innerHeight - 160 ||
        inspector.current.getBoundingClientRect().top < 60
      )
        inspector.current.scrollIntoView({ block: 'start' })
      if (focus) inspector.current.querySelector<HTMLInputElement>('input[name="menu-label"]')?.select()
    })
  }
  function edit(change: (copy: MenuConfig, entry: Row) => void) {
    const copy = structuredClone(draft)
    const entry = outline(copy, zone).find((r) => r.item.id === item?.id)
    // Adding a menu must also work if the last group has been removed.
    change(copy, entry ?? { item: copy.cta, peers: [] })
    store(untouched(copy, saved) ? null : { base: scratch?.base ?? JSON.stringify(saved), draft: copy })
  }
  const patch = (fields: Partial<MenuLink>) => edit((_, entry) => Object.assign(entry.item, fields))
  function add(kind: 'menu' | 'column' | 'link', parent?: string) {
    if (kind === 'menu' && draft[zone].length >= 16)
      return setProblem('Each location can hold up to 16 menus.')
    if (kind === 'column' && (currentGroup?.columns.length ?? 0) >= 12)
      return setProblem('A menu can hold up to 12 columns.')
    if (kind === 'link' && ((row.column ?? currentGroup?.columns[0])?.links.length ?? 0) >= 50)
      return setProblem('A column can hold up to 50 links.')
    const id = uid()
    const blank = { id, icon: 'link', href: '/en/', hidden: false }
    edit((copy) => {
      if (kind === 'menu') {
        const workspace = copy[zone].findIndex((g) => g.id === 'workspace')
        const group: MenuGroup = {
          ...blank,
          icon: 'folder',
          en: 'New menu',
          fr: 'Nouveau menu',
          columns: [],
        }
        copy[zone].splice(workspace === -1 ? copy[zone].length : workspace, 0, group)
        return
      }
      const group = copy[zone].find((g) => g.id === currentGroup?.id)!
      if (kind === 'column') {
        group.columns.push({
          ...blank,
          en: 'New column',
          fr: 'Nouvelle colonne',
          icon: 'layers',
          links: [],
        })
        return
      }
      if (!group.columns.length) {
        group.columns.push({
          id: uid(),
          en: group.en,
          fr: group.fr,
          icon: group.icon,
          href: group.href,
          links: [],
        })
      }
      const column = group.columns.find((c) => c.id === parent) ?? group.columns[0]
      column.links.push({ ...blank, en: 'New link', fr: 'Nouveau lien' })
    })
    choose(id, true)
  }
  function move(direction: number) {
    setSelected(item.id)
    edit((_, entry) => {
      entry.peers.splice(position, 1)
      entry.peers.splice(position + direction, 0, entry.item)
    })
  }
  function remove() {
    edit((_, entry) => entry.peers.splice(position, 1))
    choose(
      isGroup
        ? ''
        : isColumn || !currentGroup || concise(zone, currentGroup)
          ? (currentGroup?.id ?? '')
          : (row.column?.id ?? ''),
    )
  }
  async function save(publish: boolean) {
    if (saving || stale) return
    setProblem('')
    setConfirm('')
    const problem = contactIssue(draft.contact ?? publicContact)
    if (problem) return setProblem(problem)
    for (const location of ['header', 'footer'] as const) {
      for (const { item: i } of outline(draft, location)) {
        const missing = !i.en.trim() ? 'en' : !i.fr.trim() ? 'fr' : null
        const invalid = menuHref(i.href, 'en') === '#'
        if (invalid || (missing && publish)) {
          setZone(location)
          if (missing) setLang(missing)
          choose(i.id)
          setProblem(
            invalid
              ? 'Choose a page or enter a valid site path or HTTPS address.'
              : 'Add the ' + languages[missing!] + ' label before publishing.',
          )
          return
        }
      }
    }
    const workspace = draft.header.find((g) => g.id === 'workspace')
    if (
      publish &&
      workspace &&
      !workspace.hidden &&
      !workspace.columns.some((c) => !c.hidden && c.links.some((l) => !l.hidden))
    ) {
      setZone('header')
      choose(workspace.id)
      setProblem('Show at least one workspace link or hide the Workspace menu.')
      return
    }
    setSaving(true)
    try {
      const ok = await update(
        (copy) => {
          copy.menus = { draft, published: publish ? draft : published }
        },
        publish ? 'Menus published' : 'Menu draft saved',
      )
      if (ok) store(null)
      else setProblem('Changes could not be saved. Your edits are still here.')
    } catch {
      setProblem('Save failed. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="cms-area mn-builder" aria-label="Menu builder">
      <fieldset disabled={saving} className="mn-wrap">
        <div className="cms-head">
          <div className="cms-actions mn-targets">
            <div role="group" aria-label="Menu location" className="cms-versions">
              {(['header', 'footer'] as const).map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={zone === value}
                  onClick={() => {
                    setZone(value)
                    setSelected('')
                    setConfirm('')
                    setProblem('')
                  }}
                >
                  {value === 'header' ? <LayoutPanelTop size={16} /> : <PanelBottom size={16} />}
                  {zones[value]}
                </button>
              ))}
            </div>
            <div className="cms-versions" role="group" aria-label="Editing language">
              {(['en', 'fr'] as const).map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={lang === value}
                  aria-label={languages[value]}
                  onClick={() => setLang(value)}
                >
                  <span>{languages[value]}</span>
                  <span className="mn-language-code">{value.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="cms-actions mn-review">
            <button
              type="button"
              className="cms-button"
              aria-pressed={preview}
              onClick={() => {
                setConfirm('')
                setPreview(!preview)
              }}
            >
              {preview ? <PencilLine size={16} /> : <Eye size={16} />}
              {preview ? 'Edit menus' : 'Preview'}
            </button>
            <a className="cms-button" href={'/' + lang + '/'} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              View site
            </a>
          </div>
          {!preview && (
            <details className="mn-contact cms-panel">
              <summary
                aria-label="Contact details &amp; social links"
                title="Contact details &amp; social links"
              >
                <Mark name="map" size={17} /> <span>Contact details &amp; social links</span>
                <span className="mn-short">Contact</span>
              </summary>
              <p>These details are shared with Settings, the website, proposals and invoices.</p>
              <ContactFields
                value={{ ...publicContact, ...draft.contact }}
                onChange={(contact) =>
                  edit((copy) => {
                    copy.contact = contact
                  })
                }
              />
            </details>
          )}
        </div>
        {preview ? (
          <MenuPreview lang={lang} zone={zone} draft={draft} select={choose} />
        ) : (
          <div className="mn-columns">
            <div className="cms-panel mn-structure">
              <div className="mn-top">
                <h2>{isHeader ? 'Main navigation' : 'Footer navigation'}</h2>
                <button type="button" className="cms-link" onClick={() => add('menu')}>
                  <Plus size={16} />
                  Add menu
                </button>
              </div>
              <div className="mn-tree" role="group" aria-label="Menu structure">
                {rows.map(({ item: node, group, column }) => {
                  const compact = group && concise(zone, group)
                  const top = !group || node === group
                  if (group !== currentGroup && !top) return null
                  const depth = top ? 0 : compact || column === node ? 1 : 2
                  const hidden = !!(node.hidden || column?.hidden || group?.hidden)
                  return (
                    <button
                      type="button"
                      key={node.id}
                      data-depth={depth}
                      data-muted={hidden}
                      aria-label={node === draft.cta ? 'Footer message' : title(node, lang)}
                      aria-pressed={node === item}
                      onClick={() => choose(node.id)}
                    >
                      <Mark name={node.icon} size={depth === 0 ? 18 : 16} />
                      <span>{node === draft.cta ? 'Footer message' : title(node, lang)}</span>
                      {hidden && <EyeOff size={14} />}
                      {top &&
                        !!group?.columns.length &&
                        (currentGroup === group ? (
                          <ChevronDown size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        ))}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="cms-panel cms-section mn-inspect" ref={inspector}>
              {!item ? (
                <p>Add a menu to get started.</p>
              ) : (
                <>
                  <div className="mn-top">
                    <h2>{control}</h2>
                    <div className="cms-actions">
                      {!isCta && item.id !== 'workspace' && (
                        <div className="cms-view" role="group" aria-label="Position">
                          <button
                            type="button"
                            title="Move up"
                            aria-label="Move up"
                            disabled={position <= 0}
                            onClick={() => move(-1)}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            aria-label="Move down"
                            disabled={position >= row.peers.length - 1 - headerEnd}
                            onClick={() => move(1)}
                          >
                            <ArrowDown size={16} />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        className="mn-show"
                        aria-pressed={!item.hidden}
                        onClick={() => patch({ hidden: !item.hidden })}
                      >
                        {item.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                        {item.hidden ? 'Hidden' : 'Visible'}
                      </button>
                    </div>
                  </div>
                  {row.group?.hidden && !isGroup ? (
                    <small>The parent menu is hidden.</small>
                  ) : (
                    row.column?.hidden && isLink && <small>The parent column is hidden.</small>
                  )}
                  {isCta && (
                    <label>
                      Studio statement
                      <textarea
                        rows={2}
                        lang={lang}
                        value={draft.tagline[lang]}
                        maxLength={200}
                        onChange={(e) =>
                          edit((copy) => {
                            copy.tagline[lang] = e.target.value
                          })
                        }
                      />
                    </label>
                  )}
                  <label>
                    {isCta ? 'Button label' : 'Label'}
                    <input
                      name="menu-label"
                      autoComplete="off"
                      maxLength={60}
                      lang={lang}
                      value={item[lang]}
                      onChange={(e) => patch({ [lang]: e.target.value })}
                    />
                  </label>
                  {isLink && (isCta || isHeader) && (
                    <label>
                      {isCta ? 'Invitation' : 'Description'}
                      <textarea
                        rows={2}
                        maxLength={160}
                        lang={lang}
                        placeholder={
                          lang === 'en'
                            ? 'Optional short introduction'
                            : 'Courte présentation facultative'
                        }
                        value={item.desc?.[lang] ?? ''}
                        onChange={(e) =>
                          patch({ desc: { en: '', fr: '', ...item.desc, [lang]: e.target.value } })
                        }
                      />
                    </label>
                  )}
                  {item.id !== 'workspace' && (
                    <>
                      <label>
                        Destination
                        <span className="cms-select">
                          <select
                            aria-label="Destination"
                            value={!currentTarget || customTarget === item.id ? 'custom' : item.href}
                            onChange={(e) => {
                              const target = e.target.value
                              setCustomTarget(target === 'custom' ? item.id : '')
                              if (target !== 'custom') {
                                const page = choices.find((p) => p.href === target)!
                                patch(
                                  item.en === 'New link' && item.fr === 'Nouveau lien'
                                    ? { href: target, en: page.en, fr: page.fr }
                                    : { href: target },
                                )
                              }
                            }}
                          >
                            {choices.map((p) => (
                              <option key={p.href} value={p.href}>
                                {p[lang]}
                              </option>
                            ))}
                            <option value="custom">Custom address</option>
                          </select>
                          <ChevronDown size={16} />
                        </span>
                      </label>
                      {(!currentTarget || customTarget === item.id) && (
                        <label>
                          Link address
                          <input
                            lang="en"
                            placeholder="/en/about/ or https://…"
                            autoComplete="off"
                            maxLength={500}
                            value={item.href}
                            onChange={(e) => patch({ href: e.target.value })}
                          />
                          <small>
                            Local links starting with /en/ or /fr/ follow the visitor’s language.
                          </small>
                        </label>
                      )}
                      {menuHref(item.href, lang) === '#' ? (
                        <span className="mn-bad">Choose a site path or an HTTPS address.</span>
                      ) : (
                        <a
                          href={menuHref(item.href, lang)}
                          target="_blank"
                          rel="noreferrer"
                          className="mn-path"
                        >
                          <ExternalLink size={14} />
                          {menuHref(item.href, lang)}
                        </a>
                      )}
                    </>
                  )}
                  <div className="mn-icon-choice">
                    <span className="cms-cover-label">
                      Icon <small>{item.icon}</small>
                    </span>
                    <div className="mn-icons" role="group" aria-label="Choose an icon">
                      {Object.keys(icons).map((name) => (
                        <button
                          type="button"
                          key={name}
                          aria-label={name + ' icon'}
                          title={name}
                          aria-pressed={item.icon === name}
                          onClick={() => patch({ icon: name })}
                        >
                          <Mark name={name} size={18} />
                        </button>
                      ))}
                    </div>
                  </div>
                  {currentGroup && (
                    <div className="mn-edit-commands">
                      {isGroup && !concise(zone, currentGroup) ? (
                        <button type="button" className="cms-button" onClick={() => add('column')}>
                          <Plus size={16} />
                          Add column
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cms-button"
                          onClick={() => add('link', row.column?.id)}
                        >
                          <Plus size={16} />
                          Add link
                        </button>
                      )}
                      {item.id !== 'workspace' && (
                        <button className="cms-link" type="button" onClick={() => setConfirm('delete')}>
                          <Trash2 size={15} />
                          Delete {isGroup ? 'menu' : isColumn ? 'column' : 'link'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        <div className="cms-panel cms-savebar">
          {stale && (
            <div className="cms-alert" role="alert">
              The shared draft has changed.{' '}
              <button type="button" onClick={() => store(null)}>
                Load saved draft
              </button>{' '}
              or{' '}
              <button type="button" onClick={() => store({ base: JSON.stringify(saved), draft })}>
                keep my edits
              </button>
              .
            </div>
          )}
          {problem && (
            <div className="cms-alert" role="alert">
              {problem}
            </div>
          )}
          {noBackup && (
            <div className="cms-alert" role="alert">
              This tab cannot store edits. Save your changes before leaving.
            </div>
          )}
          {confirm ? (
            <div className="cms-save-actions">
              <span>
                {confirm === 'delete'
                  ? 'Remove “' +
                    title(item, lang) +
                    '”' +
                    (isGroup || isColumn ? ' and its links' : '') +
                    '?'
                  : confirm === 'restore'
                    ? 'Replace this draft with the live menus?'
                    : 'Discard unsaved edits?'}
              </span>
              <div className="cms-actions">
                <button type="button" className="cms-button" onClick={() => setConfirm('')}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="cms-button cms-danger"
                  onClick={() => {
                    if (confirm === 'delete') remove()
                    else if (confirm === 'restore')
                      store({ base: JSON.stringify(saved), draft: published })
                    else store(null)
                  }}
                >
                  {confirm === 'delete'
                    ? 'Confirm delete'
                    : confirm === 'restore'
                      ? 'Restore live version'
                      : 'Discard changes'}
                </button>
              </div>
            </div>
          ) : (
            <div className="cms-save-actions">
              <div className="cms-actions">
                <span className={'cms-pill' + (live && !dirty ? ' cms-live' : '')}>
                  {saving ? 'Saving…' : dirty ? 'Unsaved changes' : live ? 'Published' : 'Saved draft'}
                </span>
                {(dirty || !live) && (
                  <button
                    type="button"
                    className="cms-link"
                    onClick={() => setConfirm(dirty ? 'discard' : 'restore')}
                  >
                    <Undo2 size={16} />
                    {dirty ? 'Discard edits' : 'Restore live menus'}
                  </button>
                )}
              </div>
              <div className="cms-actions">
                <button
                  type="button"
                  className="cms-button"
                  disabled={stale || !dirty}
                  onClick={() => save(false)}
                >
                  <Save size={16} />
                  Save draft
                </button>
                <button
                  type="button"
                  className="cms-button cms-primary"
                  disabled={stale || (live && !dirty)}
                  onClick={() => save(true)}
                >
                  {live && !dirty ? <Check size={16} /> : <Globe2 size={16} />}Publish
                </button>
              </div>
            </div>
          )}
        </div>
        <p className="cms-help">
          <Globe2 size={16} />
          <span>
            <HelpTip label="Menu translations">
              All languages use the same menu structure. Edit the regional wording in Locales.
            </HelpTip>{' '}
            <button type="button" className="cms-link" onClick={() => go('locales')}>
              Locales
            </button>
          </span>
        </p>
      </fieldset>
    </section>
  )
}
