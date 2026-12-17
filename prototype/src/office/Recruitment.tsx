import { useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Plus } from 'lucide-react'
import { DataTable } from './DataTable'
import { HelpTip } from './HelpTip'
import { onboardingPlan } from '../../scripts/hr.mjs'
import { OwnerPicker } from './Onboarding'
import { prepareDocument } from './documentBrand'
import { money, now, today, uid, type PanelProps } from './model'
import {
  context,
  editPeople,
  letters,
  replaceRow,
  stageName,
  score,
  newContract,
  type Candidate,
  type Job,
  type Assessment,
} from './people-model'

const openJob = (j: Job) => j.status === 'Published' && (!j.closing || j.closing >= today())
const candidateStatus = (j: Job) =>
  openJob(j) ? 'Open' : j.status === 'Published' ? 'Expired' : j.status

export function Hiring({
  p,
  board,
  openPerson,
}: {
  p: PanelProps
  board: boolean
  openPerson: (id: string) => void
}) {
  const { hr, people } = context(p)
  const [page, setPage] = useState<'list' | 'role' | 'apply' | 'candidate'>('list')
  const [roleId, setRole] = useState('')
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const job = people.jobs.find((r) => r.id === roleId)
  const applicant = people.candidates.find((c) => c.id === id)
  const applications = people.candidates.filter((c) => !roleId || c.job === roleId)
  const visit = (next: typeof page, role = '', candidate = '') => {
    setError('')
    setRole(role)
    setId(candidate)
    setPage(next)
  }
  const back = (
    <button className="suite-btn" onClick={() => visit('list')}>
      Return to {board ? 'open roles' : 'hiring'}
    </button>
  )
  if (hr && page === 'role')
    return (
      <section className="suite-card">
        <div className="suite-head">
          <h2>{job ? 'Edit position' : 'Create a position'}</h2>
          {back}
        </div>
        <p className="suite-muted">
          Name each stage and each assessment criterion on its own line. The interview plan locks when
          the first application arrives.
        </p>
        <form
          className="suite-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const text = (key: string) => String(f.get(key) ?? '').trim()
            const role: Job = {
              id: job?.id ?? uid(),
              title: text('title'),
              unit: text('unit'),
              description: text('description'),
              location: text('location'),
              closing: text('closing'),
              stages: letters(text('stages')),
              criteria: letters(text('criteria')),
              status: job?.status ?? 'Draft',
            }
            if (
              !role.title ||
              !role.unit ||
              !role.description ||
              !role.location ||
              !role.stages.length ||
              !role.criteria.length ||
              role.stages.length > 30 ||
              role.criteria.length > 30
            ) {
              setError('Complete the position and use one to 30 distinct stages and criteria.')
              return
            }
            const ok = await p.update((s) => replaceRow(editPeople(s).jobs, role), 'Position saved')
            if (ok) visit('list', role.id)
          }}
        >
          <label>
            Job title
            <input required name="title" defaultValue={job?.title} maxLength={100} />
          </label>
          <label>
            Department
            <input required name="unit" defaultValue={job?.unit} maxLength={80} />
          </label>
          <label>
            Location
            <input required name="location" defaultValue={job?.location ?? 'Lomé'} />
          </label>
          <label>
            Closing date (optional)
            <input type="date" name="closing" defaultValue={job?.closing} />
          </label>
          <label className="wide">
            Job description and essential requirements
            <textarea name="description" rows={4} required defaultValue={job?.description} />
          </label>
          <label>
            Interview stages
            <textarea
              required
              name="stages"
              rows={4}
              readOnly={!!job && applications.length > 0}
              defaultValue={(job?.stages ?? ['Role fit', 'Technical exercise', 'Panel discussion']).join(
                '\n',
              )}
            />
          </label>
          <label>
            Assessment criteria
            <textarea
              required
              name="criteria"
              rows={4}
              readOnly={!!job && applications.length > 0}
              defaultValue={(
                job?.criteria ?? ['Relevant experience', 'Quality of work', 'Clear communication']
              ).join('\n')}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="wide">
            <button className="suite-btn primary">{job ? 'Save position' : 'Save draft'}</button>
          </div>
        </form>
      </section>
    )
  if (hr && page === 'apply' && job)
    return (
      <section className="suite-card">
        <div className="suite-head">
          <h2>Application · {job.title}</h2>
          {back}
        </div>
        <p className="suite-muted">
          Record an application received for this role. Use fictional details in this demonstration.
        </p>
        <form
          className="suite-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const text = (k: string) => String(f.get(k) ?? '').trim()
            if (!text('name') || !text('source'))
              return setError('Enter the applicant’s name and source.')
            if (applications.some((c) => c.email.toLowerCase() === text('email').toLowerCase()))
              return setError('This person has already applied for this position.')
            const row: Candidate = {
              id: uid(),
              job: job.id,
              name: text('name'),
              email: text('email'),
              source: text('source'),
              portfolio: text('portfolio'),
              applied: today(),
              status: 'In review',
              stage: 0,
              assessments: [],
              salary: 0,
              message: '',
              decision: '',
              start: '',
              terms: '',
              employee: '',
              sent: '',
            }
            if (await p.update((s) => editPeople(s).candidates.unshift(row), 'Application received'))
              visit('candidate', job.id, row.id)
          }}
        >
          <label>
            Applicant name
            <input required name="name" />
          </label>
          <label>
            Email address
            <input required type="email" name="email" />
          </label>
          <label>
            Source
            <input name="source" required defaultValue="Direct application" />
          </label>
          <label>
            CV or portfolio reference
            <input name="portfolio" placeholder="Record ID or link" />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="wide">
            <button className="suite-btn primary">Record application</button>
          </div>
        </form>
      </section>
    )
  if (hr && page === 'candidate' && job && applicant)
    return (
      <>
        <div className="suite-row">
          {back}
          <button className="suite-btn" onClick={() => visit('list', job.id)}>
            Other applicants
          </button>
        </div>
        <ReviewCandidate
          key={applicant.id + '-' + applicant.stage + '-' + applicant.status}
          p={p}
          job={job}
          c={applicant}
          openPerson={openPerson}
        />
      </>
    )
  if (board)
    return (
      <>
        <div className="suite-head">
          <h2>Open roles</h2>
          <a className="suite-btn" href="/en/careers/">
            View public careers <ArrowRight size={15} />
          </a>
        </div>
        {!people.jobs.some(openJob) && (
          <div className="suite-card">
            No positions are open. Published opportunities appear here until their closing date.
          </div>
        )}
        <div className="suite-grid">
          {people.jobs.filter(openJob).map((r) => (
            <article className="suite-card" key={r.id}>
              <span className="suite-muted">
                {r.unit} · {r.location}
              </span>
              <h3>{r.title}</h3>
              <p className="hr-preserve">{r.description}</p>
              <p>Interviews · {r.stages.join(' → ')}</p>
              <p className="suite-muted">
                {r.closing ? 'Apply by ' + r.closing : 'Open until filled'} · Apply on the demo careers
                page.
              </p>
              {hr && (
                <button className="suite-btn primary" onClick={() => visit('apply', r.id)}>
                  Record application
                </button>
              )}
            </article>
          ))}
        </div>
      </>
    )
  if (!hr) return null
  const publish = (items: Job[], status: Job['status']) =>
    p.update(
      (s) => {
        for (const r of editPeople(s).jobs) if (items.some((i) => i.id === r.id)) r.status = status
      },
      status === 'Published'
        ? 'Position published to the demo careers page'
        : 'Position closed to new applications',
    )
  return (
    <>
      <div className="suite-head">
        <div className="suite-row">
          <h2>Hiring pipeline</h2>
          <HelpTip label="Hiring process">
            Publish a position, review applications and record interview evidence. On acceptance, choose
            the manager and onboarding owner before creating the employee record.
          </HelpTip>
        </div>
        <div className="suite-row">
          <a className="suite-btn" href="/en/careers/">
            View public careers <ArrowRight size={15} />
          </a>
          <button className="suite-btn primary" onClick={() => visit('role')}>
            <Plus size={16} />
            New position
          </button>
        </div>
      </div>
      <div className="suite-stats">
        {[
          ['Open roles', people.jobs.filter(openJob).length],
          ['In review', people.candidates.filter((c) => c.status === 'In review').length],
          ['Offers', people.candidates.filter((c) => c.status === 'Offer').length],
          ['Hired', people.candidates.filter((c) => c.status === 'Hired').length],
        ].map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <DataTable
        title="Positions"
        rows={people.jobs}
        columns={[
          {
            key: 'role',
            label: 'Position',
            value: (r) => r.title,
            render: (r) => (
              <button className="hr-link" onClick={() => visit('list', r.id)}>
                {r.title}
              </button>
            ),
          },
          { key: 'unit', label: 'Department', value: (r) => r.unit, filter: true },
          { key: 'status', label: 'Status', value: candidateStatus, filter: true },
          { key: 'close', label: 'Closing date', value: (r) => r.closing || 'Rolling' },
          {
            key: 'count',
            label: 'Applicants',
            value: (r) => people.candidates.filter((c) => c.job === r.id).length,
          },
        ]}
        actions={(r) => [
          { label: 'View applicants', run: () => visit('list', r.id) },
          { label: 'Edit position', run: () => visit('role', r.id) },
          ...(r.status === 'Published'
            ? [
                {
                  label: 'Close position',
                  run: () => {
                    void publish([r], 'Closed')
                  },
                },
              ]
            : [
                {
                  label: 'Publish on careers page',
                  disabled: !!r.closing && r.closing < today(),
                  run: () => {
                    void publish([r], 'Published')
                  },
                },
              ]),
          { label: 'Record application', disabled: !openJob(r), run: () => visit('apply', r.id) },
          {
            label: 'Prepare announcement',
            run: () =>
              prepareDocument(p.go, {
                title: r.title,
                body: [
                  r.unit + ' · ' + r.location,
                  r.description,
                  'Interview stages\n' + r.stages.join('\n'),
                  r.closing ? 'Applications close on ' + r.closing : 'Open until filled',
                ].join('\n\n'),
                kind: 'Publication',
              }),
          },
        ]}
        bulk={[
          {
            label: 'Close to applications',
            run: (rows) => {
              void publish(rows, 'Closed')
            },
          },
        ]}
        empty="Create your first job description to start recruiting."
      />
      {people.jobs.length > 0 && (
        <>
          <div className="suite-head">
            <label>
              Applicant pipeline
              <select value={roleId} onChange={(e) => setRole(e.target.value)}>
                <option value="">All positions</option>
                {people.jobs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
            {job && openJob(job) && (
              <button className="suite-btn" onClick={() => visit('apply', job.id)}>
                <BriefcaseBusiness size={16} />
                Record application
              </button>
            )}
          </div>
          {job && (
            <ol className="hr-flow">
              {[...job.stages, 'Final review', 'Offer', 'Hired'].map((name, i) => (
                <li key={i}>
                  <small>{name}</small>
                  <strong>
                    {
                      applications.filter((c) =>
                        i < job.stages.length + 1
                          ? c.stage === i && c.status === 'In review'
                          : c.status === name,
                      ).length
                    }
                  </strong>
                </li>
              ))}
            </ol>
          )}
          <DataTable
            title="Applications"
            rows={applications}
            columns={[
              {
                key: 'name',
                label: 'Applicant',
                value: (c) => c.name,
                render: (c) => (
                  <button className="hr-link" onClick={() => visit('candidate', c.job, c.id)}>
                    {c.name}
                  </button>
                ),
              },
              {
                key: 'job',
                label: 'Position',
                value: (c) => people.jobs.find((j) => j.id === c.job)!.title,
                filter: true,
              },
              {
                key: 'stage',
                label: 'Stage',
                value: (c) =>
                  stageName(
                    c,
                    people.jobs.find((j) => j.id === c.job)!,
                  ),
                filter: true,
              },
              {
                key: 'score',
                label: 'Mean / 5',
                value: (c) => score(c),
                render: (c) => score(c) || '—',
              },
              { key: 'source', label: 'Source', value: (c) => c.source, filter: true },
              { key: 'date', label: 'Received', value: (c) => c.applied },
            ]}
            actions={(c) => [
              { label: 'Review application', run: () => visit('candidate', c.job, c.id) },
            ]}
          />
        </>
      )}
    </>
  )
}
function ReviewCandidate({
  p,
  job,
  c,
  openPerson,
}: {
  p: PanelProps
  job: Job
  c: Candidate
  openPerson: (id: string) => void
}) {
  const { person } = context(p)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState<'Offer' | 'Declined' | 'Withdrawn'>(
    c.status === 'Declined' || c.status === 'Withdrawn' ? c.status : 'Offer',
  )
  const [message, setMessage] = useState<string | null>(c.message || null)
  const stage = job.stages[c.stage]
  const save = (patch: Partial<Candidate>, note: string) =>
    p.update(
      (s) =>
        Object.assign(
          editPeople(s).candidates.find((x) => x.id === c.id)!,
          patch,
        ),
      note,
    )
  const standard =
    decision === 'Offer'
      ? 'We would like to offer you the position of ' +
        job.title +
        '. Please review the terms below and let us know your decision.'
      : decision === 'Declined'
        ? 'Thank you for your time and interest in the role of ' +
          job.title +
          '. We have decided to continue with another application. We wish you every success.'
        : 'We confirm we have recorded your withdrawal from consideration for ' +
          job.title +
          '. Thank you for your time.'
  const template = 'Dear ' + c.name + ',\n\n' + standard + '\n\nElcomware People team'
  const body =
    (message ?? template) +
    (c.status === 'Offer' || c.status === 'Hired'
      ? '\n\n## Proposed terms\n\nStart date · ' +
        c.start +
        '\nMonthly base · ' +
        money(c.salary) +
        '\n' +
        c.terms
      : '')
  return (
    <>
      <section className="suite-card">
        <div className="suite-head">
          <div>
            <small>{job.title}</small>
            <h2>{c.name}</h2>
            <span className="suite-muted">
              {c.email} · {c.source} · {c.applied}
            </span>
          </div>
          <span className="suite-pill">{stageName(c, job)}</span>
        </div>
        {c.note && <p className="hr-preserve">{c.note}</p>}
        {c.portfolio && <p>CV or work sample · {c.portfolio}</p>}
        <ol className="hr-flow">
          {job.stages.map((name, i) => (
            <li key={name} aria-current={c.stage === i && c.status === 'In review' ? 'step' : undefined}>
              <small>{name}</small>
              <strong>
                {c.assessments[i]
                  ? 'Completed'
                  : c.stage === i && c.status === 'In review'
                    ? 'Current'
                    : '—'}
              </strong>
            </li>
          ))}
        </ol>
      </section>
      {c.assessments.length > 0 && (
        <section className="suite-card">
          <h3>Interview record · {score(c)} / 5</h3>
          <p className="suite-muted">
            Every recorded criterion counts equally. The panel makes the final decision.
          </p>
          {c.assessments.map((a) => (
            <details className="hr-rule" key={a.id}>
              <summary>
                {a.stage} · {person(a.reviewer)} · {a.at.slice(0, 10)}
              </summary>
              <p>{a.ratings.map((r) => r.criterion + ' ' + r.score + '/5').join(' · ')}</p>
              <p>Evidence · {a.evidence}</p>
              <p>{a.notes}</p>
            </details>
          ))}
        </section>
      )}
      {stage && c.status === 'In review' && (
        <section className="suite-card">
          <h3>Interview · {stage}</h3>
          <p className="suite-muted">
            Score against the job criteria using the same scale for everyone. 1 means insufficient
            evidence, 3 meets expectations and 5 exceeds them.
          </p>
          <form
            className="suite-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              const assessment: Assessment = {
                id: uid(),
                stage,
                at: now(),
                reviewer: p.member,
                evidence: String(f.get('evidence')).trim(),
                notes: String(f.get('notes')).trim(),
                ratings: job.criteria.map((criterion, i) => ({
                  criterion,
                  score: Number(f.get('score' + i)),
                })),
              }
              if (!assessment.evidence || !assessment.notes)
                return setError('Record evidence and the panel’s comments.')
              await save(
                { assessments: [...c.assessments, assessment], stage: c.stage + 1 },
                'Interview recorded',
              )
            }}
          >
            {job.criteria.map((criterion, i) => (
              <label key={criterion}>
                {criterion}
                <select name={'score' + i} required defaultValue="">
                  <option value="">Select score</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="wide">
              Evidence or work sample reference
              <input name="evidence" required />
            </label>
            <label className="wide">
              Panel notes
              <textarea name="notes" required />
            </label>
            <div className="wide">
              <button className="suite-btn primary">
                Save interview and advance <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {c.status !== 'Hired' && (
        <section className="suite-card">
          <h3>Decision and correspondence</h3>
          <p className="suite-muted">
            Messages are drafts for review. This private demonstration does not send email.
          </p>
          <form
            className="suite-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              const decisionNote = String(f.get('reason')).trim()
              if (!decisionNote || !(message ?? template).trim())
                return setError('Add a reason and a message.')
              const offering = decision === 'Offer'
              if (offering && stage) return setError('Complete the interviews before making an offer.')
              await save(
                {
                  decision: decisionNote,
                  status: decision,
                  message: message ?? template,
                  salary: offering ? Number(f.get('salary')) : 0,
                  terms: offering ? String(f.get('terms')).trim() : '',
                  start: offering ? String(f.get('start')) : '',
                  sent: '',
                },
                'Decision and correspondence saved',
              )
              setError('')
            }}
          >
            <label>
              Outcome
              <select
                value={decision}
                onChange={(e) => {
                  setDecision(e.target.value as typeof decision)
                  setMessage(null)
                }}
              >
                <option disabled={!!stage} value="Offer">
                  Make an offer
                </option>
                <option value="Declined">Decline application</option>
                <option value="Withdrawn">Withdrawal</option>
              </select>
            </label>
            <label>
              Internal reason
              <input
                name="reason"
                disabled={decision === 'Offer' && !!stage}
                required
                defaultValue={c.decision}
              />
            </label>
            {decision === 'Offer' && !stage && (
              <>
                <label>
                  Monthly base in FCFA
                  <input
                    required
                    name="salary"
                    type="number"
                    min={0}
                    max={1e10}
                    defaultValue={c.salary || ''}
                  />
                </label>
                <label>
                  Proposed start
                  <input required name="start" type="date" defaultValue={c.start} />
                </label>
                <label className="wide">
                  Offer terms
                  <textarea required name="terms" defaultValue={c.terms} rows={4} />
                </label>
              </>
            )}
            <label className="wide">
              Candidate email
              <textarea
                rows={6}
                value={message ?? template}
                disabled={decision === 'Offer' && !!stage}
                required
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <div className="wide suite-row">
              <button className="suite-btn" disabled={decision === 'Offer' && !!stage}>
                Save decision
              </button>
              {stage && decision === 'Offer' && (
                <span className="suite-muted">Complete the interviews to issue an offer.</span>
              )}
            </div>
          </form>
          {c.status === decision && c.message && (
            <div className="suite-row hr-rule">
              <button
                className="suite-btn"
                onClick={() =>
                  prepareDocument(p.go, {
                    kind: 'Email',
                    body,
                    title: 'Your application for ' + job.title,
                    email: c.email,
                    recipient: c.name,
                  })
                }
              >
                Open email draft
              </button>
              {c.status === 'Offer' && (
                <button
                  className="suite-btn"
                  onClick={() =>
                    prepareDocument(p.go, {
                      kind: 'Offer letter',
                      body,
                      title: 'Offer of employment · ' + job.title,
                      email: c.email,
                      recipient: c.name,
                    })
                  }
                >
                  Prepare offer letter
                </button>
              )}
              {c.sent ? (
                <span className="suite-pill">Recorded · {c.sent.slice(0, 10)}</span>
              ) : (
                <button
                  className="suite-btn"
                  onClick={() => save({ sent: now() }, 'Correspondence logged in the demo')}
                >
                  Log demo correspondence
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {decision === 'Offer' && c.status === 'Offer' && (
        <section className="suite-card">
          <h3>Accepted offer</h3>
          <p>
            {money(c.salary)} per month · Starts {c.start}
          </p>
          <form
            className="suite-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const employee = uid()
              const f = new FormData(e.currentTarget)
              const manager = String(f.get('manager'))
              const owner = String(f.get('owner'))
              const ok = await p.update((s) => {
                const rec = editPeople(s)
                const applicant = rec.candidates.find((x) => x.id === c.id)!
                if (applicant.status !== 'Offer' || applicant.employee) return
                rec.staff.unshift({
                  id: employee,
                  name: c.name,
                  role: job.title,
                  unit: job.unit,
                  team: job.unit,
                  branch: 'Elcomware',
                  location: job.location,
                  manager,
                })
                const plans = (rec.onboarding ??= [])
                plans.unshift(onboardingPlan(s.members, employee, owner, c.start, manager))
                rec.contracts.unshift({
                  ...newContract(employee),
                  email: c.email,
                  terms: c.terms,
                  starts: c.start,
                  base: c.salary,
                })
                applicant.status = 'Hired'
                applicant.employee = employee
              }, 'Employee, draft contract and onboarding plan created')
              if (ok) openPerson(employee)
            }}
          >
            <label>
              Line manager
              <select name="manager" required defaultValue={p.state.members[0].id}>
                {p.state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.role}
                  </option>
                ))}
              </select>
            </label>
            <OwnerPicker p={p} employee="" />
            <div className="wide suite-row hr-accept">
              <label>
                <input type="checkbox" required /> Candidate acceptance recorded
              </label>
              <button className="suite-btn primary">Convert to employee</button>
              <HelpTip label="What conversion creates">
                Create a draft contract and a six-step onboarding plan. The owner coordinates the start
                and each assignee sees their own tasks. Team sign-in needs a signed contract and separate
                approval.
              </HelpTip>
            </div>
          </form>
        </section>
      )}
      {c.status === 'Hired' && (
        <section className="suite-card">
          <p>{c.decision}</p>
          <button className="suite-btn primary" onClick={() => openPerson(c.employee)}>
            View employee
          </button>
        </section>
      )}
    </>
  )
}
