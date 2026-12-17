import { HelpTip } from './HelpTip'
import { useState, type SubmitEvent, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Globe2,
  Languages,
  Plus,
  Save,
  Upload,
  Hash,
  Coins,
  Text,
  Undo2,
  Search,
  X,
} from 'lucide-react'
import { listIssue, localeIssue } from '../../scripts/valid-locales.mjs'
import {
  defaultLocales,
  localeFormats,
  regionalDefaults,
  phraseKey,
  publicPath,
  type LocaleConfig,
} from '../site/localeConfig'
import { arabic } from '../site/arabic'
import { defaultMenus } from '../site/menus'
import type { PanelProps, State } from './model'
import './locales.css'

const tabs = [
  ['Language', Globe2],
  ['Numbers', Hash],
  ['Currency', Coins],
  ['Calendar', Clock3],
  ['Translations', Languages],
] as const
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const decimalSeparators = [
  ['', 'Use locale'],
  ['.', 'Dot (.)'],
  [',', 'Comma (,)'],
  ['٫', 'Arabic decimal (٫)'],
]
const groupSeparators = [
  ...decimalSeparators.slice(0, 3),
  ['\u00a0', 'Space'],
  ['\u202f', 'Narrow space'],
  ['’', 'Apostrophe (’)'],
  ['٬', 'Arabic grouping (٬)'],
]
const numeralLabels: Record<string, string> = {
  latn: 'Western',
  arab: 'Arabic–Indic',
  arabext: 'Eastern Arabic–Indic',
  deva: 'Devanagari',
  beng: 'Bengali',
  thai: 'Thai',
}
const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' })
const calendarNames = new Intl.DisplayNames(['en'], { type: 'calendar' })
const currencies = Intl.supportedValuesOf('currency')
const zones = [...new Set(['UTC', 'Africa/Lome', ...Intl.supportedValuesOf('timeZone')])]
const calendars = Intl.supportedValuesOf('calendar')
const numerals = Intl.supportedValuesOf('numberingSystem').map((n) => [
  n,
  (numeralLabels[n] || n) + ' · ' + new Intl.NumberFormat('en', { numberingSystem: n }).format(123),
])
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const isBase = (c: LocaleConfig) => ['en', 'fr'].includes(c.id)
const names = (v: string[]) => v.map((x) => [x, x])
type Change = (values: Partial<LocaleConfig>) => void

function Field({
  label,
  children,
  wide = false,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <label className={wide ? 'lc-wide' : ''}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function Choice({
  label,
  value,
  options,
  onSelect,
  wide = false,
}: {
  label: string
  value: string
  options: string[][]
  onSelect: (v: string) => void
  wide?: boolean
}) {
  return (
    <Field label={label} wide={wide}>
      <select value={value} onChange={(e) => onSelect(e.target.value)} aria-label={label}>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </Field>
  )
}

function Digits({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (n: number) => void
}) {
  return (
    <Choice
      label={label}
      options={names(Array.from({ length: 9 }, (_, i) => String(i)))}
      value={String(value)}
      onSelect={(v) => change(+v)}
    />
  )
}

function sampleCopy(state: State, c: LocaleConfig) {
  const language = c.source
  const phrases = new Set<string>()
  function collect(v: string | undefined) {
    if (v?.trim()) for (const part of v.split(/\n+/)) if (part.trim()) phrases.add(phraseKey(part))
  }
  const menu = state.menus?.published ?? defaultMenus
  for (const group of [...menu.header, ...menu.footer]) {
    collect(group[language])
    for (const section of group.columns) {
      collect(section[language])
      for (const link of section.links) {
        collect(link[language])
        collect(link.desc?.[language])
      }
    }
  }
  collect(menu.tagline[language])
  collect(menu.cta[language])
  collect(menu.cta.desc?.[language])
  for (const item of state.pages?.published.items ?? []) {
    collect(item.title[language])
    for (const block of item.blocks) Object.values(block[language]).forEach(collect)
  }
  for (const e of state.entries) {
    if (e.published) Object.values(e.published[language]).forEach(collect)
  }
  if (language === 'en') Object.keys(arabic).forEach(collect)
  Object.keys(c.dictionary).forEach(collect)
  return [...phrases]
}

function Translations({ state, c, patch }: { state: State; c: LocaleConfig; patch: Change }) {
  const [q, query] = useState('')
  const [page, move] = useState(0)
  const [source, setSource] = useState('')
  const [value, setValue] = useState('')
  const builtin = c.source === 'en' && c.tag.split('-')[0] === 'ar' ? arabic : {}
  const translate = (s: string) =>
    Object.hasOwn(c.dictionary, s) ? c.dictionary[s] : Object.hasOwn(builtin, s) ? builtin[s] : ''
  const all = sampleCopy(state, c)
  const matches = all.filter((key) =>
    (key + ' ' + translate(key)).toLowerCase().includes(q.trim().toLowerCase()),
  )
  const size = 6
  const index = Math.max(0, Math.min(page, Math.ceil(matches.length / size) - 1))
  const set = (key: string, v: string) => {
    const dictionary = { ...c.dictionary, [key]: v }
    if (!v) delete dictionary[key]
    patch({ dictionary })
  }
  function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const key = phraseKey(source)
    if (!key || !value.trim()) return
    set(key, value.trim())
    query(key)
    move(0)
    setSource('')
    setValue('')
  }
  return (
    <div className="lc-trans">
      <details className="lc-new-phrase">
        <summary>
          <Plus size={16} /> Add a phrase
        </summary>
        <form onSubmit={add} className="lc-form">
          <Field label="Original phrase">
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
              required
              maxLength={6000}
            />
          </Field>
          <Field label="Local wording">
            <textarea
              dir={c.dir}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              maxLength={6000}
            />
          </Field>
          <button className="lc-outline" disabled={!source.trim() || !value.trim()}>
            Apply phrase
          </button>
        </form>
      </details>
      <div className="lc-search">
        <Search size={16} />
        <input
          aria-label="Search phrases"
          type="search"
          placeholder="Search site phrases"
          value={q}
          onChange={(e) => {
            query(e.target.value)
            move(0)
          }}
        />
      </div>
      <div className="lc-listmeta">
        <span>{matches.length} phrases</span>
        <span>{Object.keys(c.dictionary).length} custom translations</span>
      </div>
      {matches.slice(index * size, index * size + size).map((key) => (
        <div className="lc-phrase" key={key}>
          <label>
            <span>{key}</span>
            <textarea
              dir={c.dir}
              value={translate(key)}
              placeholder={c.label}
              rows={key.length > 100 ? 4 : 2}
              maxLength={6000}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
          {Object.hasOwn(c.dictionary, key) && (
            <button type="button" onClick={() => set(key, '')}>
              <Undo2 size={14} /> Restore original
            </button>
          )}
        </div>
      ))}
      {!matches.length && <p>No phrases found. Use Add a phrase to supply the exact text.</p>}
      {matches.length > size && (
        <div className="lc-controls">
          <button className="lc-outline" disabled={index === 0} onClick={() => move(index - 1)}>
            Previous
          </button>
          <span>
            {index + 1} / {Math.ceil(matches.length / size)}
          </span>
          <button
            className="lc-outline"
            disabled={(index + 1) * size >= matches.length}
            onClick={() => move(index + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}

function Preview({ c, published }: { c: LocaleConfig; published?: LocaleConfig }) {
  const error = localeIssue(c)
  const sample = !error ? localeFormats(c) : null
  const today = '2026-12-16T13:30:00Z'
  return (
    <aside className="lc-preview">
      <div className="lc-card">
        <div className="lc-cardtop">
          <h2>
            <Text size={17} /> Live preview
          </h2>
          <span>{c.dir.toUpperCase()}</span>
        </div>
        {sample ? (
          <div className="lc-sample">
            <p>Example estimate</p>
            <strong dir={c.dir} lang={c.tag}>
              {sample.money(850000)}
            </strong>
            <dl>
              {[
                ['Number', sample.number(1234567.891)],
                ['Percentage', sample.percent(0.37256)],
                ['Date', sample.date(today)],
                ['Time', sample.time(today)],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd dir={c.dir} lang={c.tag}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p>Week order</p>
            <div className="lc-week" dir={c.dir} lang={c.tag}>
              {sample.week.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="lc-code" dir={c.dir} lang={c.tag}>
              {c.label}
            </div>
          </div>
        ) : (
          <p className="lc-problem">
            <CircleAlert size={16} />
            {error}
          </p>
        )}
      </div>
      {published?.enabled ? (
        <a className="lc-open" href={publicPath(published)} target="_blank" rel="noreferrer">
          View published site <ArrowUpRight size={16} />
        </a>
      ) : (
        <p>The language link appears once this locale is enabled and published.</p>
      )}
    </aside>
  )
}

function Settings({
  state,
  c,
  patch,
  tab,
}: {
  state: State
  c: LocaleConfig
  patch: Change
  tab: number
}) {
  if (tab === 4) return <Translations key={c.id + c.source} state={state} c={c} patch={patch} />
  if (tab === 3)
    return (
      <div className="lc-form">
        <Choice
          label="Calendar system"
          options={calendars.map((key) => [key, calendarNames.of(key) ?? key])}
          value={c.calendar}
          onSelect={(calendar) => patch({ calendar })}
        />
        <Choice
          label="Date format"
          options={names(['short', 'medium', 'long', 'full'])}
          value={c.dateStyle}
          onSelect={(dateStyle) => patch({ dateStyle: dateStyle as LocaleConfig['dateStyle'] })}
        />
        <Choice
          label="First day of week"
          options={days.map((d, i) => [String(i + 1), d])}
          value={String(c.firstDay)}
          onSelect={(v) => patch({ firstDay: +v })}
        />
        <Choice
          label="Time format"
          options={[
            ['h12', '12 hours'],
            ['h23', '24 hours'],
          ]}
          value={c.hourCycle}
          onSelect={(hourCycle) => patch({ hourCycle: hourCycle as LocaleConfig['hourCycle'] })}
        />
        <Choice
          label="Time zone"
          options={names(zones)}
          value={c.zone}
          onSelect={(zone) => patch({ zone })}
          wide
        />
      </div>
    )
  if (tab === 2)
    return (
      <div className="lc-form">
        <Choice
          label="Display currency"
          wide
          options={currencies.map((key) => [key, key + ' · ' + currencyNames.of(key)])}
          value={c.currency}
          onSelect={(currency) =>
            patch({
              currency,
              currencyDigits: new Intl.NumberFormat('en', {
                style: 'currency',
                currency,
              }).resolvedOptions().minimumFractionDigits,
              rate: currency === 'XOF' ? 1 : 0,
            })
          }
        />
        <Choice
          label="Currency label"
          value={c.currencyDisplay}
          options={[
            ['symbol', 'Symbol'],
            ['narrowSymbol', 'Short symbol'],
            ['code', 'Currency code'],
            ['name', 'Full name'],
          ]}
          onSelect={(value) => patch({ currencyDisplay: value as LocaleConfig['currencyDisplay'] })}
        />
        <Digits
          label="Currency decimals"
          value={c.currencyDigits}
          change={(currencyDigits) => patch({ currencyDigits })}
        />
        <Field wide label={c.currency + ' per 1 XOF'}>
          <input
            key={c.currency}
            type="number"
            step="any"
            min="0"
            disabled={c.currency === 'XOF'}
            defaultValue={c.rate || ''}
            placeholder="Enter a rate"
            onChange={(e) => patch({ rate: Number(e.target.value) })}
          />
        </Field>
        <p className="lc-wide">Check the exchange rate manually before publishing.</p>
      </div>
    )
  if (tab === 1)
    return (
      <div className="lc-form">
        <Choice
          label="Numerals"
          options={numerals}
          value={c.numbering}
          onSelect={(numbering) => patch({ numbering })}
        />
        <Choice
          label="Digit grouping"
          options={[
            ['yes', 'On'],
            ['no', 'Off'],
          ]}
          value={c.grouping ? 'yes' : 'no'}
          onSelect={(v) => patch({ grouping: v === 'yes' })}
        />
        <Choice
          label="Decimal separator"
          options={decimalSeparators}
          value={c.decimal}
          onSelect={(decimal) => patch({ decimal })}
        />
        <Choice
          label="Grouping separator"
          options={groupSeparators}
          value={c.group}
          onSelect={(group) => patch({ group })}
        />
        <Digits
          label="Minimum fraction digits"
          value={c.minimum}
          change={(minimum) => patch({ minimum })}
        />
        <Digits
          label="Maximum fraction digits"
          value={c.maximum}
          change={(maximum) => patch({ maximum })}
        />
        <Digits label="Percentage decimals" value={c.percent} change={(percent) => patch({ percent })} />
      </div>
    )
  return (
    <div className="lc-form">
      <Field label="Display name">
        <input
          value={c.label}
          dir="auto"
          maxLength={60}
          onChange={(e) => patch({ label: e.target.value })}
        />
      </Field>
      <Field label="Language tag">
        <input
          value={c.tag}
          maxLength={50}
          placeholder="fr-TG"
          onChange={(e) => patch({ tag: e.target.value })}
        />
      </Field>
      <Choice
        label="Text direction"
        options={[
          ['ltr', 'Left to right'],
          ['rtl', 'Right to left'],
        ]}
        value={c.dir}
        onSelect={(dir) => patch({ dir: dir === 'rtl' ? 'rtl' : 'ltr' })}
      />
      <Field label="Content fallback">
        <select
          disabled={isBase(c)}
          value={c.source}
          onChange={(e) => patch({ source: e.target.value === 'fr' ? 'fr' : 'en' })}
        >
          <option value="en">English</option>
          <option value="fr">French</option>
        </select>
      </Field>
      <label className="lc-wide lc-visibility">
        <input
          type="checkbox"
          checked={c.enabled}
          onChange={(e) => patch({ enabled: e.target.checked })}
        />
        <span>Show in language menu</span>
      </label>

      <code className="lc-wide">{publicPath(c)}</code>
    </div>
  )
}

export function Locales({ state, update }: PanelProps) {
  const saved = state.locales?.draft ?? defaultLocales
  const published = state.locales?.published ?? defaultLocales
  const [version, setVersion] = useState(saved)
  const [list, setList] = useState(saved)
  const [current, select] = useState(list[0].id)
  const [tab, switchTab] = useState(0)
  const [adding, show] = useState(false)
  const [code, setCode] = useState('')
  const [feedback, warn] = useState('')
  const [busy, setBusy] = useState(false)
  const c = list.find((l) => l.id === current) ?? list[0]
  const changed = !same(list, saved)
  const live = same(list, published)
  const stale = !same(saved, version)
  const issue = listIssue(list)
  const invalid = list.find((l) => localeIssue(l))
  const patch: Change = (edit) => setList(list.map((l) => (l.id === c.id ? { ...l, ...edit } : l)))

  async function save(publish: boolean) {
    if (busy || stale || issue) return
    setBusy(true)
    const ok = await update(
      (s) => {
        s.locales = { draft: list, published: publish ? list : published }
      },
      publish ? 'Published website locales' : 'Saved locale draft',
    )
    if (ok) setVersion(list)
    setBusy(false)
  }
  function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      const next = regionalDefaults(code)
      if (list.some((l) => l.id === next.id || l.tag.toLowerCase() === next.tag.toLowerCase())) {
        warn('This language is already listed. Add a region for another variant.')
        return
      }
      const problem = localeIssue(next)
      if (problem) {
        warn(problem)
        return
      }
      setList([...list, next])
      select(next.id)
      switchTab(0)
      show(false)
      setCode('')
      warn('')
    } catch {
      warn('Use a valid language tag such as pt-BR or es-MX.')
    }
  }

  return (
    <div className="lc">
      <div className="lc-tools">
        <div>
          <span className="lc-state">{published.filter((l) => l.enabled).length} live</span>
          <span>{changed ? 'Unsaved changes' : live ? 'Published' : 'Draft saved'}</span>
        </div>
        <div>
          <button
            className="lc-outline"
            aria-expanded={adding}
            onClick={() => {
              show(!adding)
              warn('')
            }}
          >
            <Plus size={16} /> Add locale
          </button>
          <button
            className="lc-outline"
            disabled={!changed || !!issue || busy || stale}
            onClick={() => save(false)}
          >
            <Save size={16} /> Save draft
          </button>
          <button
            className="ws-action"
            disabled={(live && !changed) || !!issue || busy || stale}
            onClick={() => save(true)}
          >
            <Upload size={16} /> Publish locales
          </button>
        </div>
      </div>
      {adding && (
        <form className="lc-add" onSubmit={add}>
          <Field label="New language tag">
            <input
              autoFocus
              value={code}
              placeholder="pt-BR"
              required
              maxLength={50}
              onChange={(e) => {
                setCode(e.target.value)
                warn('')
              }}
            />
          </Field>
          <p>
            Use a language and optional region, such as es-MX, pt-BR or en-US. You can customise the
            defaults before publishing.
          </p>
          <button className="ws-action">Create locale</button>
          <button
            className="lc-outline"
            type="button"
            aria-label="Cancel new locale"
            onClick={() => show(false)}
          >
            <X size={16} />
          </button>
          {feedback && (
            <p className="lc-problem lc-wide" role="alert">
              {feedback}
            </p>
          )}
        </form>
      )}
      {stale && (
        <p className="lc-problem" role="alert">
          Another session saved a locale draft.{' '}
          <button
            onClick={() => {
              setList(saved)
              setVersion(saved)
              select(saved[0].id)
            }}
          >
            Load saved languages and discard local edits
          </button>
        </p>
      )}
      {issue && (
        <p className="lc-problem" role="alert">
          <CircleAlert size={16} />
          {invalid?.label} {issue}
        </p>
      )}
      <div className="lc-grid">
        <aside className="lc-langs lc-card">
          <div className="lc-cardtop">
            <h2>Languages</h2>
            <span>{list.length}</span>
          </div>
          <div className="lc-rows" role="group" aria-label="Languages">
            {list.map((l) => (
              <button
                key={l.id}
                aria-pressed={c.id === l.id}
                onClick={() => {
                  select(l.id)
                  switchTab(0)
                }}
              >
                <span>
                  <strong dir="auto">{l.label || l.id}</strong>
                  <small>
                    {l.tag} ·{' '}
                    {!l.enabled ? 'Hidden' : published.some((p) => same(p, l)) ? 'Live' : 'Draft'}
                  </small>
                </span>
                {l.id === c.id ? <Check size={16} /> : <ChevronRight size={15} />}
              </button>
            ))}
          </div>
        </aside>
        <section className="lc-card lc-fields">
          <div className="lc-options">
            <div className="lc-cardtop">
              <h2>
                <Globe2 size={17} />
                <bdi>{c.label || c.id}</bdi>
              </h2>
              <span>
                {c.tag}{' '}
                <HelpTip label={tabs[tab][0] + ' settings'}>
                  {
                    [
                      'The language tag sets regional formatting. Use Translations to customise wording. Your link stays the same when you update regional preferences.',
                      'Separators apply to numbers, percentages and currency. Set the number of decimal places for each format independently.',
                      'Calculations use West African CFA francs (XOF). Other currencies show an estimate alongside the original amount.',
                      'Changing the time zone affects timestamps. Delivery dates stay on the same calendar day.',
                      'Use the exact wording from the ' +
                        (c.source === 'en' ? 'English' : 'French') +
                        ' site. Changes apply wherever that phrase occurs. Untranslated text uses the source language.',
                    ][tab]
                  }
                </HelpTip>
              </span>
            </div>
            <div className="lc-tabs" role="group" aria-label="Locale settings">
              {tabs.map(([name, Icon], i) => (
                <button key={name} aria-pressed={tab === i} onClick={() => switchTab(i)}>
                  <Icon size={15} />
                  {name}
                </button>
              ))}
            </div>
          </div>
          <Settings key={c.id} c={c} state={state} tab={tab} patch={patch} />
        </section>
        <Preview c={c} published={published.find((l) => l.id === c.id)} />
      </div>
    </div>
  )
}
