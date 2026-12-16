import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  CodeXml,
  HandHeart,
  Handshake,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { roleNames } from '../../scripts/roles.mjs'
import type { Member } from './model'
import './signin.css'

const icons: Record<string, LucideIcon> = {
  'Executive Director': LayoutDashboard,
  'Technology Officer': CodeXml,
  'Marketing Officer': Megaphone,
  'Operations Officer': ListChecks,
  'Revenue Officer': ChartNoAxesCombined,
  'Sales Officer': Handshake,
  Volunteer: HandHeart,
}

export function SignIn({ enter }: { enter: (id: string) => void }) {
  const [id, setId] = useState('')
  const [people, setPeople] = useState<Member[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function loadRoles() {
      try {
        const r = await fetch('/api/demo-team', { cache: 'no-store', signal: controller.signal })
        if (!r.ok) throw Error()
        const { members }: { members: Member[] } = await r.json()
        if (!members.length) throw Error()
        setPeople(members.sort((a, b) => roleNames.indexOf(a.role) - roleNames.indexOf(b.role)))
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    void loadRoles()
    return () => controller.abort()
  }, [attempt])
  return (
    <main className="ew-signin">
      <div className="ew-signin-studio">
        <a href="/en/" aria-label="Elcomware website">
          <img src="/brand/elcomware.svg" alt="Elcomware" width="188" height="49" />
        </a>
        <div>
          <p>
            Building customised solutions that help people <em>work better.</em>
          </p>
          <span>
            Discover <ArrowRight /> Develop <ArrowRight /> Deploy
          </span>
        </div>
      </div>
      <section aria-labelledby="signin-title">
        <a className="ew-signin-back" href="/en/">
          <ArrowLeft size={16} /> Back to website
        </a>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (people.some((person) => person.id === id)) enter(id)
          }}
        >
          <span className="ew-signin-kicker">Elcomware Workspace</span>
          <h1 id="signin-title">Team sign-in</h1>
          <p>Choose a demo role to explore its tools and permissions.</p>
          {failed ? (
            <div role="alert">
              <p>Could not load the demo roles. Check your connection and try again.</p>
              <button
                type="button"
                onClick={() => {
                  setFailed(false)
                  setAttempt((n) => n + 1)
                }}
              >
                Retry
              </button>
            </div>
          ) : !people.length ? (
            <p role="status">Loading demo roles…</p>
          ) : (
            <>
              <fieldset aria-label="Demo roles">
                {people.map((person) => {
                  const Icon = icons[person.role] || UsersRound
                  return (
                    <label key={person.id}>
                      <Icon aria-hidden size={18} />
                      <strong>{person.role}</strong>
                      <span>{person.name}</span>
                      <input
                        type="radio"
                        name="member"
                        value={person.id}
                        checked={person.id === id}
                        onChange={() => setId(person.id)}
                        required
                      />
                    </label>
                  )
                })}
              </fieldset>
              <button type="submit" disabled={!id}>
                Sign in to demo <ArrowRight size={18} />
              </button>
            </>
          )}
          <small>Simulated access for this tab. Use fictional details only.</small>
        </form>
        <div className="ew-signin-client">
          Here to review a project?{' '}
          <a href="#portal">
            Open client portal <ArrowRight size={14} />
          </a>
        </div>
      </section>
    </main>
  )
}
