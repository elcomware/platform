import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Sun,
  Moon,
  Eye,
  EyeOff,
  LockKeyhole,
  Users,
  Building2,
} from 'lucide-react'
import './signin.css'

export type Scope = 'staff' | 'client'
type Seat = { id: string; name: string; role: string; email: string; password: string }
export type Session = { id: string; scope: Scope; token: string; expires: number }
export function readSession(scope: Scope): Session | null {
  try {
    const current = JSON.parse(sessionStorage.getItem('ew-session-' + scope) || 'null')
    return current?.scope === scope && current.expires > Date.now() && typeof current.token === 'string'
      ? current
      : null
  } catch {
    return null
  }
}
export function remember(scope: Scope, s: Session | null) {
  try {
    sessionStorage.removeItem('ew-demo-member')
    if (s) sessionStorage.setItem('ew-session-' + scope, JSON.stringify(s))
    else sessionStorage.removeItem('ew-session-' + scope)
  } catch {
    /* In-memory access still works when storage is unavailable. */
  }
}
export async function demoAccounts(scope: Scope): Promise<Seat[]> {
  const response = await fetch('/api/accounts?scope=' + scope, { cache: 'no-store' })
  if (!response.ok) throw Error('Demo accounts unavailable. Please try again.')
  return (await response.json()).accounts
}
export async function login(scope: Scope, email: string, password: string, otp = ''): Promise<Session> {
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope, email, password, code: otp }),
  })
  if ([428, 422, 429].includes(response.status)) {
    const e = Error((await response.json()).error)
    e.name = 'Challenge'
    throw e
  }
  if (!response.ok)
    throw Error(
      response.status === 401
        ? 'Email or password not recognised. Check the account and try again.'
        : 'Sign-in is unavailable. Try again.',
    )
  return await response.json()
}
export function ThemeToggle({ onTheme }: { onTheme?: (theme: string) => void } = {}) {
  const [dark, set] = useState(document.documentElement.dataset.theme === 'dark')
  function toggle() {
    const theme = dark ? 'light' : 'dark'
    if (onTheme) {
      onTheme(theme)
      return
    }
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('ew-theme-v2', theme)
    } catch {}
    set(!dark)
  }
  return (
    <button
      className="ws-theme"
      type="button"
      title={dark ? 'Use light mode' : 'Use dark mode'}
      aria-label={dark ? 'Use light mode' : 'Use dark mode'}
      onClick={toggle}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
export function SignIn({ scope, enter }: { scope: Scope; enter: (s: Session) => void }) {
  const [otp, setOtp] = useState(''),
    [challenge, ask] = useState(false)
  const client = scope === 'client'
  const [email, address] = useState(''),
    [password, code] = useState(''),
    [show, reveal] = useState(false),
    [busy, wait] = useState(false)
  const [accounts, list] = useState<Seat[]>([]),
    [selected, pick] = useState(''),
    [error, report] = useState(''),
    [failed, failure] = useState(false),
    [retry, again] = useState(0)
  useEffect(() => {
    let live = true
    demoAccounts(scope)
      .then((x) => {
        if (live) list(x)
      })
      .catch(() => {
        if (live) failure(true)
      })
    return () => {
      live = false
    }
  }, [scope, retry])
  useEffect(() => {
    setOtp('')
    ask(false)
  }, [email, password])
  const seat = accounts.find((a) => a.id === selected)
  return (
    <main className={'ew-signin ' + (client ? 'ew-client-login' : '')}>
      <aside>
        <a href="/en/">
          <img src="/brand/elcomware.svg" alt="Elcomware" width="193" height="48" />
        </a>
        <section>
          <div>{client ? 'Client portal' : 'Team workspace'}</div>
          <p>
            {client ? (
              <>
                Your project, from the first brief to <em>handover.</em>
              </>
            ) : (
              <>
                Good work starts with a <em>shared plan.</em>
              </>
            )}
          </p>
          <span>
            {client
              ? 'Follow progress, review files and ask for support.'
              : 'Plan the work, help your team and see what changes for clients.'}
          </span>
        </section>
      </aside>
      <section className="ew-login-side">
        <header>
          <a href="/en/">
            <ArrowLeft size={16} /> Back to website
          </a>
          <ThemeToggle />
        </header>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy) return
            wait(true)
            report('')
            try {
              enter(await login(scope, email, password, otp))
            } catch (err) {
              if (err instanceof Error && err.name === 'Challenge') {
                ask(true)
                setOtp('')
              }
              report(err instanceof Error ? err.message : 'Sign-in unavailable.')
              wait(false)
            }
          }}
        >
          <div className="ew-login-kicker">
            {client ? <Building2 size={18} /> : <Users size={18} />} Elcomware{' '}
            {client ? 'Clients' : 'Workspace'}
          </div>
          <h1>{client ? 'Client sign-in' : 'Team sign-in'}</h1>
          <p>
            {client
              ? 'Use the client account for your shared project.'
              : 'Use a team account to open your workspace.'}
          </p>
          <label>
            Email address
            <input
              required
              autoComplete="username"
              value={email}
              type="email"
              placeholder={client ? 'you@client.example' : 'you@team.example'}
              onChange={(e) => {
                address(e.target.value)
                report('')
              }}
            />
          </label>
          <label htmlFor="ew-password">Password</label>
          <div className="ew-password">
            <input
              id="ew-password"
              type={show ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              placeholder="Enter password"
              onChange={(e) => {
                code(e.target.value)
                report('')
              }}
            />
            <button
              type="button"
              aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => reveal(!show)}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {challenge && (
            <label>
              Authenticator code or recovery key
              <input
                autoComplete="one-time-code"
                autoFocus
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
            </label>
          )}
          {error && (
            <p className="ew-access-error" role="alert">
              {error}
            </p>
          )}
          <button className="ew-enter" type="submit" disabled={busy || !email.trim() || !password}>
            {busy ? 'Signing in…' : 'Sign in'}
            <ArrowRight size={17} />
          </button>
          <div className="ew-examples">
            <label>
              Demo accounts
              <select
                disabled={busy || !accounts.length}
                value={selected}
                onChange={(e) => {
                  const id = e.target.value
                  const next = accounts.find((a) => a.id === id)
                  pick(id)
                  address(next?.email || '')
                  code(next?.password || '')
                  report('')
                }}
              >
                <option value="">Choose {client ? 'a client project' : 'a team member'}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.role} · {a.name}
                  </option>
                ))}
              </select>
            </label>
            {failed ? (
              <button
                type="button"
                onClick={() => {
                  failure(false)
                  again(retry + 1)
                }}
              >
                Retry loading accounts
              </button>
            ) : (
              <small>
                <LockKeyhole size={14} />
                {seat
                  ? 'Demo password · ' + seat.password
                  : 'Choose an account to fill both fields. Use fictional details only.'}
              </small>
            )}
          </div>
        </form>
        <footer>
          {client ? 'Working at Elcomware?' : 'Here to review a project?'}{' '}
          <a href={client ? '#overview' : '#portal'}>
            {client ? 'Team sign-in' : 'Client sign-in'} <ArrowRight size={14} />
          </a>
        </footer>
      </section>
    </main>
  )
}
