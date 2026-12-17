import { RichEditor, RichText } from './RichEditor'
import { useRef, useState } from 'react'
import {
  BookOpenText,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  Eye,
  FilePenLine,
  FolderPlus,
  Globe2,
  History,
  Images,
  LayoutGrid,
  Rows3,
  PencilLine,
  Plus,
  RotateCcw,
  Save,
  Search,
  Undo2,
} from 'lucide-react'
import { money, now, serviceNames, uid } from './model'
import type { Content, Copy, Entry, EntryKind, Lang, PanelProps, Service } from './model'
import { Glyph } from '../site/Glyph'
import { icons } from '../site/icons'
import './cms.css'

const names: Record<EntryKind, string> = {
  home: 'Homepage',
  story: 'Our story',
  service: 'Service',
  offer: 'Offer',
  work: 'Showcase',
  article: 'Article',
}
const photos: Record<string, string> = {
  kit: 'Brand kit',
  console: 'Console',
  atelier: 'Atelier',
  school: 'School',
  studio: 'Studio',
  identity: 'Identity',
  technology: 'Software',
  environment: 'Spaces',
}
const languages: Lang[] = ['en', 'fr']
const languageNames = { en: 'English', fr: 'French' }
const scopeFields = [
  {
    key: 'before',
    icon: 'messages',
    en: 'Before we begin',
    fr: 'Avant de commencer',
    hint: {
      en: 'What will you review with the client before agreeing the scope?',
      fr: 'Quels points vérifierez-vous avec le client avant de convenir des prestations ?',
    },
  },
  {
    key: 'deliverables',
    icon: 'hand',
    en: 'What you receive',
    fr: 'Ce que vous recevez',
    hint: {
      en: 'Name the equipment, files, access or finished work you will hand over.',
      fr: 'Précisez le matériel, les fichiers, les accès ou les travaux remis au client.',
    },
  },
  {
    key: 'after',
    icon: 'support',
    en: 'After handover',
    fr: 'Après la livraison',
    hint: {
      en: 'What support is included? Specify any time limits or exclusions.',
      fr: 'Quel accompagnement est inclus ? Précisez sa durée et ses limites.',
    },
  },
] as const
const blank: Copy = { title: '', summary: '', body: '' }
const empty: Content = {
  en: { ...blank },
  fr: { ...blank },
  image: 'studio',
  service: 'unsure',
  price: 0,
  icon: 'layers',
}
const timestamp = (at: string) =>
  new Date(at).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const photo = (name: string) =>
  ['kit', 'console', 'atelier'].includes(name)
    ? '/images/' + name + '.webp'
    : '/images/' + (Object.hasOwn(photos, name) ? name : 'studio') + '-640.webp'
const same = (a: Content | null, b: Content | null) => JSON.stringify(a) === JSON.stringify(b)
const status = (item: Entry) =>
  !item.published ? 'Draft' : same(item.draft, item.published) ? 'Published' : 'Draft changes'
const heading = (draft: Content) => draft.en.title.trim() || draft.fr.title.trim() || 'Untitled'
const urlFor = (entry: Entry, lang: Lang) => {
  const base = '/' + lang + '/'
  const service = entry.published?.service
  if (entry.kind === 'home') return base
  if (entry.kind === 'story') return base + '#story'
  if (entry.kind === 'offer' && service && service !== 'unsure')
    return base + 'services/' + service + '/#' + encodeURIComponent(entry.id)
  return base + '#item-' + encodeURIComponent(entry.id)
}
const keyFor = (member: string, id: string) => 'ew-editor:' + member + ':' + id
type LocalCopy = { base: string; content: Content }

// A tab-local working copy protects unfinished typing between screens.
// Only explicit save and publish actions write to the shared workspace.
function readCopy(key: string) {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null') as LocalCopy | null
    return data?.content?.en && data.content.fr ? data : null
  } catch {
    return null
  }
}

function remember(key: string, data: LocalCopy | null) {
  try {
    if (data) sessionStorage.setItem(key, JSON.stringify(data))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function CMS(props: PanelProps) {
  const { state, view, id, member, go } = props
  const pricing = view === 'offers'
  const [query, setQuery] = useState('')
  const [gallery, setGallery] = useState(pricing)
  const [kind, setKind] = useState('all')
  const [visibility, setVisibility] = useState('all')
  const all = state.entries.filter((item) => (pricing ? item.kind === 'offer' : item.kind !== 'offer'))
  const entry = all.find((item) => item.id === id)
  const creating = pricing ? id === 'new-offer' : id === 'new-work' || id === 'new-article'
  const newKind = pricing ? 'offer' : id === 'new-work' ? 'work' : 'article'
  if (id && (entry || creating))
    return <Editor key={id + '-' + member} {...props} item={entry} kind={entry?.kind ?? newKind} />
  const typeFilter = pricing ? 'all' : kind
  const filtered = all.filter((item) => {
    const words = [
      names[item.kind],
      item.draft.en.title,
      item.draft.fr.title,
      item.draft.en.summary,
      item.draft.fr.summary,
      ...(pricing
        ? languages.flatMap((lang) => [
            item.draft[lang].body,
            ...scopeFields.map(({ key }) => item.draft[lang][key]),
          ])
        : []),
      item.id,
    ]
      .join(' ')
      .toLocaleLowerCase()
    return (
      (typeFilter === 'all' ||
        typeFilter === item.kind ||
        (typeFilter === 'page' && ['home', 'story'].includes(item.kind))) &&
      (visibility === 'all' ||
        (visibility === 'live' ? !!item.published : status(item) !== 'Published')) &&
      words.includes(query.trim().toLocaleLowerCase())
    )
  })
  const clear = () => {
    setVisibility('all')
    setQuery('')
    setKind('all')
  }
  return (
    <section className="cms-area" aria-label={pricing ? 'Offers' : 'Content manager'}>
      <div className="cms-head">
        <div>
          <p className="cms-summary">
            <Globe2 size={17} />
            <span>
              <b>{all.filter((item) => item.published).length}</b> live
            </span>
            <span>
              <b>{all.filter((item) => status(item) !== 'Published').length}</b> with drafts
            </span>
            <span>{pricing ? 'Illustrative prices in FCFA' : 'English & French'}</span>
          </p>
        </div>
        <div className="cms-actions">
          {pricing ? (
            <>
              <button
                type="button"
                className="cms-button cms-primary"
                onClick={() => go('offers', 'new-offer')}
              >
                <Plus size={17} />
                {readCopy(keyFor(member, 'new-offer')) ? 'Resume offer' : 'New offer'}
              </button>
              <a href="/en/pricing/" target="_blank" rel="noreferrer" className="cms-button">
                <ExternalLink size={16} /> View offers
              </a>
            </>
          ) : (
            <>
              <button type="button" className="cms-button" onClick={() => go('cms', 'new-work')}>
                <FolderPlus size={17} />{' '}
                {readCopy(keyFor(member, 'new-work')) ? 'Resume showcase' : 'New showcase'}
              </button>
              <button
                type="button"
                className="cms-button cms-primary"
                onClick={() => go('cms', 'new-article')}
              >
                <Plus size={18} />{' '}
                {readCopy(keyFor(member, 'new-article')) ? 'Resume article' : 'New article'}
              </button>
            </>
          )}
        </div>
      </div>
      <div className={'cms-panel cms-index' + (gallery ? ' cms-grid-view' : '')}>
        <div className="cms-toolbar">
          <label className="cms-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search both languages"
              placeholder="Search both languages"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {!pricing && (
            <label className="cms-select">
              <select
                aria-label="Content type"
                value={kind}
                onChange={(event) => setKind(event.target.value)}
              >
                <option value="all">All content</option>
                <option value="page">Pages</option>
                <option value="service">Services</option>
                <option value="work">Showcases</option>
                <option value="article">Articles</option>
              </select>
              <ChevronDown size={16} />
            </label>
          )}
          <label className="cms-select">
            <select
              aria-label="Publication status"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="live">Live on site</option>
              <option value="draft">With drafts</option>
            </select>
            <ChevronDown size={16} />
          </label>
          <div className="cms-view" role="group" aria-label="Layout">
            <button
              type="button"
              title="List view"
              aria-label="List view"
              aria-pressed={!gallery}
              onClick={() => setGallery(false)}
            >
              <Rows3 size={17} />
            </button>
            <button
              type="button"
              title="Gallery view"
              aria-label="Gallery view"
              aria-pressed={gallery}
              onClick={() => setGallery(true)}
            >
              <LayoutGrid size={17} />
            </button>
          </div>
        </div>
        <div className="cms-row cms-row-head" aria-hidden="true">
          <span>{pricing ? 'Offer' : 'Title'}</span>
          <span>{pricing ? 'Starting price' : 'Type'}</span>
          <span>Status</span>
          <span>Last edited</span>
          <span></span>
        </div>
        <div className="cms-records">
          {filtered.map((item) => {
            const working = readCopy(keyFor(member, item.id))
            const live = item.published
            return (
              <button
                className="cms-row cms-record"
                type="button"
                key={item.id}
                onClick={() => go(view, item.id)}
              >
                <span className="cms-item">
                  <img src={photo(item.draft.image)} alt="" width="60" height="45" loading="lazy" />
                  <span>
                    <strong>{heading(item.draft)}</strong>
                    <small lang="fr">{item.draft.fr.title.trim() || 'French title pending'}</small>
                    {gallery && <span className="cms-abstract">{item.draft.en.summary}</span>}
                  </span>
                </span>
                <span className="cms-field-type">
                  {pricing ? (
                    <>
                      <strong>{money(item.draft.price)}</strong>
                      {live && live.price !== item.draft.price && (
                        <small>Live · {money(live.price)}</small>
                      )}
                    </>
                  ) : (
                    names[item.kind]
                  )}
                </span>
                <span className="cms-stamp">
                  <span className={'cms-pill ' + (status(item) === 'Published' ? 'cms-live' : '')}>
                    {status(item)}
                  </span>
                  {working && !same(working.content, item.draft) && <small>Unsaved edits</small>}
                </span>
                <time dateTime={item.updated}>{timestamp(item.updated)}</time>
                <PencilLine className="cms-pencil" size={17} />
              </button>
            )
          })}
        </div>
        {filtered.length === 0 ? (
          <div className="cms-empty">
            <Search size={24} />
            <strong>No matching content</strong>
            <button type="button" className="cms-link" onClick={clear}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="cms-count" aria-live="polite">
            {filtered.length} of {all.length} items
          </div>
        )}
      </div>
      <div className="cms-help">
        <Globe2 size={17} />
        <span>
          Published changes appear on the site. Saving a draft keeps the current public version in place.
        </span>
      </div>
    </section>
  )
}

function Editor({
  item,
  kind,
  member,
  go,
  id,
  view,
  update,
}: PanelProps & { item?: Entry; kind: EntryKind }) {
  const key = keyFor(member, id)
  const stored: Content =
    item?.draft ??
    (kind === 'offer'
      ? { ...empty, service: 'identity', icon: 'compass' }
      : kind === 'work'
        ? { ...empty, category: 'identity', icon: 'briefcase' }
        : empty)
  const [initial] = useState(() => readCopy(key))
  const [draft, setDraft] = useState(initial?.content ?? stored)
  const [base, setBase] = useState(initial?.base ?? item?.updated ?? '')
  const [lang, setLang] = useState<Lang>('en')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState(false)
  const [compare, setCompare] = useState(false)
  const [askHide, setAskHide] = useState(false)
  const [askDiscard, setAskDiscard] = useState(false)
  const [restore, setRestore] = useState<Content | null>(null)
  const [expanded, setExpanded] = useState(false)
  const form = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLElement>(null)
  const changed = !same(stored, draft)
  const stale = base !== (item?.updated ?? '') && changed && !saving
  const live = item?.published
  const copy = draft[lang]
  const canHide = ['article', 'work', 'offer'].includes(kind)
  const linked = ['article', 'work', 'offer'].includes(kind)
  const bodyTitle =
    kind === 'offer'
      ? 'Included items, one per line'
      : kind === 'article'
        ? 'Article text'
        : kind === 'work'
          ? 'Project details'
          : 'Body text'
  const liveDraft = !!live && same(live, draft) && !changed
  const title =
    kind === 'home'
      ? 'Homepage'
      : kind === 'story'
        ? 'Our story'
        : item
          ? 'Edit ' + names[kind].toLowerCase()
          : 'New ' + names[kind].toLowerCase()
  const change = (value: Content, revision = base) => {
    setError('')
    setRestore(null)
    setDraft(value)
    setCompare(false)
    setStorageError(!remember(key, same(value, stored) ? null : { base: revision, content: value }))
  }
  const edit = (field: keyof Copy, value: string) =>
    change({ ...draft, [lang]: { ...copy, [field]: value } })
  const discard = () => {
    setBase(item?.updated ?? '')
    change(stored)
    setAskDiscard(false)
  }
  const warn = (message: string, field: string, language?: Lang) => {
    if (language) setLang(language)
    setError(message)
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLElement>('[name="' + field + '"]')?.focus(),
    )
  }
  async function save(action: 'draft' | 'publish' | 'hide') {
    if (saving || stale) return
    setError('')
    if (action === 'publish') {
      for (const locale of languages) {
        for (const field of ['title', 'summary', 'body'] as const) {
          if (field === 'body' && !['article', 'offer', 'work'].includes(kind)) continue
          if (!draft[locale][field].trim())
            return warn(
              'Complete the ' +
                languageNames[locale] +
                ' ' +
                (field === 'body' ? bodyTitle.toLowerCase() : field) +
                ' before publishing.',
              field,
              locale,
            )
        }
      }
      if (kind === 'offer' && (!Number.isSafeInteger(draft.price) || draft.price < 1))
        return warn('Enter a starting fee in whole FCFA.', 'price')
    }
    if (
      action === 'draft' &&
      !Object.values(draft.en).some((x) => x.trim()) &&
      !Object.values(draft.fr).some((x) => x.trim())
    )
      return warn('Write a title, summary or description first.', 'title')
    const updated = now()
    const entryId = item?.id ?? kind + '-' + uid()
    const history = item?.history ?? []
    const archive = !!live && (action === 'hide' || (action === 'publish' && !same(live, draft)))
    const entry: Entry = {
      id: entryId,
      kind,
      updated,
      draft,
      // A saved draft must not move an unchanged article to the top of the public journal.
      publishedAt:
        action === 'publish'
          ? updated
          : action === 'draft' && live
            ? (item?.publishedAt ?? item?.updated)
            : undefined,
      history: archive ? [{ at: updated, content: live }, ...history].slice(0, 8) : history,
      published: action === 'publish' ? draft : action === 'hide' ? null : (live ?? null),
    }
    const outcome =
      action === 'draft' ? 'Draft saved' : action === 'publish' ? 'Published' : 'Unpublished'
    setSaving(true)
    setAskHide(false)
    setRestore(null)
    try {
      const ok = await update(
        (state) => {
          const idx = state.entries.findIndex((row) => row.id === entryId)
          if (idx < 0) state.entries.unshift(entry)
          else state.entries[idx] = entry
        },
        outcome + ' · ' + heading(draft),
      )
      if (ok) {
        remember(key, null)
        setBase(updated)
        setCompare(false)
        if (!item) go(view, entryId)
      } else setError('This change could not be saved. Your editing copy is still available.')
    } catch {
      setError('The save did not finish. Keep this page open and try again.')
    } finally {
      setSaving(false)
    }
  }
  const selected = compare && live ? live : draft
  const text = selected[lang]
  return (
    <section className="cms-area cms-editor">
      <div className="cms-breadcrumb">
        <button type="button" className="cms-link" disabled={saving} onClick={() => go(view)}>
          {view === 'offers' ? 'Offers & pricing' : 'Website content'}
        </button>
        <span>/</span>
        <span>{names[kind]}</span>
      </div>
      <div className="cms-head">
        <div>
          <h2>{title}</h2>
          <div className="cms-actions">
            {item && (
              <span className={'cms-pill ' + (status(item) === 'Published' ? 'cms-live' : '')}>
                {status(item)}
              </span>
            )}
            <span className="cms-note">
              {changed ? 'Unsaved changes' : item ? 'Saved ' + timestamp(item.updated) : 'Unpublished'}
            </span>
          </div>
        </div>
        <div className="cms-actions">
          {live && item && (
            <a href={urlFor(item, lang)} target="_blank" rel="noreferrer" className="cms-button">
              <ExternalLink size={16} /> View live
            </a>
          )}
          <button
            type="button"
            className="cms-button cms-mobile-preview"
            onClick={() => preview.current?.scrollIntoView({ block: 'start' })}
          >
            <Eye size={16} /> Preview
          </button>
        </div>
      </div>
      <div className="cms-editor-grid">
        <div className="cms-edit-body" ref={form}>
          <fieldset disabled={saving} className="cms-panel cms-section">
            <div className="cms-languages" role="group" aria-label="Editing language">
              {languages.map((locale) => (
                <button
                  type="button"
                  key={locale}
                  aria-pressed={lang === locale}
                  onClick={() => setLang(locale)}
                >
                  {languageNames[locale]}
                </button>
              ))}
            </div>
            <label>
              Title
              <input
                lang={lang}
                name="title"
                value={copy.title}
                onChange={(ev) => edit('title', ev.target.value)}
                placeholder={lang === 'en' ? 'Write a title' : 'Saisir un titre'}
              />
            </label>
            <label>
              Summary
              <textarea
                lang={lang}
                name="summary"
                rows={3}
                value={copy.summary}
                onChange={(ev) => edit('summary', ev.target.value)}
                placeholder={lang === 'en' ? 'Introduce the subject' : 'Présenter le sujet'}
              />
            </label>
            {kind === 'home' && (
              <fieldset className="ew-hero-options">
                <legend>Homepage hero</legend>
                <label>
                  Presentation
                  <select
                    value={draft.heroStyle ?? 'film'}
                    onChange={(e) =>
                      change({ ...draft, heroStyle: e.target.value as Content['heroStyle'] })
                    }
                  >
                    <option value="film">Studio film · full width</option>
                    <option value="gallery">Slideshow · full width</option>
                    <option value="cover">Still image · full width</option>
                    <option value="split">Editorial slideshow · split in light mode</option>
                  </select>
                </label>
                {draft.heroStyle !== 'split' && (
                  <label>
                    Text backdrop · {draft.heroShade ?? 64}%
                    <input
                      type="range"
                      min="30"
                      max="85"
                      value={draft.heroShade ?? 64}
                      onChange={(e) => change({ ...draft, heroShade: +e.target.value })}
                    />
                  </label>
                )}
                {(draft.heroStyle ?? 'film') === 'film' ? (
                  <p>
                    The muted studio film loops automatically. Visitors can pause it. A still frame
                    appears when reduced motion is enabled.
                  </p>
                ) : (
                  <p>
                    Choose the opening photograph under Cover image. The title and introduction appear
                    over the full-width layouts.
                  </p>
                )}
              </fieldset>
            )}
            {kind === 'article' ? (
              <RichEditor
                label="Article text"
                value={copy.body}
                onChange={(body) => edit('body', body)}
                maxLength={18000}
              />
            ) : (
              <label>
                {kind === 'home' ? 'Story caption' : bodyTitle}
                <textarea
                  lang={lang}
                  name="body"
                  rows={5}
                  value={copy.body}
                  onChange={(ev) => edit('body', ev.target.value)}
                />
              </label>
            )}
            {kind === 'offer' && (
              <fieldset className="cms-scope-fields">
                <legend>Client experience</legend>
                <p className="cms-note">
                  Describe this offer on its own. Leave a field blank to omit that section in the
                  selected language.
                </p>
                {scopeFields.map((field) => (
                  <label key={field.key} lang={lang}>
                    <span>
                      <Glyph name={field.icon} size={17} />
                      {field[lang]}
                    </span>
                    <textarea
                      name={field.key}
                      rows={3}
                      maxLength={500}
                      placeholder={field.hint[lang]}
                      value={copy[field.key] ?? ''}
                      onChange={(ev) => edit(field.key, ev.target.value)}
                    />
                  </label>
                ))}
              </fieldset>
            )}
            {['work', 'service'].includes(kind) && (
              <p className="cms-note">
                Separate paragraphs with a blank line. Start each deliverable with a hyphen and a space.
              </p>
            )}
            {kind === 'work' && (
              <label>
                Portfolio category
                <span className="cms-select">
                  <select
                    aria-label="Portfolio category"
                    value={draft.category ?? 'identity'}
                    onChange={(e) =>
                      change({ ...draft, category: e.target.value as Content['category'] })
                    }
                  >
                    <option value="identity">Brand identity</option>
                    <option value="website">Websites</option>
                    <option value="technology">Software</option>
                    <option value="environment">Workspaces</option>
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
            )}
            {kind === 'offer' && (
              <label>
                Starting fee in FCFA
                <input
                  type="number"
                  name="price"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={draft.price || ''}
                  onChange={(ev) => change({ ...draft, price: Number(ev.target.value) })}
                />
                <small>Illustrative amount, shared across languages.</small>
              </label>
            )}
            {linked && (
              <label>
                Related service
                <span className="cms-select">
                  <select
                    aria-label="Related service"
                    value={draft.service}
                    onChange={(ev) => change({ ...draft, service: ev.target.value as Service })}
                  >
                    {Object.entries(serviceNames)
                      .filter(([id]) => kind !== 'offer' || id !== 'unsure')
                      .map(([value, name]) => (
                        <option value={value} key={value}>
                          {name}
                        </option>
                      ))}
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
            )}
            {kind === 'work' && (
              <p className="cms-note">
                Use a fictional design study. Leave out client names and identifying details.
              </p>
            )}
            <details className="cms-symbols">
              <summary>
                <Glyph name={draft.icon} size={22} />
                Content icon <strong>{draft.icon ?? 'layers'}</strong>
                <ChevronDown size={16} />
              </summary>
              <div role="group" aria-label="Select an icon">
                {Object.keys(icons).map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={'Use icon ' + name}
                    title={name}
                    aria-pressed={draft.icon === name}
                    onClick={() => change({ ...draft, icon: name })}
                  >
                    <Glyph name={name} size={20} />
                  </button>
                ))}
              </div>
            </details>
            <div className="cms-cover-label">
              <Images size={17} /> Cover image
            </div>
            <div className="cms-pictures" role="group" aria-label="Choose a cover image">
              {Object.entries(photos).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={draft.image === value}
                  onClick={() => change({ ...draft, image: value })}
                >
                  <img src={photo(value)} alt="" />
                  {draft.image === value && <Check size={18} />}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {!!item?.history.length && (
            <details className="cms-panel cms-history">
              <summary>
                <History size={17} /> Previous versions ({item.history.length})<ChevronDown size={17} />
              </summary>
              <p className="cms-note">
                Restoring brings a past publication into the editor. Publish to replace the live version.
              </p>
              {item.history.map(({ at, content }) => (
                <div key={at}>
                  <span>
                    <strong>{heading(content)}</strong>
                    <small>Replaced {timestamp(at)}</small>
                  </span>
                  <button
                    className="cms-button"
                    type="button"
                    disabled={saving || stale}
                    onClick={() => {
                      if (changed) {
                        setRestore(content)
                      } else {
                        change(content)
                        form.current?.scrollIntoView({ block: 'start' })
                      }
                    }}
                  >
                    <RotateCcw size={15} /> Restore
                  </button>
                </div>
              ))}
              {restore && (
                <div>
                  <p>Replace unsaved edits with this version?</p>
                  <button type="button" className="cms-button" onClick={() => setRestore(null)}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="cms-button cms-danger"
                    disabled={stale || saving}
                    onClick={() => {
                      change(restore)
                      form.current?.scrollIntoView({ block: 'start' })
                    }}
                  >
                    Replace edits
                  </button>
                </div>
              )}
            </details>
          )}
          {live && canHide && (
            <div className="cms-panel cms-unpublish">
              {!askHide ? (
                <button
                  type="button"
                  className="cms-link"
                  disabled={stale || saving}
                  onClick={() => setAskHide(true)}
                >
                  Unpublish {names[kind].toLowerCase()}
                </button>
              ) : (
                <>
                  <p>
                    Remove this {names[kind].toLowerCase()} from the site and keep your edits as a draft?
                  </p>
                  <div className="cms-actions">
                    <button type="button" className="cms-button" onClick={() => setAskHide(false)}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving || stale}
                      className="cms-button cms-danger"
                      onClick={() => save('hide')}
                    >
                      Confirm unpublish
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        <aside className="cms-panel cms-preview" ref={preview} aria-label="Content preview">
          <div className="cms-preview-heading">
            <strong>
              <Eye size={17} /> Preview · {lang.toUpperCase()}
            </strong>
            {live && (
              <div className="cms-versions" role="group" aria-label="Preview source">
                <button type="button" aria-pressed={!compare} onClick={() => setCompare(false)}>
                  Draft
                </button>
                <button type="button" aria-pressed={compare} onClick={() => setCompare(true)}>
                  Live
                </button>
              </div>
            )}
          </div>
          <div className={'cms-sheet' + (kind === 'offer' ? ' cms-offer-sheet' : '')}>
            {kind === 'home' ? (
              <div
                className="ew-hero-proof"
                data-layout={selected.heroStyle ?? 'film'}
                style={{ '--shade': (selected.heroShade ?? 64) / 100 } as React.CSSProperties}
              >
                {(selected.heroStyle ?? 'film') === 'film' ? (
                  <video
                    aria-label="Studio film preview"
                    muted
                    playsInline
                    loop
                    controls
                    preload="none"
                    poster="/images/elcomware-film.webp"
                  >
                    <source src="/images/elcomware.mp4" type="video/mp4" />
                    <source src="/images/elcomware.webm" type="video/webm" />
                  </video>
                ) : (
                  <img src={photo(selected.image)} alt="" />
                )}
                <strong>{text.title}</strong>
              </div>
            ) : (
              <img src={photo(selected.image)} alt="" />
            )}
            <article lang={lang}>
              <Glyph name={selected.icon} size={24} className="cms-sample-glyph" />
              <h3>{text.title || (lang === 'en' ? 'Untitled' : 'Sans titre')}</h3>
              <p>{text.summary}</p>
              {kind === 'offer' ? (
                <>
                  <dl className="cms-scope-preview">
                    {scopeFields.map(
                      (field) =>
                        text[field.key]?.trim() && (
                          <div key={field.key}>
                            <dt>
                              <Glyph name={field.icon} size={17} />
                              {field[lang]}
                            </dt>
                            <dd>{text[field.key]}</dd>
                          </div>
                        ),
                    )}
                  </dl>
                  {text.body.trim() && (
                    <details
                      className="cms-inclusions"
                      open={!scopeFields.some(({ key }) => text[key]?.trim())}
                    >
                      <summary>
                        {lang === 'en' ? 'Full list of inclusions' : 'Détail des éléments inclus'}
                      </summary>
                      <ul>
                        {text.body
                          .split('\n')
                          .filter((line) => line.trim())
                          .map((value, i) => (
                            <li key={i}>{value}</li>
                          ))}
                      </ul>
                    </details>
                  )}
                  {selected.price > 0 && (
                    <strong className="cms-fee">
                      {lang === 'en' ? 'Example starting price · ' : 'Tarif de départ indicatif · '}
                      {money(selected.price)}
                    </strong>
                  )}
                </>
              ) : kind === 'article' ? (
                <div className={expanded || text.body.length <= 230 ? '' : 'cms-collapsed'}>
                  <RichText value={text.body} />
                </div>
              ) : (
                <p className={expanded || text.body.length <= 230 ? '' : 'cms-collapsed'}>{text.body}</p>
              )}
            </article>
            {kind !== 'offer' && text.body.length > 230 && (
              <button type="button" className="cms-link" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show less' : 'Read full text'}
              </button>
            )}
          </div>
          <button
            type="button"
            className="cms-link cms-mobile-preview"
            onClick={() => form.current?.scrollIntoView({ block: 'start' })}
          >
            <FilePenLine size={16} /> Back to editing
          </button>
        </aside>
      </div>
      <div className="cms-panel cms-savebar">
        {stale && (
          <div className="cms-alert" role="alert">
            The saved version changed while you were editing.{' '}
            <button type="button" className="cms-link" onClick={discard}>
              Load saved version
            </button>{' '}
            or{' '}
            <button
              type="button"
              className="cms-link"
              onClick={() => {
                setBase(item?.updated ?? '')
                change(draft, item?.updated ?? '')
              }}
            >
              Keep my edits
            </button>
            .
          </div>
        )}
        {storageError && (
          <div className="cms-alert" role="alert">
            This tab cannot store edits. Save before leaving this page.
          </div>
        )}
        {error && (
          <div className="cms-alert" role="alert">
            {error}
          </div>
        )}
        {askDiscard && changed ? (
          <div className="cms-actions">
            <span>Discard unsaved changes?</span>
            <button type="button" className="cms-button" onClick={() => setAskDiscard(false)}>
              Cancel
            </button>
            <button type="button" className="cms-button cms-danger" onClick={discard}>
              Discard edits
            </button>
          </div>
        ) : (
          <div className="cms-save-actions">
            {changed ? (
              <button
                type="button"
                disabled={saving}
                className="cms-link"
                onClick={() => setAskDiscard(true)}
              >
                <Undo2 size={16} /> Discard edits
              </button>
            ) : (
              <span className="cms-note cms-save-status">
                {saving ? <Clock3 size={16} /> : <BookOpenText size={16} />}
                {saving ? 'Saving…' : 'English & French'}
              </span>
            )}
            <div className="cms-actions">
              <button
                type="button"
                className="cms-button"
                disabled={saving || !changed || stale}
                onClick={() => save('draft')}
              >
                <Save size={16} /> Save draft
              </button>
              <button
                type="button"
                className="cms-button cms-primary"
                disabled={saving || liveDraft || stale}
                onClick={() => save('publish')}
              >
                <Globe2 size={16} /> Publish
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
