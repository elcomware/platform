import { HelpTip } from './HelpTip'
import { useState, type SubmitEvent } from 'react'
import { ArrowLeft, Check, FileText, Plus, Download, Paperclip } from 'lucide-react'
import { assignedStep, reviewSteps } from '../../scripts/strategy.mjs'
import { DataTable } from './DataTable'
import { money, now, today, uid, type State, type PanelProps } from './model'
import { contractFor, staffDirectory } from './people-model'
import { annualResult, planning, formData } from './Strategy'
import { prepareDocument } from './documentBrand'
import './strategy.css'
type Objective = { id: string; goalId: string; title: string; result: string; weight: number }
type Evidence = {
  id: string
  objective: string
  by: string
  at: string
  note: string
  ref: string
  shared: boolean
  file?: { name: string; data: string }
}
type Answer = { id: string; score: number; note: string }
type Rating = { id: string; by: string; at: string; answers: Answer[] }
type Decision = {
  id: string
  by: string
  at: string
  reason: string
  reference: string
  level: number
  bonus: number
  leave: number
  next: string
  message: string
}
export type Cycle = {
  id: string
  name: string
  employee: string
  employeeName: string
  manager: string
  peer: string
  year: number
  deadline: string
  weights: number[]
  labels: string[]
  goals: Objective[]
  evidence: Evidence[]
  ratings: Rating[]
  phase: string
  decisions: Decision[]
  acknowledged: string
}
export type ReviewState = { cycles: Cycle[] }
const newGoal = (): Objective => ({ id: uid(), goalId: '', title: '', result: '', weight: 100 })
const names = ['Self', 'Peer', 'Manager']
const scale = [
  'Needs support',
  'Developing',
  'Meets expectations',
  'Exceeds expectations',
  'Exceptional',
]
const closed = (r: Cycle) => ['Released', 'Acknowledged'].includes(r.phase)
const yearNow = () => +today().slice(0, 4)
const showDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(date))

export function awardFor(state: State, employeeId: string, year: number) {
  const review = state.reviews?.cycles.find(
    (c) => c.employee === employeeId && c.year === year && closed(c),
  )
  const result = review?.decisions.at(-1)
  if (review && result) return { bonus: result.bonus, leave: result.leave, reviewId: review.id }
  return undefined
}
const total = (values: number[]) => values.reduce((s, v) => s + v, 0)
function scoreOf(r: Cycle, rating: Rating) {
  return (
    total(r.goals.map((g) => (rating.answers.find((a) => a.id === g.id)?.score ?? 0) * g.weight)) / 100
  )
}
export function weightedReview(r: Cycle) {
  if (r.ratings.length !== 3) return null
  return total(r.ratings.map((s) => scoreOf(r, s) * r.weights[names.indexOf(s.id)])) / 100
}
function nextRound(r: Cycle) {
  return reviewSteps[reviewSteps.indexOf(r.phase) + 1]
}
function downloadFile(file: NonNullable<Evidence['file']>) {
  const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0))
  const href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
  const a = document.createElement('a')
  a.href = href
  a.download = file.name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 8000)
}
function letter(c: Cycle, d: Decision) {
  return [
    'Dear ' + c.employeeName + ',',
    d.message,
    'Annual review · ' + c.year + '\nFinal rating · ' + d.level + ' of 5 — ' + c.labels[d.level - 1],
    '## Next steps',
    d.next,
    '## Leave and recognition',
    d.leave +
      ' days of annual leave. Please agree leave dates with your manager and record your request in People.',
    d.bonus
      ? 'Recommended recognition payment · ' +
        money(d.bonus) +
        '. This amount is subject to payroll and finance approval.'
      : 'No additional payment is proposed for this cycle.',
    'Please acknowledge receipt in the review workspace. Contact the People team if the supporting evidence is incomplete.',
  ].join('\n\n')
}
type SetupProps = PanelProps & { pick: string; onOpen: (id: string) => void; onBack: () => void }
function Setup({ state, member, update, pick, onOpen, onBack }: SetupProps) {
  const staff = staffDirectory(state)
  const [employee, setEmployee] = useState(
    staff.find((e) => e.id === pick) ?? staff.find((e) => e.id !== member) ?? staff[0],
  )
  const [year, setYear] = useState(yearNow())
  const [warning, setWarning] = useState('')
  const [objectives, setObjectives] = useState<Objective[]>(() => [newGoal()])
  const strategy = planning(state)
  const available = strategy.goals.filter((g) => g.annual.some((a) => a.year === year))
  const [manager, setManager] = useState(
    employee.manager || staff.find((e) => e.id !== employee.id)?.id || '',
  )
  const peers = staff.filter((e) => e.id !== employee.id && e.id !== manager)
  const patch = (id: string, change: Partial<Objective>) =>
    setObjectives((old) => old.map((g) => (g.id === id ? { ...g, ...change } : g)))
  const balance = (objs: Objective[]) =>
    setObjectives(
      objs.map((g, i) => ({
        ...g,
        weight: Math.floor(100 / objs.length) + (i === 0 ? 100 % objs.length : 0),
      })),
    )
  async function save(event: SubmitEvent<HTMLFormElement>) {
    const f = formData(event)
    const weights = names.map((n) => +f(n))
    const labels = scale.map((_, i) => f('label' + i))
    if (state.reviews?.cycles.some((c) => c.employee === employee.id && c.year === year))
      return setWarning('There is already an annual cycle for this colleague and year.')
    if (
      !f('name') ||
      labels.some((v) => !v) ||
      new Set(labels).size !== 5 ||
      new Set([employee.id, manager, f('peer')]).size !== 3
    )
      return setWarning('Enter a cycle name, three different participants and five distinct labels.')
    if (total(weights) !== 100 || total(objectives.map((g) => g.weight)) !== 100)
      return setWarning('Reviewer weights and objective weights must each total 100%.')
    if (objectives.some((o) => !o.result.trim() || !o.title.trim()))
      return setWarning('Each objective needs a title and success criteria.')
    const data: Cycle = {
      id: uid(),
      employee: employee.id,
      employeeName: employee.name,
      manager,
      peer: f('peer'),
      name: f('name'),
      deadline: f('deadline'),
      year,
      weights,
      labels,
      goals: objectives,
      ratings: [],
      decisions: [],
      evidence: [],
      phase: 'Self',
      acknowledged: '',
    }
    if (
      await update((d) => {
        d.reviews ??= { cycles: [] }
        d.reviews.cycles.unshift(data)
      }, 'Annual review opened')
    )
      onOpen(data.id)
  }
  return (
    <form className="suite suite-card" onSubmit={save}>
      <div className="suite-head">
        <h3>Set up an annual review</h3>
        <button type="button" className="suite-btn" onClick={onBack}>
          Cancel
        </button>
      </div>
      <div className="suite-form">
        <label>
          Colleague
          <select
            value={employee.id}
            onChange={(e) => {
              const selected = staff.find((o) => o.id === e.target.value)!
              setEmployee(selected)
              setManager(selected.manager || staff.find((o) => o.id !== selected.id)?.id || '')
            }}
          >
            {staff.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.unit}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cycle name
          <input required name="name" defaultValue="Annual performance review" maxLength={150} />
        </label>
        <label>
          Review year
          <input
            type="number"
            required
            min="1900"
            max="2200"
            value={year || ''}
            onChange={(e) => {
              setYear(+e.target.value)
              setObjectives((old) => old.map((g) => ({ ...g, goalId: '' })))
            }}
          />
        </label>
        <label>
          Feedback due
          <input key={year} type="date" name="deadline" required defaultValue={year + '-12-31'} />
        </label>
        <label>
          Manager
          <select value={manager} required onChange={(e) => setManager(e.target.value)}>
            {staff
              .filter((m) => m.id !== employee.id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Peer reviewer
          <select key={employee.id + manager} required name="peer">
            {peers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="suite-head rev-heading">
        <div className="suite-row">
          <h3>Objectives and evidence</h3>
          <HelpTip label="Objectives and evidence">
            Choose an annual priority or write a personal objective. Adding or removing an objective
            resets the weights to equal shares. Adjust them to total 100% before opening the cycle.
          </HelpTip>
        </div>
        <button
          type="button"
          disabled={objectives.length >= 12}
          onClick={() => balance([...objectives, newGoal()])}
          className="suite-btn"
        >
          <Plus size={14} /> Add objective
        </button>
      </div>

      {objectives.map((o, i) => (
        <section key={o.id} className="suite-form suite-card">
          <div className="wide suite-head">
            <strong>Objective {i + 1}</strong>
            {objectives.length > 1 && (
              <button
                className="str-link"
                type="button"
                onClick={() => balance(objectives.filter((g) => g.id !== o.id))}
              >
                Remove objective
              </button>
            )}
          </div>
          <label className="wide">
            Link to annual plan
            <select
              value={o.goalId}
              onChange={(e) => {
                const g = available.find((g) => g.id === e.target.value)
                const action = g?.annual.find((a) => a.year === year)
                patch(o.id, {
                  goalId: g?.id ?? '',
                  title: g?.title ?? '',
                  result:
                    g && action
                      ? action.task + ' ' + g.measure + ' · ' + action.target + ' ' + g.symbol
                      : '',
                })
              }}
            >
              <option value="">Personal objective</option>
              {available.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.unit} · {g.title} · {strategy.plans.find((p) => p.id === g.planId)?.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Objective title
            <input
              required
              maxLength={200}
              value={o.title}
              onChange={(e) => patch(o.id, { title: e.target.value })}
            />
          </label>
          <label>
            Objective weight (%)
            <input
              type="number"
              required
              min="1"
              max="100"
              value={o.weight || ''}
              onChange={(e) => patch(o.id, { weight: +e.target.value })}
            />
          </label>
          <label className="wide">
            Expected result and evidence
            <textarea
              required
              maxLength={1600}
              value={o.result}
              onChange={(e) => patch(o.id, { result: e.target.value })}
            />
          </label>
        </section>
      ))}
      <div className="suite-row rev-heading">
        <h3>Reviewer weights</h3>
        <HelpTip label="Reviewer weights">
          The three reviewers score each objective from 1 to 5. Their weighted scores inform the final
          decision, which requires human approval.
        </HelpTip>
      </div>
      <div className="rev-grid">
        {names.map((n, i) => (
          <label key={n}>
            {n} (%)
            <input name={n} type="number" required min="1" max="98" defaultValue={[20, 20, 60][i]} />
          </label>
        ))}
      </div>
      <details>
        <summary>Customise the five rating labels</summary>
        <div className="rev-grid">
          {scale.map((l, i) => (
            <label key={i}>
              Level {i + 1}
              <input name={'label' + i} maxLength={100} defaultValue={l} />
            </label>
          ))}
        </div>
      </details>
      <p className="suite-muted">Opening the review locks the weights and criteria.</p>
      {warning && (
        <p role="alert" className="str-warning">
          {warning}
        </p>
      )}
      <div className="suite-row">
        <button className="suite-btn primary">Open review cycle</button>
      </div>
    </form>
  )
}
export function Reviews(props: PanelProps) {
  const { state, update, member, id, go } = props
  const staff = staffDirectory(state)
  const person = (key: string) => staff.find((x) => x.id === key)?.name || 'Team member'
  const me = state.members.find((m) => m.id === member)
  const hr = ['Executive Director', 'People Officer'].includes(me?.role ?? '')
  const cycles = state.reviews?.cycles ?? []
  const current =
    cycles.find((c) => c.id === id) ??
    cycles.filter((c) => c.employee === id).sort((a, b) => b.year - a.year)[0]
  const [selected, setSelected] = useState(current?.id ?? '')
  const [setup, setSetup] = useState<boolean>(!!id && !current && hr && staff.some((x) => x.id === id))
  const [edit, setEdit] = useState(false)
  const [warning, warn] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const r = cycles.find((c) => c.id === selected)
  const open = (key: string) => {
    setSetup(false)
    setSelected(key)
    setEdit(false)
    warn('')
    setMessage('')
  }
  if (setup && hr)
    return (
      <div className="suite str-review">
        <Setup {...props} pick={id} onOpen={open} onBack={() => open('')} />
      </div>
    )
  if (!r)
    return (
      <div className="suite str-review">
        <div className="suite-head">
          <div>
            <h3>Annual reviews</h3>
          </div>
          {hr && (
            <button className="suite-btn primary" onClick={() => setSetup(true)}>
              <Plus size={16} /> New annual review
            </button>
          )}
        </div>
        <div className="suite-stats">
          <div>
            <small>Awaiting my feedback</small>
            <strong>{cycles.filter((c) => assignedStep(c, member) === c.phase).length}</strong>
          </div>
          <div>
            <small>Active cycles</small>
            <strong>{cycles.filter((c) => !closed(c)).length}</strong>
          </div>
          <div>
            <small>Past due</small>
            <strong>{cycles.filter((c) => !closed(c) && c.deadline < today()).length}</strong>
          </div>
          <div>
            <small>Results released</small>
            <strong>{cycles.filter(closed).length}</strong>
          </div>
        </div>
        <DataTable
          rows={cycles}
          title={hr ? 'All review cycles' : 'My review assignments'}
          empty={
            hr
              ? 'Open a review to assign objectives and invite reviewers.'
              : 'You have no review assignments yet.'
          }
          columns={[
            {
              key: 'person',
              label: 'Colleague',
              value: (c) => c.employeeName,
              render: (c) => (
                <button className="str-link" onClick={() => open(c.id)}>
                  {c.employeeName}
                </button>
              ),
            },
            { key: 'year', label: 'Year', value: (c) => c.year, filter: true },
            {
              key: 'unit',
              label: 'Unit',
              value: (c) => staff.find((s) => s.id === c.employee)?.unit ?? '—',
              filter: true,
            },
            { key: 'deadline', label: 'Due date', value: (c) => c.deadline },
            {
              key: 'step',
              label: 'Stage',
              value: (c) => c.phase,
              filter: true,
              render: (c) => <span className="suite-pill">{c.phase}</span>,
            },
            {
              key: 'role',
              label: 'My role',
              value: (c) => assignedStep(c, member) || 'Moderator',
              filter: true,
            },
            {
              key: 'result',
              label: 'Outcome',
              value: (c) => (c.decisions.at(-1) ? c.labels[c.decisions.at(-1)!.level - 1] : '—'),
            },
          ]}
          actions={(c) => [{ label: 'Open review', run: () => open(c.id) }]}
        />
        <section className="suite-card">
          <div className="suite-row">
            <h3>Assessment process</h3>
            <HelpTip label="Assessment process">
              People staff may enter feedback on behalf of a reviewer. Each response names the recorder.
              Managers see their assigned reviews. Peers see only shared evidence and their own feedback.
            </HelpTip>
          </div>
          <ol className="rev-steps">
            {reviewSteps.map((name, i) => (
              <li key={name}>
                <span>{i + 1}</span>
                {name}
              </li>
            ))}
          </ol>
        </section>
      </div>
    )
  const role = assignedStep(r, member)
  const active = names.includes(r.phase)
  const canRate = active && (hr || role === r.phase)
  const plan = planning(state)
  const weighted = weightedReview(r)
  const level = weighted === null ? 0 : Math.round(weighted)
  const outcome = r.decisions.at(-1)
  const linked = contractFor(state, r.employee)
  const assigned = r.phase === 'Self' ? r.employee : r.phase === 'Peer' ? r.peer : r.manager
  const updateCycle = async (change: (data: Cycle) => void, status: string) => {
    const ok = await update((d) => change(d.reviews!.cycles.find((c) => c.id === r.id)!), status)
    if (ok) {
      warn('')
      setEdit(false)
      setMessage(status)
    }
    return ok
  }
  const warningBox = warning && (
    <p role="alert" className="str-warning">
      {warning}
    </p>
  )
  async function attach(ev: SubmitEvent<HTMLFormElement>) {
    const get = formData(ev),
      form = ev.currentTarget
    const file = new FormData(form).get('attachment')
    const evidence: Evidence = {
      id: uid(),
      objective: get('objective'),
      by: member,
      at: now(),
      note: get('note'),
      ref: get('reference'),
      shared: role === 'Peer' || get('shared') === 'on',
    }
    if (!evidence.note) return warn('Describe what this evidence demonstrates.')
    if (file instanceof File && file.name) {
      if (!file.size || file.size > 72 * 1024 || !/(\.(pdf|png|jpe?g|txt))$/i.test(file.name))
        return warn('Use a PDF, JPG, PNG or text file up to 72 KB, or record its reference instead.')
      const existing = cycles
        .flatMap((c) => c.evidence)
        .reduce((n, e) => n + (e.file?.data.length ?? 0), 0)
      if (existing + (file.size * 4) / 3 > 450000)
        return warn('The attachment allowance is full. Use a file reference instead.')
      const bytes = new Uint8Array(await file.arrayBuffer())
      let text = ''
      for (const b of bytes) text += String.fromCharCode(b)
      evidence.file = { name: file.name, data: btoa(text) }
    }
    if (await updateCycle((c) => c.evidence.push(evidence), 'Evidence attached')) form.reset()
  }
  async function rate(ev: SubmitEvent<HTMLFormElement>) {
    const get = formData(ev)
    if (!r || !canRate) return
    const answers = r.goals.map((g) => ({ id: g.id, score: +get(g.id), note: get('note-' + g.id) }))
    if (answers.some((a) => !a.note)) return warn('Explain each rating using the agreed evidence.')
    if (!r.evidence.length) return warn('Attach evidence before submitting feedback.')
    const rating = { id: r.phase, by: member, at: now(), answers }
    await updateCycle((c) => {
      c.ratings.push(rating)
      c.phase = nextRound(r)
    }, 'Feedback recorded')
  }
  async function release(ev: SubmitEvent<HTMLFormElement>) {
    const f = formData(ev)
    if (!hr || !weighted || !r) return
    const decision: Decision = {
      id: uid(),
      by: member,
      at: now(),
      level: +f('level'),
      reason: f('reason'),
      reference: f('reference'),
      bonus: +f('bonus'),
      leave: +f('leave'),
      next: f('next'),
      message: f('message'),
    }
    if (!decision.reason || !decision.next || !decision.reference || !decision.message)
      return warn('Document the decision, evidence, development steps and letter.')
    await updateCycle((c) => {
      c.decisions.push(decision)
      c.phase = 'Released'
      c.acknowledged = ''
    }, 'Result released to the employee')
  }
  return (
    <div className="suite str-review">
      <div className="suite-head">
        <button className="suite-btn" onClick={() => open('')}>
          <ArrowLeft size={15} /> All reviews
        </button>
        <span role="status" className="suite-muted">
          {message}
        </span>
      </div>
      <header className="suite-card str-banner">
        <div className="suite-head">
          <h2>
            {r.employeeName} · {r.year}
          </h2>
          <span className="suite-pill">{r.phase}</span>
        </div>
        <p>
          {r.name} · Feedback due {r.deadline}
        </p>
        <ol className="rev-steps">
          {reviewSteps.map((name, i) => (
            <li key={name} aria-current={r.phase === name ? 'step' : undefined}>
              <span>{i < reviewSteps.indexOf(r.phase) ? <Check size={13} /> : i + 1}</span>
              {name}
            </li>
          ))}
        </ol>
        <p className="suite-muted">
          Manager · {person(r.manager)}　 Peer · {person(r.peer)}　 Weights ·{' '}
          {names.map((n, i) => n + ' ' + r.weights[i] + '%').join(' / ')}
        </p>
      </header>
      {outcome && !edit && (
        <section className="suite-card">
          <div className="suite-head">
            <h3>Annual result · {r.labels[outcome.level - 1]}</h3>
            <div className="suite-row">
              <button
                className="suite-btn"
                onClick={() =>
                  prepareDocument(go, {
                    title: r.year + ' annual review outcome',
                    recipient: r.employeeName,
                    kind: 'Letter',
                    reference: 'REV-' + r.id.slice(0, 8),
                    body: letter(r, outcome),
                  })
                }
              >
                <FileText size={15} /> Prepare outcome letter
              </button>
              {hr && (
                <button
                  className="suite-btn"
                  onClick={() => {
                    warn('')
                    setEdit(true)
                  }}
                >
                  Revise with evidence
                </button>
              )}
            </div>
          </div>
          <p>{outcome.reason}</p>
          <p className="rev-outcome">{letter(r, outcome)}</p>
          {r.acknowledged ? (
            <p>Acknowledged on {showDate(r.acknowledged)}</p>
          ) : role === 'Self' || hr ? (
            <button
              className="suite-btn primary"
              onClick={() =>
                updateCycle((c) => {
                  c.phase = 'Acknowledged'
                  c.acknowledged = now()
                }, 'Receipt recorded')
              }
            >
              {role === 'Self' ? 'Acknowledge receipt' : 'Record employee acknowledgement'}
            </button>
          ) : null}
          {hr && r.decisions.length > 0 && (
            <details>
              <summary>Decision history ({r.decisions.length})</summary>
              {r.decisions.map((d) => (
                <blockquote key={d.id}>
                  {showDate(d.at)} · {person(d.by)} · {r.labels[d.level - 1]}
                  <p>{d.reason}</p>
                  <p>Evidence · {d.reference}</p>
                  <p>
                    {money(d.bonus)} · {d.leave} days
                  </p>
                </blockquote>
              ))}
            </details>
          )}
        </section>
      )}
      <section className="suite-card">
        <h3>Objectives and evidence</h3>
        {r.goals.map((g) => {
          const goal = plan.goals.find((s) => s.id === g.goalId)
          const indicator = goal?.annual.some((a) => a.year === r.year)
            ? annualResult(goal, plan, r.year)
            : null
          return (
            <div className="suite rev-heading" key={g.id}>
              <div className="suite-head">
                <strong>{g.title}</strong>
                <span>{g.weight}%</span>
              </div>
              <p>{g.result}</p>
              {indicator && (
                <p className="suite-muted">
                  Unit indicator · {indicator.measure} ·{' '}
                  {indicator.actual === null ? 'Not reported' : indicator.actual.toFixed(1)} /{' '}
                  {indicator.target} {indicator.symbol}
                </p>
              )}
              {r.evidence
                .filter((e) => e.objective === g.id)
                .map((e) => (
                  <blockquote key={e.id}>
                    <small>
                      {person(e.by)} · {showDate(e.at)} ·{' '}
                      {e.shared ? 'Shared with peer' : 'Team review only'}
                    </small>
                    <p>{e.note}</p>
                    {e.ref && <p>{e.ref}</p>}
                    {e.file && (
                      <button className="suite-btn" onClick={() => downloadFile(e.file!)}>
                        <Download size={14} /> {e.file.name}
                      </button>
                    )}
                  </blockquote>
                ))}
            </div>
          )
        })}
        {active && (
          <form
            className="suite-form rev-heading"
            onSubmit={async (e) => {
              setBusy(true)
              try {
                await attach(e)
              } finally {
                setBusy(false)
              }
            }}
          >
            <label className="wide">
              Attach evidence to
              <select name="objective">
                {r.goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="wide">
              Evidence note
              <textarea required name="note" maxLength={1500} />
            </label>
            <label>
              File or project reference
              <input name="reference" maxLength={400} />
            </label>
            <label>
              Attachment · 72 KB maximum
              <input type="file" name="attachment" accept=".pdf,.png,.jpg,.jpeg,.txt" />
            </label>
            <div className="suite-row wide">
              {role !== 'Peer' && (
                <label>
                  <input style={{ width: 'auto' }} type="checkbox" name="shared" defaultChecked /> Share
                  this evidence with the peer
                </label>
              )}
              <button className="suite-btn" disabled={busy}>
                <Paperclip size={14} /> Attach evidence
              </button>
            </div>
          </form>
        )}
        {active && warningBox}
      </section>
      {r.ratings.length > 0 && (
        <section className="suite-card">
          <div className="suite-head">
            <h3>Submitted feedback</h3>
            {weighted !== null && (
              <span className="suite-pill">Weighted result · {weighted.toFixed(2)} / 5</span>
            )}
          </div>
          {r.ratings.map((rating) => (
            <details key={rating.id}>
              <summary>
                {rating.id} · {scoreOf(r, rating).toFixed(2)} / 5
              </summary>
              <p>
                Recorded by {person(rating.by)} on {showDate(rating.at)}
              </p>
              {rating.answers.map((a) => (
                <blockquote key={a.id}>
                  <strong>
                    {r.goals.find((g) => g.id === a.id)?.title} · {a.score} / 5
                  </strong>
                  <p>{a.note}</p>
                </blockquote>
              ))}
            </details>
          ))}
          <p className="suite-muted">
            Each score is the weighted average of the objectives. The combined result uses the three
            reviewer weights.
          </p>
        </section>
      )}
      {canRate ? (
        <form className="suite-card suite" key={r.id + r.phase} onSubmit={rate}>
          <h3>
            {r.phase} assessment · {person(assigned)}
          </h3>
          {assigned !== member && (
            <p className="suite-muted">
              Recording feedback on behalf of {person(assigned)} as {person(member)}.
            </p>
          )}
          {r.goals.map((g) => (
            <div className="suite-form" key={g.id}>
              <label>
                {g.title} · Rating
                <select name={g.id} required defaultValue="">
                  <option value="" disabled>
                    Choose a level
                  </option>
                  {r.labels.map((l, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1} · {l}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Supporting observations
                <textarea required name={'note-' + g.id} maxLength={1600} />
              </label>
            </div>
          ))}
          {!r.evidence.length && <p>Attach evidence for review before submitting.</p>}
          <div className="suite-row">
            <button className="suite-btn primary" disabled={!r.evidence.length || busy}>
              Submit {r.phase.toLowerCase()} assessment
            </button>
            <small>Submitted feedback is locked.</small>
          </div>
        </form>
      ) : active ? (
        <p className="suite-card">
          Waiting for the {r.phase.toLowerCase()} assessment from {person(assigned)}.
        </p>
      ) : null}
      {weighted !== null && hr && (r.phase === 'Moderation' || edit) && (
        <form className="suite-card suite-form" onSubmit={release}>
          <h3 className="wide">
            {edit ? 'Review a previous decision' : 'Moderation and annual decision'}
          </h3>
          <p className="wide">
            Weighted result {weighted.toFixed(2)} / 5 · nearest level {r.labels[level - 1]}. Select a
            final level after checking the evidence. Changes preserve the earlier decision.
          </p>
          <label>
            Final level
            <select required name="level" defaultValue={outcome?.level ?? ''}>
              <option value="" disabled>
                Select an outcome
              </option>
              {r.labels.map((l, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} · {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Decision evidence
            <input
              required
              name="reference"
              placeholder="Audit reference, work sample or review note"
              maxLength={400}
            />
          </label>
          <label className="wide">
            Reasons for this decision
            <textarea required name="reason" maxLength={1600} />
          </label>
          <label>
            Recommended bonus (FCFA)
            <input
              name="bonus"
              type="number"
              min="0"
              max="1000000000000"
              defaultValue={outcome?.bonus ?? 0}
              required
            />
          </label>
          <label>
            Annual leave (days)
            <input
              name="leave"
              type="number"
              min="0"
              step="0.5"
              max="366"
              required
              defaultValue={outcome?.leave ?? linked?.leave}
            />
          </label>
          <label className="wide">
            Development steps and support
            <textarea required name="next" maxLength={2000} defaultValue={outcome?.next} />
          </label>
          <label className="wide">
            Message for the employee
            <textarea
              required
              name="message"
              maxLength={1800}
              defaultValue={
                outcome?.message ??
                'Thank you for reviewing the year with your colleagues. We have considered the agreed objectives and supporting evidence.'
              }
            />
          </label>
          {warningBox}
          <div className="wide suite-row">
            <button className="suite-btn primary">Release result</button>
            {edit && (
              <button type="button" className="suite-btn" onClick={() => setEdit(false)}>
                Cancel
              </button>
            )}
            <span className="suite-muted">Available in the employee’s workspace. No email is sent.</span>
          </div>
        </form>
      )}
      {r.phase === 'Moderation' && !hr && <p>Awaiting a final decision from the People team.</p>}
    </div>
  )
}
