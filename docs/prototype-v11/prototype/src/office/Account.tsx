import { useEffect, useState, useRef } from 'react'
import {
  ChevronDown,
  ShieldCheck,
  UserRound,
  Settings2,
  Globe2,
  Monitor,
  Camera,
  Check,
  LogOut,
  Sun,
  Moon,
  KeyRound,
} from 'lucide-react'
import type { Member } from './model'
import './account.css'
const regions = {
  'en-GB': 'English (UK)',
  'en-US': 'English (US)',
  'fr-TG': 'Français (Togo)',
  'fr-FR': 'Français (France)',
  'pt-PT': 'Português',
  'ar-EG': 'العربية',
}
const tabs = [
  ['profile', 'Profile', UserRound],
  ['preferences', 'Preferences', Settings2],
  ['security', 'Security', ShieldCheck],
  ['sessions', 'Sessions', Monitor],
] as const
const zones = Array.from(new Set(['Africa/Lome', 'UTC', ...Intl.supportedValuesOf('timeZone')]))
const defaults = {
  name: '',
  bio: '',
  location: '',
  phone: '',
  photo: '',
  badge: 'on',
  theme: 'light',
  zone: 'Africa/Lome',
  time: '24',
  locale: 'en-GB',
}
type Profile = typeof defaults
type Info = { profile: Profile; enabled: boolean; recovery: boolean; revision: number; expires: number }
export function useAccount(token: string, active: boolean) {
  const [data, set] = useState<Info>(),
    [error, fail] = useState(''),
    [pending, wait] = useState(false)
  async function request(body?: object) {
    const r = await fetch('/api/account', {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Workspace-Session': token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
    const x = await r.json()
    if (!r.ok) throw Error(x.error || 'Unable to update account.')
    return x
  }
  function apply(d: Info) {
    const profile = {
      ...defaults,
      ...d.profile,
      theme: d.profile.theme || document.documentElement.dataset.theme || 'light',
    }
    const root = document.documentElement
    root.dataset.theme = profile.theme
    if (d.profile.locale) root.dataset.region = profile.locale
    else delete root.dataset.region
    root.dataset.zone = profile.zone
    root.dataset.clock = profile.time
    set({ ...d, profile })
  }
  useEffect(() => {
    if (!active) return
    let live = true
    request()
      .then((d) => {
        if (live) apply(d)
      })
      .catch(() => {
        if (live) fail('Cannot load your account. Refresh to retry.')
      })
    return () => {
      live = false
      for (const k of ['region', 'zone', 'clock']) delete document.documentElement.dataset[k]
    }
  }, [token, active])
  async function change(action: string, params: object = {}) {
    if (pending || !data) return
    wait(true)
    fail('')
    try {
      const result = await request({ action, revision: data.revision, ...params })
      if (result.profile) apply(result)
      return result
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Please retry.')
    } finally {
      wait(false)
    }
  }
  return { data, change, error, pending }
}
type Account = ReturnType<typeof useAccount>
function Avatar({ name, photo }: { name: string; photo: string }) {
  return (
    <span className="ac-avatar">
      {photo ? (
        <img src={photo} alt="Profile" />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join('')
          .toUpperCase()
      )}
    </span>
  )
}
function Locale({ value, set }: { value: string; set: (v: string) => void }) {
  return (
    <select aria-label="Regional format" value={value} onChange={(e) => set(e.target.value)}>
      {Object.entries(regions).map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  )
}
export function AccountMenu({
  account: a,
  me,
  members,
  switchMember,
  busy,
}: {
  account: Account
  me: Member
  members: Member[]
  switchMember: (id: string) => void
  busy: boolean
}) {
  const [open, toggle] = useState(false)
  const ref = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null)
  const p = a.data?.profile || defaults,
    name = p.name || me.name
  useEffect(() => {
    if (!open) return
    function close(e: Event) {
      if (!ref.current?.contains(e.target as Node)) toggle(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        toggle(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div className="ac-menu" ref={ref}>
      <button
        ref={trigger}
        className="ws-person"
        aria-expanded={open}
        aria-label={'Account menu for ' + name}
        onClick={() => toggle(!open)}
      >
        <Avatar name={name} photo={p.photo} />
        <span className="ws-me">
          {name}
          <small>{me.role}</small>
        </span>
        <ChevronDown size={14} />
      </button>
      <div className="ac-pop" hidden={!open}>
        <strong>{name}</strong>
        <small>{me.role}</small>
        {tabs.map(([key, label, Icon]) => (
          <a key={key} href={'#account/' + key} onClick={() => toggle(false)}>
            <Icon size={16} />
            {label}
          </a>
        ))}
        <fieldset disabled={!a.data || a.pending}>
          <label>
            <Globe2 size={15} /> Locale{' '}
            <Locale value={p.locale} set={(locale) => a.change('save', { profile: { ...p, locale } })} />
          </label>
          <label>
            Theme{' '}
            <select
              value={p.theme}
              onChange={(e) => a.change('save', { profile: { ...p, theme: e.target.value } })}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </fieldset>
        {a.error && open && <small>{a.error}</small>}
        <label>
          Demo role
          <select
            aria-label="View as team member"
            value={me.id}
            disabled={busy}
            onChange={(e) => {
              toggle(false)
              switchMember(e.target.value)
            }}
          >
            {members.map((x) => (
              <option key={x.id} value={x.id}>
                {x.role} · {x.name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => switchMember('')}>
          <LogOut size={15} /> Sign out of workspace
        </button>
      </div>
    </div>
  )
}
export function AccountPage({
  account: a,
  me,
  id,
  logout,
}: {
  account: Account
  me: Member
  id: string
  logout: () => void
}) {
  const tab = tabs.find((t) => t[0] === id) || tabs[0]
  const d = a.data
  const [draft, edit] = useState<Partial<Profile>>({}),
    [status, tell] = useState(''),
    [key, setup] = useState(''),
    [code, input] = useState(''),
    [backup, keep] = useState(''),
    [processing, processPhoto] = useState(false)
  useEffect(() => {
    tell('')
    input('')
  }, [id])
  if (!d) return <p role="status">{a.error || 'Opening your account…'}</p>
  const p = { ...d.profile, ...draft },
    name = p.name.trim() || me.name
  const stamp = (n: number) =>
    new Intl.DateTimeFormat(p.locale, {
      timeZone: p.zone,
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: p.time === '12',
    }).format(n)
  function patch(part: Partial<Profile>) {
    edit((old) => ({ ...old, ...part }))
    tell('')
  }
  async function photo(file?: File) {
    if (!file) return
    processPhoto(true)
    try {
      if (file.size > 5000000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error()
      const image = await createImageBitmap(file),
        size = Math.min(image.width, image.height)
      const c = document.createElement('canvas')
      c.width = c.height = 256
      c.getContext('2d')!.drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        256,
        256,
      )
      image.close()
      patch({ photo: c.toDataURL('image/jpeg', 0.86) })
    } catch {
      tell('Choose a valid JPG, PNG or WebP up to 5 MB.')
    } finally {
      processPhoto(false)
    }
  }
  const busy = a.pending || processing
  return (
    <div className="ac-page">
      <nav aria-label="Account sections" className="suite-tabs ws-view-strip">
        {tabs.map(([k, label, Icon]) => (
          <a key={k} aria-current={tab[0] === k ? 'page' : undefined} href={'#account/' + k}>
            <Icon size={16} />
            {label}
          </a>
        ))}
      </nav>
      <div className="ac-grid">
        <aside>
          <Avatar name={name} photo={p.photo} />
          <div>
            <h2>{name}</h2>
            <p>{me.role}</p>
            <small>
              {me.name} · {me.id.toUpperCase()}
            </small>
          </div>
          <a href="#account/security">
            <ShieldCheck size={17} />
            {d.enabled ? '2FA enabled' : 'Set up 2FA'}
          </a>
        </aside>
        <section>
          {a.error && (
            <p className="ac-error" role="alert">
              {a.error}
            </p>
          )}
          {status && <p role="status">{status}</p>}
          {backup && (
            <div className="ac-note">
              <strong>Save this single-use recovery key now</strong>
              <code>{backup}</code>
              <button onClick={() => keep('')}>I saved my key</button>
            </div>
          )}
          {['profile', 'preferences'].includes(tab[0]) ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (await a.change('save', { profile: { ...p, name: p.name.trim() } })) {
                  edit({})
                  tell('Changes saved.')
                }
              }}
            >
              {tab[0] === 'profile' ? (
                <>
                  <h2>Personal details</h2>
                  <div className="ac-photo">
                    <label>
                      <Camera size={16} /> Change picture
                      <input
                        type="file"
                        aria-label="Profile picture"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy}
                        onChange={(e) => {
                          photo(e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {p.photo && (
                      <button type="button" onClick={() => patch({ photo: '' })}>
                        Remove
                      </button>
                    )}
                    <small>JPG, PNG or WebP · 5 MB max</small>
                  </div>
                  <div className="ac-fields">
                    {(['name', 'location', 'phone'] as const).map((k, i) => (
                      <label key={k}>
                        {['Display name', 'Location', 'Phone'][i]}
                        <input
                          maxLength={80}
                          type={i === 2 ? 'tel' : 'text'}
                          value={p[k]}
                          placeholder={i === 0 ? me.name : ''}
                          onChange={(e) => patch({ [k]: e.target.value })}
                        />
                      </label>
                    ))}
                    <label>
                      Assigned role
                      <input readOnly value={me.role} />
                    </label>
                  </div>
                  <label>
                    About me
                    <textarea
                      rows={4}
                      maxLength={420}
                      value={p.bio}
                      onChange={(e) => patch({ bio: e.target.value })}
                    />
                  </label>
                  <small>Shared demo account. Use sample details and a test picture.</small>
                </>
              ) : (
                <>
                  <h2>Appearance</h2>
                  <div className="ac-photo">
                    {(['light', 'dark'] as const).map((theme, i) => (
                      <button
                        type="button"
                        aria-pressed={p.theme === theme}
                        key={theme}
                        onClick={() => patch({ theme })}
                      >
                        {i ? <Moon size={17} /> : <Sun size={17} />}
                        {i ? 'Dark' : 'Light'}
                      </button>
                    ))}
                  </div>
                  <h2>Regional settings</h2>
                  <div className="ac-fields">
                    <label>
                      Locale
                      <Locale value={p.locale} set={(locale) => patch({ locale })} />
                    </label>
                    <label>
                      Time zone
                      <select value={p.zone} onChange={(e) => patch({ zone: e.target.value })}>
                        {zones.map((z) => (
                          <option key={z}>{z}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Clock
                      <select value={p.time} onChange={(e) => patch({ time: e.target.value })}>
                        <option value="24">24 hour</option>
                        <option value="12">12 hour</option>
                      </select>
                    </label>
                    <label>
                      Inbox badge
                      <select value={p.badge} onChange={(e) => patch({ badge: e.target.value })}>
                        <option value="on">Show unread indicator</option>
                        <option value="off">Hide indicator</option>
                      </select>
                    </label>
                  </div>
                  <div className="ac-note">
                    {stamp(Date.now())} · {new Intl.NumberFormat(p.locale).format(12345.67)}
                    <br />
                    <small>Regional formats only. Workspace labels stay in English.</small>
                  </div>
                </>
              )}
              <footer>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    edit({})
                    tell('')
                  }}
                >
                  Discard changes
                </button>
                <button disabled={busy || !Object.keys(draft).length} className="primary">
                  <Check size={16} /> Save changes
                </button>
              </footer>
            </form>
          ) : tab[0] === 'security' ? (
            <>
              <h2>Two-factor authentication</h2>
              <p>
                <KeyRound size={17} /> Authenticator app · {d.enabled ? 'On' : 'Off'}
              </p>
              <p>
                Demo passwords are shared and fixed. Enabling 2FA signs out other sessions and requires a
                code for this team account on every new sign-in.
              </p>
              {d.enabled && (
                <small>
                  {d.recovery
                    ? 'One recovery key available.'
                    : 'Recovery key used. Disable and set up again to get a new key.'}
                </small>
              )}
              {!d.enabled && !key ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={async () => {
                    const r = await a.change('begin')
                    if (r) setup(r.secret)
                  }}
                >
                  Set up authenticator
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const r = await a.change(d.enabled ? 'disable' : 'enable', { code })
                    if (r) {
                      setup('')
                      keep(r.backup || '')
                      input('')
                      tell(
                        r.enabled
                          ? '2FA enabled. Use a fresh code for your next sign-in.'
                          : '2FA disabled.',
                      )
                    }
                  }}
                >
                  {key && (
                    <div className="ac-note">
                      In your authenticator, add Elcomware · {me.name} using this time-based setup key
                      within 10 minutes.<code>{key}</code>
                    </div>
                  )}
                  <label>
                    {key ? 'Six-digit code' : 'Fresh authenticator code or recovery key'}
                    <input
                      required
                      autoComplete="one-time-code"
                      value={code}
                      onChange={(e) => input(e.target.value)}
                    />
                  </label>
                  <footer>
                    {key && (
                      <button type="button" onClick={() => setup('')}>
                        Cancel
                      </button>
                    )}
                    <button disabled={busy} className="primary">
                      {key ? 'Verify and enable' : 'Disable 2FA'}
                    </button>
                  </footer>
                </form>
              )}
            </>
          ) : (
            <>
              <h2>Signed-in sessions</h2>
              <div className="ac-note">
                <strong>This browser</strong>
                <p>
                  Session expires {stamp(d.expires)} · {p.zone}
                </p>
              </div>
              <button
                disabled={busy}
                onClick={async () => {
                  if (await a.change('others')) tell('Other sessions signed out.')
                }}
              >
                Sign out other sessions
              </button>
              <button onClick={logout}>Sign out here</button>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
