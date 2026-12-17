import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  Circle,
  CircleCheck,
  CircleAlert,
  Clock,
  ClipboardCheck,
  Pencil,
  Plus,
  UserRound,
} from 'lucide-react'
import { DataTable } from './DataTable'
import { HelpTip } from './HelpTip'
import {
  context,
  editPeople,
  type OnboardingPlan as Plan,
  type OnboardingTask as Task,
} from './people-model'
import { today, uid, type PanelProps } from './model'
import { onboardingPlan } from '../../scripts/hr.mjs'
import './onboarding.css'

type Props = { p: PanelProps; employee: string }
const progress = (plan: Plan) => plan.tasks.filter((t) => t.status === 'Done').length
const overdue = (t: Task) => t.status !== 'Done' && t.due < today()
const date = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
const open = (p: PanelProps, employee = '') =>
  p.go('people', employee ? 'onboarding-' + employee : 'onboarding')
const assigned = (p: PanelProps, plan: Plan) =>
  plan.tasks.filter((t) => t.status !== 'Done' && t.assignee === p.member).length
const stateName = (plan: Plan) =>
  plan.tasks.every((t) => t.status === 'Done')
    ? 'Complete'
    : plan.tasks.some((t) => t.status === 'Blocked')
      ? 'Blocked'
      : plan.tasks.some(overdue)
        ? 'Overdue'
        : plan.starts > today()
          ? 'Preparing'
          : 'In progress'
const defaultOwner = (p: PanelProps, employee: string) =>
  p.state.members.find((m) => m.role === 'People Officer' && m.id !== employee)?.id ??
  p.state.members.find((m) => m.role === 'Executive Director' && m.id !== employee)?.id ??
  ''

export function OwnerPicker({ p, employee, owner }: Props & { owner?: string }) {
  return (
    <label>
      Onboarding owner
      <select name="owner" required defaultValue={owner ?? defaultOwner(p, employee)}>
        <option value="">Choose an owner</option>
        {p.state.members
          .filter((m) => m.id !== employee)
          .map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {m.role}
            </option>
          ))}
      </select>
    </label>
  )
}

function Bar({ plan }: { plan: Plan }) {
  const done = progress(plan)
  return (
    <div className="ob-progress">
      <progress value={done} max={plan.tasks.length} aria-label="Milestones complete" />
      <span>
        {done} / {plan.tasks.length}
      </span>
    </div>
  )
}

export function OnboardingSummary({ p, employee }: Props) {
  const { people, person, hr } = context(p)
  const plan = people.onboarding?.find((r) => r.employee === employee)
  if (!plan && !hr) return null
  return (
    <section className="suite-card ob-summary" aria-label="Onboarding summary">
      <div className="suite-head">
        <div className="suite-row">
          <ClipboardCheck size={19} />
          <h3>Onboarding</h3>
          {plan && <span className="suite-pill">{stateName(plan)}</span>}
        </div>
        {plan && <strong>Owner · {person(plan.owner)}</strong>}
        {plan && <Bar plan={plan} />}
        <button className="suite-btn" onClick={() => open(p, employee)}>
          {plan ? 'View onboarding' : 'Start onboarding'}
        </button>
      </div>
    </section>
  )
}

function PlanForm({ p, employee, plan, cancel }: Props & { plan?: Plan; cancel: () => void }) {
  const { people, staff } = context(p)
  const [selected, choose] = useState(employee)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const available = staff.filter((m) => !people.onboarding?.some((r) => r.employee === m.id))
  const starter = staff.find((m) => m.id === selected)
  const starts = plan?.starts ?? people.contracts.find((c) => c.employee === selected)?.starts ?? today()
  return (
    <section className="suite-card ob-form">
      <div className="suite-row">
        <h2>{plan ? 'Edit onboarding' : 'Start onboarding'}</h2>
        <HelpTip label="Onboarding responsibilities">
          The owner coordinates the whole plan. A new plan includes six milestones from preparation to
          the first-month check-in. You can adjust each assignment and date. Changing this start date
          moves unfinished milestones by the same number of days. Contract dates stay unchanged.
        </HelpTip>
      </div>
      <form
        className="suite-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!starter || busy) return
          const f = new FormData(event.currentTarget)
          const owner = String(f.get('owner')),
            start = String(f.get('starts'))
          if (!owner || owner === selected)
            return setError('Choose a different member to oversee onboarding.')
          const delta = Date.parse(start) - Date.parse(starts)
          const tasks = plan?.tasks.map((t) =>
            t.status === 'Done'
              ? t
              : {
                  ...t,
                  due: new Date(Date.parse(t.due) + delta).toISOString().slice(0, 10),
                  assignee: f.has('transfer') && t.assignee === plan.owner ? owner : t.assignee,
                },
          )
          if (tasks?.some((t) => !/^\d{4}-\d{2}-\d{2}$/.test(t.due)))
            return setError('Choose a start date that keeps milestones within a valid year.')
          setBusy(true)
          const ok = await p.update(
            (state) => {
              const people = editPeople(state)
              const plans = (people.onboarding ??= [])
              if (plan && tasks)
                Object.assign(
                  plans.find((r) => r.employee === selected)!,
                  { owner, starts: start, tasks },
                )
              else plans.unshift(onboardingPlan(state.members, selected, owner, start, starter.manager))
            },
            plan ? 'Onboarding plan updated' : 'Onboarding plan created',
          )
          setBusy(false)
          if (ok) {
            if (plan) cancel()
            else open(p, selected)
          }
        }}
      >
        {employee ? (
          <strong className="wide">
            {starter?.name} · {starter?.role}
          </strong>
        ) : (
          <label className="wide">
            Employee
            <select required value={selected} onChange={(e) => choose(e.target.value)}>
              <option value="">Select a colleague</option>
              {available.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.role}
                </option>
              ))}
            </select>
          </label>
        )}
        <OwnerPicker key={selected} p={p} employee={selected} owner={plan?.owner} />
        <label>
          Onboarding start
          <input
            key={selected}
            type="date"
            required
            name="starts"
            min="1900-01-01"
            max="9998-12-31"
            defaultValue={starts}
          />
        </label>
        {plan && (
          <label className="wide">
            <input type="checkbox" name="transfer" defaultChecked />
            Transfer the previous owner’s unfinished tasks if the owner changes
          </label>
        )}
        {error && (
          <p role="alert" className="wide">
            {error}
          </p>
        )}
        <div className="suite-row wide">
          <button className="suite-btn primary" disabled={busy || !starter}>
            {plan ? 'Save plan' : 'Create plan'}
          </button>
          <button type="button" className="suite-btn" disabled={busy} onClick={cancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

const states = { 'To do': Circle, 'In progress': Clock, Blocked: CircleAlert, Done: CircleCheck }
function MilestoneForm({
  p,
  plan,
  task,
  manage,
  cancel,
}: {
  p: PanelProps
  plan: Plan
  task?: Task
  manage: boolean
  cancel: () => void
}) {
  const { person } = context(p)
  const [status, setStatus] = useState<Task['status']>(task?.status ?? 'To do')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const options = p.state.members.map((m) => m.id)
  if (!options.includes(plan.employee)) options.unshift(plan.employee)
  return (
    <form
      aria-label="Milestone details"
      className="suite-form ob-edit"
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        const f = new FormData(event.currentTarget)
        const note = String(f.get('note')).trim()
        const title = manage ? String(f.get('title')).trim() : task!.title
        if (!title) return setError('Enter a milestone title.')
        if (status === 'Blocked' && !note) return setError('Tell the owner what is blocking this task.')
        const row: Task = {
          id: task?.id ?? uid(),
          title,
          status,
          note,
          due: manage ? String(f.get('due')) : task!.due,
          assignee: manage ? String(f.get('assignee')) : task!.assignee,
          completedBy: status === 'Done' ? task?.completedBy || p.member : '',
          completedOn: status === 'Done' ? task?.completedOn || today() : '',
        }
        setBusy(true)
        const ok = await p.update(
          (s) => {
            const target = editPeople(s).onboarding!.find((r) => r.id === plan.id)!
            if (task)
              Object.assign(
                target.tasks.find((t) => t.id === task.id)!,
                row,
              )
            else target.tasks.push(row)
          },
          task ? 'Onboarding milestone updated' : 'Onboarding milestone added',
        )
        setBusy(false)
        if (ok) cancel()
      }}
    >
      {manage && (
        <>
          <label className="wide">
            Milestone
            <input name="title" maxLength={140} required defaultValue={task?.title} />
          </label>
          <label>
            Assigned to
            <select name="assignee" required defaultValue={task?.assignee ?? plan.owner}>
              {options.map((id) => (
                <option key={id} value={id}>
                  {person(id)}
                  {id === plan.employee ? ' · New starter' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input
              type="date"
              name="due"
              min="1900-01-01"
              max="9999-12-31"
              required
              defaultValue={task?.due ?? plan.starts}
            />
          </label>
        </>
      )}
      <label>
        Milestone status
        <select value={status} onChange={(e) => setStatus(e.target.value as Task['status'])}>
          {Object.keys(states).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label className="wide">
        Shared update{status === 'Blocked' ? ' · Required' : ''}
        <textarea
          name="note"
          rows={2}
          maxLength={1000}
          required={status === 'Blocked'}
          defaultValue={task?.note}
          placeholder={
            status === 'Blocked'
              ? 'What support is needed?'
              : 'Visible to the colleague, manager, owner, assignee and People team'
          }
        />
      </label>
      {error && (
        <p role="alert" className="wide">
          {error}
        </p>
      )}
      <div className="suite-row wide">
        <button className="suite-btn primary" disabled={busy}>
          <Check size={16} />
          Save milestone
        </button>
        <button className="suite-btn" type="button" disabled={busy} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function PlanDetail({ p, plan }: { p: PanelProps; plan: Plan }) {
  const { person, hr, staff } = context(p)
  const colleague = staff.find((m) => m.id === plan.employee)!
  const manage = hr || plan.owner === p.member
  const partial = !manage && plan.employee !== p.member && colleague.manager !== p.member
  const [edit, setEdit] = useState('')
  const [mine, setMine] = useState(false)
  const close = () => setEdit('')
  const tasks = plan.tasks
    .filter((t) => !mine || t.assignee === p.member)
    .sort((a, b) => a.due.localeCompare(b.due))
  if (edit === 'plan') return <PlanForm p={p} plan={plan} employee={plan.employee} cancel={close} />
  return (
    <>
      <section className="suite-card ob-info">
        <div className="suite-head">
          <div>
            <div className="suite-row">
              <h2>{colleague.name}</h2>
              <span className="suite-pill">{partial ? 'Your assignments' : stateName(plan)}</span>
            </div>
            <p className="suite-muted">
              {colleague.role} · {colleague.location}
            </p>
          </div>
          <div className="suite-row hr-actions">
            <button className="suite-btn" onClick={() => open(p)}>
              <ArrowLeft size={16} />
              All plans
            </button>
            <button className="suite-btn" onClick={() => p.go('people', plan.employee)}>
              <UserRound size={16} />
              Employee profile
            </button>
            {hr && (
              <button className="suite-btn" onClick={() => setEdit('plan')}>
                <Pencil size={15} />
                Edit plan
              </button>
            )}
          </div>
        </div>
        <div className="ob-details">
          <div>
            <small>Onboarding owner</small>
            <strong>{person(plan.owner)}</strong>
          </div>
          <div>
            <small>Line manager</small>
            <strong>{person(colleague.manager)}</strong>
          </div>
          <div>
            <small>Starts</small>
            <strong>{date(plan.starts)}</strong>
          </div>
          <div>
            <small>{partial ? 'Your progress' : 'Overall progress'}</small>
            <Bar plan={plan} />
          </div>
        </div>
      </section>
      <section className="suite-card ob-steps" aria-label="Onboarding milestones">
        <div className="suite-head">
          <div className="suite-row">
            <h3>{partial ? 'Your milestones' : 'Milestones'}</h3>
            <HelpTip label="About milestones">
              The owner coordinates onboarding. Each assignee can report progress, explain a blocker or
              mark their task done. Shared updates are visible to the employee and their manager. All
              milestones must be done to complete the plan.
            </HelpTip>
          </div>
          <div className="suite-row">
            {!partial && (
              <button
                className="suite-btn"
                aria-pressed={mine}
                onClick={() => {
                  close()
                  setMine(!mine)
                }}
              >
                Assigned to me
              </button>
            )}
            {manage && plan.tasks.length < 60 && (
              <button
                className="suite-btn primary"
                onClick={() => {
                  setMine(false)
                  setEdit('new')
                }}
              >
                <Plus size={16} />
                Add milestone
              </button>
            )}
          </div>
        </div>
        {edit === 'new' && manage && <MilestoneForm p={p} plan={plan} manage cancel={close} />}
        {!tasks.length && <p>No milestones assigned to you.</p>}
        <ol>
          {tasks.map((t) => {
            const Icon = states[t.status]
            const canUpdate = manage || t.assignee === p.member
            return (
              <li key={t.id}>
                <div className="ob-item">
                  <div className="ob-name">
                    <strong>{t.title}</strong>
                    <small>
                      {person(t.assignee)}
                      {t.status === 'Done'
                        ? ' · Completed by ' + person(t.completedBy) + ' on ' + date(t.completedOn)
                        : ''}
                    </small>
                    {t.note && <p className="hr-preserve">{t.note}</p>}
                  </div>
                  <span className={overdue(t) ? 'ob-late' : ''}>
                    {overdue(t) ? 'Overdue · ' : ''}
                    {date(t.due)}
                  </span>
                  <span className="ob-state" data-state={t.status}>
                    <Icon size={15} />
                    {t.status}
                  </span>
                  {canUpdate && (
                    <button
                      className="suite-btn"
                      aria-label={'Update ' + t.title}
                      aria-expanded={edit === t.id}
                      onClick={() => setEdit(edit === t.id ? '' : t.id)}
                    >
                      <Pencil size={14} />
                      {edit === t.id ? 'Close' : 'Update'}
                    </button>
                  )}
                </div>
                {canUpdate && edit === t.id && (
                  <MilestoneForm p={p} plan={plan} task={t} manage={manage} cancel={close} />
                )}
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}

export function Onboarding({ p, employee }: Props) {
  const { hr, people, person, staff } = context(p)
  const plans = people.onboarding ?? []
  const [create, setCreate] = useState(false)
  const plan = plans.find((r) => r.employee === employee)
  if (plan) return <PlanDetail p={p} plan={plan} />
  if ((employee && !staff.some((m) => m.id === employee)) || (employee && !hr))
    return (
      <section className="suite-card">
        <h2>Onboarding plan unavailable</h2>
        <div>
          <button className="suite-btn" onClick={() => open(p)}>
            All plans
          </button>
        </div>
      </section>
    )
  if (hr && (create || employee))
    return (
      <PlanForm
        p={p}
        employee={employee}
        cancel={() => (employee ? p.go('people', employee) : setCreate(false))}
      />
    )
  const all = plans.flatMap((r) => r.tasks)
  const rows = plans.map((r) => ({
    ...r,
    full:
      hr ||
      r.employee === p.member ||
      r.owner === p.member ||
      staff.find((m) => m.id === r.employee)?.manager === p.member,
  }))
  return (
    <>
      <div className="suite-head">
        <div className="suite-row">
          <h2>Onboarding</h2>
          <HelpTip label="About onboarding">
            {hr
              ? 'Accepted offers generate plans automatically. Use Start onboarding for a colleague who already has a profile.'
              : 'You can see your plan, those you manage and milestones assigned to you. Other people’s private employment details stay with the People team.'}
          </HelpTip>
        </div>
        {hr && staff.some((m) => !plans.some((r) => r.employee === m.id)) && (
          <button className="suite-btn primary" onClick={() => setCreate(true)}>
            <Plus size={16} />
            Start onboarding
          </button>
        )}
      </div>
      {plans.length > 0 && (
        <div className="suite-stats">
          <div>
            <small>Plans you own</small>
            <strong>
              {plans.filter((r) => r.owner === p.member && stateName(r) !== 'Complete').length}
            </strong>
          </div>
          <div>
            <small>Your open tasks</small>
            <strong>{plans.reduce((n, r) => n + assigned(p, r), 0)}</strong>
          </div>
          <div>
            <small>Blocked tasks</small>
            <strong>{all.filter((t) => t.status === 'Blocked').length}</strong>
          </div>
          <div>
            <small>Overdue tasks</small>
            <strong>{all.filter(overdue).length}</strong>
          </div>
        </div>
      )}
      <DataTable
        title="Onboarding plans"
        rows={rows}
        empty={
          hr
            ? 'Start a plan for an existing colleague or convert an accepted offer.'
            : 'No onboarding assignments yet.'
        }
        columns={[
          {
            key: 'employee',
            label: 'Employee',
            value: (r) => person(r.employee),
            render: (r) => (
              <button className="hr-link" onClick={() => open(p, r.employee)}>
                {person(r.employee)}
              </button>
            ),
          },
          { key: 'owner', label: 'Owner', filter: true, value: (r) => person(r.owner) },
          { key: 'start', label: 'Start date', value: (r) => r.starts, render: (r) => date(r.starts) },
          {
            key: 'progress',
            label: 'Progress',
            value: (r) => Math.round((progress(r) * 100) / r.tasks.length),
            render: (r) => <Bar plan={r} />,
          },
          {
            key: 'status',
            label: 'Status',
            filter: true,
            value: (r) => (r.full ? stateName(r) : 'Assigned tasks'),
          },
          { key: 'mine', label: 'My open tasks', value: (r) => assigned(p, r) },
        ]}
        actions={(r) => [
          { label: 'View onboarding', run: () => open(p, r.employee) },
          { label: 'Employee profile', run: () => p.go('people', r.employee) },
        ]}
      />
    </>
  )
}
