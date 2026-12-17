import { useEffect, useState, type SubmitEvent } from 'react'
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CheckCircle2, MapPin } from 'lucide-react'
import type { Job } from './people-model'
import './people.css'

type Posting = Omit<Job, 'status'>
export function Careers() {
  const [jobs, setJobs] = useState<Posting[]>()
  const [selected, choose] = useState('')
  const [applied, setApplied] = useState('')
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const role = jobs?.find((r) => r.id === selected)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/jobs', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error()
        return response.json()
      })
      .then(({ jobs }: { jobs: Posting[] }) => setJobs(jobs))
      .catch(() => {
        if (!controller.signal.aborted) setError('We could not load open positions. Please try again.')
      })
    return () => controller.abort()
  }, [retry])
  const select = (id: string) => {
    setApplied('')
    setError('')
    choose(id)
    window.scrollTo(0, 0)
  }
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!role || loading) return
    setLoading(true)
    setError('')
    const form = new FormData(e.currentTarget)
    try {
      const response = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(form), demo: true, job: role.id }),
      })
      if (!response.ok || !(await response.json()).ok)
        setError(
          'This application could not be recorded. Check the details, the closing date and whether you have already applied for this role.',
        )
      else {
        setApplied(role.title)
        window.scrollTo(0, 0)
      }
    } catch {
      setError('The connection was interrupted. Your details are still here.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <main className="suite people-desk hr-careers">
      {applied ? (
        <section className="suite-card" role="status">
          <CheckCircle2 size={36} />
          <h1>Application received</h1>
          <p>
            Your application for {applied} is now in the People team’s demonstration inbox. No external
            email was sent.
          </p>
          <div>
            <button className="suite-btn" onClick={() => select('')}>
              View open positions
            </button>
          </div>
        </section>
      ) : role ? (
        <>
          <div>
            <button className="suite-btn" disabled={loading} onClick={() => select('')}>
              <ArrowLeft size={16} />
              All open positions
            </button>
          </div>
          <div className="suite-grid">
            <section className="suite-card">
              <span className="suite-muted">
                {role.unit} · {role.location}
              </span>
              <h1>{role.title}</h1>
              <p className="hr-preserve">{role.description}</p>
              <h3>What we look for</h3>
              <ul>
                {role.criteria.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
              <h3>Interview stages</h3>
              <ol>
                {role.stages.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
              <p className="suite-muted">
                {role.closing ? 'Apply by ' + role.closing : 'Open until filled'}
              </p>
            </section>
            <form onSubmit={submit} className="suite-card">
              <h2>Apply for this role</h2>
              <p>
                This is a demonstration, not a real vacancy. Use a fictional name, email and example
                work. The People team can review this entry until the demo is reset.
              </p>
              <label>
                Full name
                <input name="name" autoComplete="off" required maxLength={100} />
              </label>
              <label>
                Email address
                <input
                  type="email"
                  autoComplete="off"
                  name="email"
                  placeholder="candidate@example.org"
                  required
                  maxLength={250}
                />
              </label>
              <label>
                Relevant experience
                <textarea
                  name="note"
                  rows={5}
                  required
                  maxLength={1800}
                  placeholder="Describe a relevant project and your part in it."
                />
              </label>
              <label>
                Portfolio reference (optional)
                <input name="reference" maxLength={250} />
              </label>
              <div className="hr-accept">
                <label>
                  <input type="checkbox" name="demo" required />I am using fictional details.
                </label>
              </div>
              {error && <p role="alert">{error}</p>}
              <button disabled={loading} className="suite-btn primary">
                {loading ? 'Saving…' : 'Submit demo application'}
                <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </>
      ) : (
        <>
          <div className="hr-careers-cover">
            <span>Careers · Demonstration</span>
            <h1>Design better ways to work.</h1>
            <p>Help institutions connect the spaces, software and everyday tools their teams rely on.</p>
          </div>
          <div className="suite-head">
            <h2>Open positions</h2>
            <span className="suite-pill">Fictional vacancies for testing</span>
          </div>
          {!jobs && !error && <p role="status">Loading open positions…</p>}
          {error && (
            <div role="alert">
              {error}{' '}
              <button
                className="suite-btn"
                onClick={() => {
                  setError('')
                  setRetry((r) => r + 1)
                }}
              >
                Retry
              </button>
            </div>
          )}
          {jobs?.length === 0 && <p>No positions are currently open. Check back for new postings.</p>}
          {jobs?.map((r) => (
            <article className="suite-card" key={r.id}>
              <div className="suite-head">
                <div>
                  <h3>{r.title}</h3>
                  <div className="suite-row suite-muted">
                    <BriefcaseBusiness size={16} />
                    {r.unit}
                    <MapPin size={16} />
                    {r.location}
                  </div>
                </div>
                <button
                  className="suite-btn primary"
                  aria-label={'View ' + r.title + ' and apply'}
                  onClick={() => select(r.id)}
                >
                  View role and apply <ArrowRight size={16} />
                </button>
              </div>
              <p>{r.description.split('\n')[0]}</p>
              {r.closing && <small>Closing date · {r.closing}</small>}
            </article>
          ))}
        </>
      )}
    </main>
  )
}
