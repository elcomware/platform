import { HelpTip } from './HelpTip'
import { useBoardCards } from './BoardCards'
import { useEffect, useRef, useState, type SubmitEvent, type ReactNode } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDashed,
  CircleDot,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Folder,
  Inbox,
  Kanban,
  List,
  LockKeyhole,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  TriangleAlert,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import {
  now,
  today,
  uid,
  type PanelProps,
  type Task,
  type Project,
  type Version,
  type Member,
} from './model'
import { DataTable } from './DataTable'
import { waitsFor, planFor, initialBase, approvedBase, measures } from './projectMeasures'
import './delivery.css'

const lanes: Task['status'][] = ['Backlog', 'To do', 'In progress', 'Review', 'Done']
const phases: Project['stage'][] = ['Discover', 'Develop', 'Deploy', 'Complete']
const priorities: Task['priority'][] = ['Low', 'Medium', 'High']
const laneIcons = [CircleDashed, Circle, CircleDot, ClipboardCheck, CheckCircle2]
const phaseTones = ['dl-blue', 'dl-warm', '', 'dl-green']
const taskTones = ['', '', 'dl-blue', 'dl-warm', 'dl-green']
const date = (iso: string, year = false) =>
  iso
    ? new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'short',
        ...(year ? { year: 'numeric' } : {}),
      })
    : 'No due date'
const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((i) => i[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
const input = (data: FormData, key: string) => String(data.get(key) ?? '').trim()
const safeLink = (url: string) => {
  try {
    const resolved = new URL(url, location.origin)
    return ['https:', 'http:'].includes(resolved.protocol) &&
      ((url.startsWith('/') && !url.startsWith('//') && resolved.origin === location.origin) ||
        /^https?:\/\//i.test(url))
      ? resolved.href
      : null
  } catch {
    return null
  }
}
function Person({ user }: { user?: Member }) {
  return (
    <span className="dl-inline">
      <span className="dl-avatar" aria-hidden="true">
        {user ? initials(user.name) : <UserRound size={15} />}
      </span>
      <span>{user?.name ?? 'Unassigned'}</span>
    </span>
  )
}
function Progress({ tasks }: { tasks: Task[] }) {
  const done = tasks.filter((t) => t.status === 'Done').length
  return (
    <div className="dl-progress">
      <div aria-hidden="true">
        <i style={{ width: (tasks.length ? (100 * done) / tasks.length : 0) + '%' }} />
      </div>
      <small>
        {done} of {tasks.length} done
      </small>
    </div>
  )
}
function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="dl-empty">
      <Folder size={25} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
function SearchInput({
  text,
  setText,
  label,
}: {
  text: string
  setText: (v: string) => void
  label: string
}) {
  return (
    <label className="dl-search">
      <Search size={16} />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={label}
        placeholder={label}
      />
    </label>
  )
}
function Phase({ stage }: { stage: Project['stage'] }) {
  return <span className={'dl-badge ' + phaseTones[phases.indexOf(stage)]}>{stage}</span>
}
function readyForHandover(project: Project, tasks: Task[]) {
  return (
    !tasks.some((task) => task.projectId === project.id && task.status !== 'Done') &&
    !project.versions.some((version) => version.shared && version.status === 'Changes requested')
  )
}
function Status({ version }: { version: Version }) {
  return (
    <span
      className={
        'dl-badge ' +
        (version.status === 'Approved'
          ? 'dl-green'
          : version.status === 'Changes requested'
            ? 'dl-red'
            : 'dl-warm')
      }
    >
      {version.status}
    </span>
  )
}
function PeopleOptions({ members }: { members: Member[] }) {
  return (
    <>
      {members.map((m) => (
        <option value={m.id} key={m.id}>
          {m.name}
        </option>
      ))}
    </>
  )
}
function Field({
  name,
  value = '',
  label,
  required = false,
  type = 'text',
  max = 110,
}: {
  name: string
  value?: string
  label: string
  required?: boolean
  type?: string
  max?: number
}) {
  return (
    <label className="dl-field">
      {label}
      {type === 'textarea' ? (
        <textarea defaultValue={value} rows={3} name={name} required={required} maxLength={max} />
      ) : (
        <input
          type={type}
          name={name}
          defaultValue={value}
          required={required}
          maxLength={max}
          pattern={required && type === 'text' ? '.*\\S.*' : undefined}
        />
      )}
    </label>
  )
}
interface DialogProps {
  title: string
  save: string
  children: ReactNode
  onClose: () => void
  onSubmit: (data: FormData) => Promise<boolean | string>
}
function Editor({ title, save, children, onClose, onSubmit }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const result = await onSubmit(new FormData(event.currentTarget))
      if (result === true) onClose()
      else setError(typeof result === 'string' ? result : 'We could not save the changes. Try again.')
    } catch {
      setError('We could not save the changes. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="dl-dialog"
      aria-labelledby="dl-edit-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form onSubmit={submit} className="dl-body">
        <header className="dl-row">
          <h3 id="dl-edit-title">{title}</h3>
          <button
            type="button"
            className="dl-icon"
            aria-label="Close dialog"
            disabled={busy}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </header>
        {children}
        {error && (
          <p className="dl-error" role="alert">
            {error}
          </p>
        )}
        <div className="dl-footer">
          <button type="button" className="dl-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="dl-btn dl-main" type="submit" disabled={busy}>
            {busy ? 'Saving…' : save}
          </button>
        </div>
      </form>
    </dialog>
  )
}
type Controls = Pick<PanelProps, 'state' | 'update' | 'go' | 'member'>
type Modal =
  | { mode: 'project'; project?: Project }
  | { mode: 'task'; task?: Task; project: Project; stage?: Task['status']; sprint?: string }
  | { mode: 'sprint'; project: Project }
  | { mode: 'version'; project: Project; version?: Version }
type Show = (modal: Modal) => void

function SprintPlan({ tasks, sprint, members }: { tasks: Task[]; sprint: string; members: Member[] }) {
  const [picked, setPicked] = useState(
    () => new Set(tasks.filter((t) => t.sprint === sprint && t.status !== 'Backlog').map((t) => t.id)),
  )
  const selected = tasks.filter((t) => picked.has(t.id))
  const owners = new Map(members.map((m) => [m.id, m.name]))
  const load = new Map<string, number>()
  for (const t of selected) load.set(t.assignee, (load.get(t.assignee) ?? 0) + t.points)
  const blockers = selected.filter((t) => t.blocked).length
  return (
    <div className="dl-stack-sm">
      <h4>Open tasks</h4>
      <p className="dl-meta">
        Selected tasks move into this sprint. Removing a task from the named sprint returns it to the
        backlog. Completed tasks stay in their original sprint.
      </p>
      <div className="dl-load" role="status" aria-label="Planned workload">
        <div className="dl-row">
          <b>
            {selected.length} selected · {selected.reduce((n, t) => n + t.points, 0)} points
          </b>
          {blockers > 0 && (
            <span className="dl-inline dl-error">
              <TriangleAlert size={14} />
              {blockers} blocked
            </span>
          )}
        </div>
        {Array.from(load)
          .sort((a, b) => b[1] - a[1])
          .map(([id, points]) => (
            <div key={id} className="dl-row">
              <span>{owners.get(id) ?? 'Unassigned'}</span>
              <small>{points} pts</small>
            </div>
          ))}
      </div>
      {tasks.map((t) => (
        <label key={t.id} className="dl-check">
          <input
            type="checkbox"
            name="tasks"
            value={t.id}
            checked={picked.has(t.id)}
            onChange={(e) => {
              const next = new Set(picked)
              if (e.target.checked) next.add(t.id)
              else next.delete(t.id)
              setPicked(next)
            }}
          />
          <span>
            {t.title}
            <small>
              {owners.get(t.assignee) ?? 'Unassigned'} · {t.sprint || 'Unscheduled'} · {t.status} ·{' '}
              {t.points} pts
            </small>
            {t.blocked && <small className="dl-error">Blocked · {t.blocked}</small>}
          </span>
        </label>
      ))}
      {!tasks.length && <small>Add tasks from the sprint board after saving.</small>}
    </div>
  )
}

export function EditForm({
  modal,
  close,
  state,
  member,
  go,
  update,
}: Controls & { modal: Modal; close: () => void }) {
  const project = modal.project
  if (modal.mode === 'project') {
    const current = modal.project
    const governed = current && planFor(state, current.id).baseline
    return (
      <Editor
        title={current ? 'Edit project' : 'New project'}
        save={current ? 'Save project' : 'Create project'}
        onClose={close}
        onSubmit={async (form) => {
          const id = current?.id ?? uid()
          const fields = {
            name: input(form, 'name'),
            client: input(form, 'client'),
            owner: input(form, 'owner'),
            due: input(form, 'due'),
            stage: input(form, 'stage') as Project['stage'],
            description: input(form, 'description'),
          }
          const saved = await update(
            (d) => {
              const found = d.projects.find((p) => p.id === id)
              if (found) {
                if (found.stage === 'Complete' && fields.stage !== 'Complete') {
                  const plan = planFor(d, found.id)
                  if (plan.closure) delete plan.closure
                }
                Object.assign(found, fields)
              } else if (!current)
                d.projects.unshift({
                  ...fields,
                  id,
                  leadId: '',
                  sprint: 'Sprint 1',
                  sprintGoal: '',
                  clientAccess: false,
                  versions: [],
                })
            },
            current ? 'Project updated' : 'Project created',
          )
          if (saved && !current) go('projects', id)
          return saved
        }}
      >
        <Field label="Project name" name="name" value={current?.name} required />
        <Field label="Client or organisation" name="client" value={current?.client} required />
        <div className="dl-grid">
          <label className="dl-field">
            Project lead
            <select name="owner" defaultValue={current?.owner ?? member} required>
              <PeopleOptions members={state.members} />
            </select>
          </label>
          {governed ? (
            <label className="dl-field">
              Delivery date
              <input name="due" type="date" readOnly value={current?.due ?? ''} />
              <small>Use project change control to adjust the baseline date.</small>
            </label>
          ) : (
            <Field label="Delivery date" name="due" type="date" value={current?.due} />
          )}
        </div>
        <label className="dl-field">
          Project stage
          <select name="stage" defaultValue={current?.stage ?? ''} required>
            {!current && (
              <option value="" disabled>
                Choose the current work
              </option>
            )}
            {phases.map((p) => (
              <option
                key={p}
                disabled={
                  p === 'Complete' &&
                  (!current ||
                    (current.stage !== 'Complete' &&
                      (!!governed || !readyForHandover(current, state.tasks))))
                }
              >
                {p}
              </option>
            ))}
          </select>
        </label>
        <Field
          type="textarea"
          name="description"
          label="Scope and handover notes · internal"
          max={3000}
          value={current?.description}
        />
        {!current && (
          <p className="dl-meta">
            Client review starts closed. Share a version from the project overview when ready.
          </p>
        )}
      </Editor>
    )
  }
  if (!project) return null
  if (modal.mode === 'task') {
    const task = modal.task
    const names = sprintNames(project, state.tasks)
    return (
      <Editor
        title={task ? 'Edit task' : 'New task'}
        save={task ? 'Save task' : 'Create task'}
        onClose={close}
        onSubmit={async (form) => {
          const status = input(form, 'status') as Task['status']
          const blocked = input(form, 'blocked')
          if (task && status === 'Done' && task.status !== 'Done' && waitsFor(state, task))
            return 'Complete the linked predecessor first.'
          if (blocked && status === 'Done') return 'Clear the blocker before completing this task.'
          const fields: Task = {
            id: task?.id ?? uid(),
            projectId: project.id,
            title: input(form, 'title'),
            description: input(form, 'description'),
            assignee: input(form, 'assignee'),
            status,
            due: input(form, 'due'),
            sprint: input(form, 'sprint'),
            blocked,
            priority: input(form, 'priority') as Task['priority'],
            points: Number(input(form, 'points')),
          }
          return update(
            (d) => {
              const found = d.tasks.find((t) => t.id === fields.id)
              if (found) Object.assign(found, fields)
              else if (!task) d.tasks.unshift(fields)
            },
            task ? 'Task updated' : 'Task added to ' + project.name,
          )
        }}
      >
        <p className="dl-meta">{project.name}</p>
        {task && waitsFor(state, task) && (
          <p className="dl-error">Waiting for {waitsFor(state, task)?.title}</p>
        )}
        <Field label="Task title" name="title" value={task?.title} required max={180} />
        <Field
          label="Description"
          name="description"
          type="textarea"
          max={2400}
          value={task?.description}
        />
        <div className="dl-grid">
          <label className="dl-field">
            Assignee
            <select name="assignee" defaultValue={task?.assignee ?? member}>
              <option value="">Unassigned</option>
              <PeopleOptions members={state.members} />
            </select>
          </label>
          <Field label="Due date" type="date" name="due" value={task?.due} />
          <label className="dl-field">
            Status
            <select name="status" defaultValue={task?.status ?? modal.stage ?? 'To do'}>
              {lanes.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="dl-field">
            Sprint
            <input
              name="sprint"
              list="dl-sprints"
              defaultValue={task?.sprint ?? modal.sprint ?? project.sprint}
              maxLength={60}
              placeholder="Unscheduled"
            />
            <datalist id="dl-sprints">
              {names.map((n) => (
                <option value={n} key={n} />
              ))}
            </datalist>
          </label>
          <label className="dl-field">
            Priority
            <select name="priority" defaultValue={task?.priority ?? 'Medium'}>
              {priorities.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="dl-field">
            Story points
            <input
              name="points"
              type="number"
              min="0"
              max="100"
              step="1"
              required
              defaultValue={task?.points ?? 1}
            />
          </label>
        </div>
        <Field label="Blocker · leave blank if clear" name="blocked" max={300} value={task?.blocked} />
      </Editor>
    )
  }
  if (modal.mode === 'sprint') {
    const available = state.tasks.filter((t) => t.projectId === project.id && t.status !== 'Done')
    return (
      <Editor
        title="Plan a sprint"
        save="Set active sprint"
        onClose={close}
        onSubmit={async (form) => {
          const name = input(form, 'name')
          const picked = new Set(form.getAll('tasks'))
          const saved = await update((d) => {
            const p = d.projects.find((p) => p.id === project.id)!
            p.sprint = name
            p.sprintGoal = input(form, 'goal')
            for (const t of d.tasks) {
              if (t.projectId !== project.id || t.status === 'Done') continue
              if (picked.has(t.id)) {
                t.sprint = name
                if (t.status === 'Backlog') t.status = 'To do'
              } else if (t.sprint === name) {
                t.sprint = ''
                t.status = 'Backlog'
              }
            }
          }, name + ' is now active')
          if (saved) go('board', project.id)
          return saved
        }}
      >
        <Field name="name" value={project.sprint} label="Sprint name" required max={60} />
        <Field name="goal" value={project.sprintGoal} type="textarea" label="Goal" max={450} required />
        <SprintPlan tasks={available} sprint={project.sprint} members={state.members} />
      </Editor>
    )
  }
  const prior = modal.version
  return (
    <Editor
      title={prior ? 'New revision' : 'Add a version'}
      save="Save version"
      onClose={close}
      onSubmit={async (form) => {
        const url = input(form, 'url')
        if (url && !safeLink(url)) return 'Enter a full https:// link or a local path beginning with /.'
        const shared = form.has('shared')
        const description = input(form, 'description')
        if (!description && !url) return 'Add a description or a link to the deliverable.'
        const version: Version = {
          id: uid(),
          title: input(form, 'title'),
          url,
          description,
          created: now(),
          shared,
          status: 'Pending',
          comments: [],
        }
        return update(
          (d) => {
            const p = d.projects.find((p) => p.id === project.id)!
            p.versions.unshift(version)
            if (shared) p.clientAccess = true
          },
          shared ? 'Version shared in client preview' : 'Version saved privately',
        )
      }}
    >
      <Field name="title" label="Deliverable and version" value={prior?.title} required />
      <Field name="url" label="Review link · optional" value={prior?.url} max={1200} />
      <Field
        name="description"
        label="Client-facing description or handover instructions"
        type="textarea"
        value={prior?.description}
        max={3000}
      />
      <label className="dl-check">
        <input type="checkbox" name="shared" />
        <span>
          Share and enable client review
          <small>
            All versions marked as shared will be visible in this demo. No invitation will be sent.
          </small>
        </span>
      </label>
    </Editor>
  )
}

function sprintNames(project: Project, tasks: Task[]) {
  return [
    ...new Set(
      [project.sprint, ...tasks.filter((t) => t.projectId === project.id).map((t) => t.sprint)].filter(
        Boolean,
      ),
    ),
  ]
}

type Desk = PanelProps & { show: Show }
type Selected = Desk & { project: Project }
function Directory({ state, show, go, update, member }: Desk) {
  const [phase, setPhase] = useState('')
  const projects = state.projects.filter((p) => !phase || phase === p.stage)
  const progress = (p: Project) => {
    const tasks = state.tasks.filter((t) => t.projectId === p.id)
    const plan = planFor(state, p.id)
    return measures(tasks, plan, approvedBase(plan, initialBase(p, tasks, today())), today())
  }
  const lead = (p: Project) => state.members.find((m) => m.id === p.owner)

  return (
    <>
      <div className="dl-head">
        <div className="dl-stack-sm">
          <p className="dl-summary">
            <span>
              <Folder size={17} />
              <strong>{state.projects.filter((p) => p.stage !== 'Complete').length}</strong> active
              projects
            </span>
            <span>
              <TriangleAlert size={17} />
              <strong>{state.tasks.filter((t) => t.blocked && t.status !== 'Done').length}</strong>{' '}
              blocked tasks
            </span>
          </p>
        </div>
        <button className="dl-btn dl-main" onClick={() => show({ mode: 'project' })}>
          <Plus size={17} />
          New project
        </button>
      </div>
      <div className="dl-path" role="group" aria-label="Filter projects by stage">
        {phases.map((stage, index) => {
          const Icon = [Search, Settings2, Flag, BadgeCheck][index]
          const selected = state.projects.filter((p) => p.stage === stage)
          const tasks = state.tasks.filter((t) => selected.some((p) => p.id === t.projectId))
          return (
            <button
              key={stage}
              onClick={() => setPhase(stage === phase ? '' : stage)}
              aria-pressed={stage === phase}
            >
              <span className="dl-inline">
                <Icon size={16} />
                {stage}
                <b>{selected.length}</b>
              </span>
              <Progress tasks={tasks} />
            </button>
          )
        })}
      </div>
      <div className="suite">
        <DataTable
          title="Projects"
          help="Progress counts completed points, or completed tasks when no points have been assigned. An open project is at risk if its forecast finish is later than the agreed date."
          rows={projects}
          columns={[
            {
              key: 'project',
              label: 'Project',
              value: (p) => p.name,
              render: (p) => (
                <button className="dl-link dl-project-link" onClick={() => go('projects', p.id)}>
                  {p.name}
                </button>
              ),
            },
            { key: 'client', label: 'Client', value: (p) => p.client, filter: true },
            {
              key: 'stage',
              label: 'Stage',
              value: (p) => p.stage,
              filter: true,
              render: (p) => <Phase stage={p.stage} />,
            },
            { key: 'lead', label: 'Lead', value: (p) => lead(p)?.name || 'Unassigned', filter: true },
            {
              key: 'progress',
              label: 'Progress',
              value: (p) => progress(p).delivered,
              render: (p) => (
                <span className="dl-inline">
                  <progress
                    aria-label={p.name + ' delivered'}
                    max="100"
                    value={progress(p).delivered}
                    style={{ width: 72 }}
                  />
                  {progress(p).delivered}%
                </span>
              ),
            },
            { key: 'due', label: 'Delivery', value: (p) => p.due, render: (p) => date(p.due, true) },
            {
              key: 'health',
              label: 'Schedule',
              value: (p) =>
                p.stage === 'Complete'
                  ? 'Closed'
                  : !p.due
                    ? 'Unscheduled'
                    : progress(p).forecast > p.due
                      ? 'At risk'
                      : 'On track',
              filter: true,
            },
          ]}
          actions={(p) => [
            { label: 'Open project', run: () => go('projects', p.id) },
            { label: 'Project controls & Gantt', run: () => go('control', p.id) },
            { label: 'Sprint board', run: () => go('board', p.id) },
            { label: 'Edit details', run: () => show({ mode: 'project', project: p }) },
            {
              label: 'Add task',
              run: () => show({ mode: 'task', project: p }),
              disabled: p.stage === 'Complete',
            },
            { label: 'Client preview', run: () => go('client', p.id) },
          ]}
          bulk={[
            {
              label: 'Assign lead to me',
              run: (rows) => {
                void update((d) => {
                  for (const project of d.projects)
                    if (rows.some((row) => row.id === project.id)) project.owner = member
                }, 'Project leads updated')
              },
            },
          ]}
          empty={
            phase
              ? 'No projects in this stage. Select the stage again to clear it.'
              : 'Accept a proposal or create a project to start planning.'
          }
        />
      </div>
    </>
  )
}

function StatusControl({
  task,
  change,
  waiting,
}: {
  task: Task
  waiting?: Task
  change: (task: Task, status: Task['status']) => void
}) {
  return (
    <select
      className={'dl-task-status ' + taskTones[lanes.indexOf(task.status)]}
      aria-label={'Status of ' + task.title}
      value={task.status}
      onChange={(e) => change(task, e.target.value as Task['status'])}
    >
      {lanes.map((s) => (
        <option key={s} disabled={(!!task.blocked || !!waiting) && s === 'Done'}>
          {s}
        </option>
      ))}
    </select>
  )
}

const isLate = (t: Task) => t.status !== 'Done' && !!t.due && t.due < today()
function urgency(t: Task) {
  if (t.status === 'Done') return 5
  if (t.blocked) return 0
  if (isLate(t)) return 1
  if (t.status === 'Review') return 2
  if (!t.assignee) return 3
  return 4
}
const byUrgency = (a: Task, b: Task) =>
  urgency(a) - urgency(b) ||
  (a.due || '9999').localeCompare(b.due || '9999') ||
  priorities.indexOf(b.priority) - priorities.indexOf(a.priority)

function AssignTask({ task, props }: { task: Task; props: Desk }) {
  const [saving, setSaving] = useState(false)
  return (
    <select
      aria-label={'Assign ' + task.title}
      disabled={saving}
      value={task.assignee}
      onChange={async (e) => {
        const id = e.target.value
        const user = props.state.members.find((m) => m.id === id)
        setSaving(true)
        try {
          await props.update(
            (d) => {
              const found = d.tasks.find((t) => t.id === task.id)
              if (found) found.assignee = id
            },
            user ? 'Assigned to ' + user.name : 'Assignment cleared',
          )
        } finally {
          setSaving(false)
        }
      }}
    >
      <option value="">Unassigned</option>
      <PeopleOptions members={props.state.members} />
    </select>
  )
}

function TaskDate({ task }: { task: Task }) {
  return (
    <span className={'dl-inline dl-meta ' + (isLate(task) ? 'dl-late' : '')}>
      <CalendarDays size={14} />
      <span>
        {isLate(task) && <strong>Overdue </strong>}
        {date(task.due)}
      </span>
    </span>
  )
}

function TaskList({ props, tasks, project }: { props: Desk; tasks: Task[]; project?: Project }) {
  const { go, show, state } = props
  return (
    <div className="dl-panel">
      {tasks.map((t) => {
        const p = project ?? state.projects.find((p) => p.id === t.projectId)
        if (!p) return null
        return (
          <div key={t.id} className={project ? 'dl-task-row dl-assign-row' : 'dl-task-row'}>
            <div className="dl-stack-sm">
              <button
                className="dl-task-link"
                onClick={() => show({ mode: 'task', project: p, task: t })}
              >
                {t.title}
              </button>
              {project ? (
                <small>
                  {t.sprint || 'Unscheduled'} · {t.priority} priority · {t.points} pts
                </small>
              ) : (
                <button className="dl-link" onClick={() => go('board', p.id)}>
                  {p.name}
                  <ChevronRight size={14} />
                </button>
              )}
              {waitsFor(state, t) && (
                <small className="dl-inline dl-error">Waiting for {waitsFor(state, t)?.title}</small>
              )}
              {t.blocked && (
                <span className="dl-inline dl-error">
                  <TriangleAlert size={14} />
                  {t.blocked}
                </span>
              )}
            </div>
            <TaskDate task={t} />
            {project && <AssignTask task={t} props={props} />}
            <StatusControl
              task={t}
              waiting={waitsFor(state, t)}
              change={(task, s) => move(props, task, s)}
            />
          </div>
        )
      })}
      {!tasks.length && (
        <Empty title="No tasks here yet">
          <p>Try a different filter or create a task.</p>
        </Empty>
      )}
    </div>
  )
}
function move({ update, state }: Desk, t: Task, status: Task['status']) {
  if (t.status === status || ((t.blocked || waitsFor(state, t)) && status === 'Done')) return
  void update((d) => {
    const task = d.tasks.find((x) => x.id === t.id)!
    task.status = status
    if (status !== 'Backlog' && !task.sprint)
      task.sprint = d.projects.find((p) => p.id === task.projectId)?.sprint ?? ''
  }, 'Moved task to ' + status)
}

function MyWork(props: Desk) {
  const { member, state, go, show } = props
  const [scope, setScope] = useState('Open')
  const [projectId, setProjectId] = useState('')
  const projects = state.projects
  const owned = state.tasks.filter(
    (t) => t.assignee === member && (!projectId || t.projectId === projectId),
  )
  const open = owned.filter((t) => t.status !== 'Done')
  const queues = [
    { name: 'Open', tasks: open },
    { name: 'Blocked', tasks: open.filter((t) => t.blocked || waitsFor(state, t)) },
    { name: 'Overdue', tasks: open.filter(isLate) },
    { name: 'Done', tasks: owned.filter((t) => t.status === 'Done') },
  ]
  const tasks = (queues.find((q) => q.name === scope)?.tasks ?? open).sort(byUrgency)
  const user = state.members.find((m) => m.id === member)
  const current = projects.find((p) => p.id === projectId)
  return (
    <>
      <div className="dl-head dl-work-head">
        <div className="dl-stack-sm">
          <div className="dl-owner">
            <Person user={user} />
            <Progress tasks={owned} />
          </div>
        </div>
        <div className="dl-toolbar">
          <div className="dl-switch" role="group" aria-label="Assignment filters">
            {queues.map((q) => (
              <button aria-pressed={scope === q.name} key={q.name} onClick={() => setScope(q.name)}>
                {q.name}
                <span>{q.tasks.length}</span>
              </button>
            ))}
          </div>
          <select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {current ? (
          <button className="dl-btn dl-main" onClick={() => show({ mode: 'task', project: current })}>
            <Plus size={17} />
            New task
          </button>
        ) : (
          <button className="dl-btn" onClick={() => go('projects')}>
            <Folder size={16} />
            Browse projects
          </button>
        )}
      </div>
      <TaskList tasks={tasks} props={props} />
    </>
  )
}

function SelectProject({ state, go, project, view }: Selected) {
  return (
    <div className="dl-toolbar">
      <button className="dl-link" aria-label="All projects" onClick={() => go('projects')}>
        <Folder size={16} />
        <span>All projects</span>
      </button>
      <select
        value={project.id}
        title={project.name}
        onChange={(e) => go(view, e.target.value)}
        aria-label="Switch project"
      >
        {state.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  )
}
function ProjectNav(props: Selected) {
  const { project, go, show, view } = props
  return (
    <div className="dl-head dl-project-head">
      <div className="dl-project-choice">
        <SelectProject {...props} />
        <div className="dl-stack-sm">
          <h2>{project.name}</h2>
          <div className="dl-inline">
            <span className="dl-meta" title={project.client}>
              {project.client}
            </span>
            <Phase stage={project.stage} />
          </div>
        </div>
      </div>
      <div className="dl-nav">
        <button aria-pressed={view === 'projects'} onClick={() => go('projects', project.id)}>
          Overview
        </button>
        <button aria-pressed={view === 'board'} onClick={() => go('board', project.id)}>
          Sprint board
        </button>
        <button onClick={() => go('control', project.id)}>
          <CalendarDays size={16} />
          Controls &amp; Gantt
        </button>
        <button onClick={() => go('client', project.id)}>
          <Eye size={16} />
          Client preview
        </button>
      </div>

      <div className="dl-actions">
        <button
          className="dl-btn"
          aria-label="Edit project"
          onClick={() => show({ mode: 'project', project })}
        >
          <Pencil size={15} />
          <span>Edit project</span>
        </button>
        <button className="dl-btn dl-main" onClick={() => show({ mode: 'task', project })}>
          <Plus size={17} />
          New task
        </button>
      </div>
    </div>
  )
}

function Board(props: Selected) {
  const { project, state, show } = props
  const [sprint, setSprint] = useState('*')
  const [assignee, setAssignee] = useState('*')
  const [query, setQuery] = useState('')
  const [focus, setFocus] = useState('All')
  const [list, setList] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches,
  )
  const [dragging, setDragging] = useState('')
  const [target, setTarget] = useState('')
  const inScope = state.tasks.filter(
    (t) =>
      t.projectId === project.id &&
      (sprint === '*' || sprint === t.sprint) &&
      (assignee === '*' || assignee === t.assignee) &&
      [t.title, t.description, t.blocked].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const open = inScope.filter((t) => t.status !== 'Done')
  const groups = [
    { name: 'All', tasks: inScope },
    { name: 'Blocked', tasks: open.filter((t) => t.blocked || waitsFor(state, t)) },
    { name: 'Overdue', tasks: open.filter(isLate) },
    { name: 'Unassigned', tasks: open.filter((t) => !t.assignee) },
    { name: 'Review', tasks: open.filter((t) => t.status === 'Review') },
  ]
  const matches = (groups.find((g) => g.name === focus)?.tasks ?? inScope).sort(byUrgency)
  const cards = useBoardCards('sprint-' + project.id, props.member, matches)
  const filtered = sprint !== '*' || assignee !== '*' || focus !== 'All' || !!query
  const current = state.tasks.filter((t) => t.projectId === project.id && t.sprint === project.sprint)
  const points = current.reduce((n, t) => n + t.points, 0)
  const completed = current.filter((t) => t.status === 'Done').reduce((n, t) => n + t.points, 0)
  const clear = () => {
    setSprint('*')
    setAssignee('*')
    setQuery('')
    setFocus('All')
  }
  return (
    <>
      <ProjectNav {...props} />
      <div className="dl-panel dl-sprint">
        <div className="dl-sprint-copy">
          <div className="dl-inline">
            <Flag size={17} />
            <b>{project.sprint || 'Plan your first sprint'}</b>
            <small className="dl-points">
              <span aria-hidden="true">
                <i style={{ width: (points ? (100 * completed) / points : 0) + '%' }} />
              </span>
              {completed} / {points} points delivered
            </small>
            <HelpTip label="Sprint progress">
              Completed points reflect tasks marked Done in this sprint. The filters below change which
              cards you see and leave the sprint total unchanged.
            </HelpTip>
          </div>
          <p>{project.sprintGoal || 'Set a goal and select the tasks to work on together.'}</p>
        </div>
        <button
          className="dl-btn"
          onClick={() => {
            clear()
            show({ mode: 'sprint', project })
          }}
        >
          <Settings2 size={16} />
          Plan sprint
        </button>
      </div>
      <div className="dl-controls">
        <div className="dl-toolbar">
          <div className="dl-actions">
            <SearchInput text={query} setText={setQuery} label="Find a task" />
            <select
              aria-label="Filter by sprint"
              value={sprint}
              onChange={(e) => setSprint(e.target.value)}
            >
              <option value="*">All sprints</option>
              <option value="">Unscheduled</option>
              {sprintNames(project, state.tasks).map((s) => (
                <option key={s} value={s}>
                  {s}
                  {s === project.sprint ? ' · active' : ''}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by assignee"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="*">Everyone</option>
              <option value="">Unassigned</option>
              <PeopleOptions members={state.members} />
            </select>
            {filtered && (
              <button className="dl-link" onClick={clear}>
                <X size={15} />
                Clear filters
              </button>
            )}
          </div>
          <div className="dl-switch dl-views" role="group" aria-label="Task view">
            <button aria-label="Board" aria-pressed={!list} onClick={() => setList(false)}>
              <Kanban size={16} />
              <span>Board</span>
            </button>
            <button aria-label="List" aria-pressed={list} onClick={() => setList(true)}>
              <List size={16} />
              <span>List</span>
            </button>
          </div>
        </div>
        <div className="dl-boardtools">
          <div className="dl-triage" role="group" aria-label="Task filters">
            {groups.map((g) => (
              <button
                key={g.name}
                aria-pressed={focus === g.name}
                onClick={() => setFocus(focus === g.name ? 'All' : g.name)}
              >
                {g.name}
                <span>{g.tasks.length}</span>
              </button>
            ))}
          </div>
          {!list && cards.switcher}
        </div>
      </div>
      {!matches.length && filtered ? (
        <div className="dl-panel">
          <Empty title="No matching tasks">
            <button className="dl-link" onClick={clear}>
              Show all tasks
            </button>
          </Empty>
        </div>
      ) : list ? (
        <TaskList props={props} tasks={matches} project={project} />
      ) : (
        <div className="dl-board" aria-label="Task lanes">
          {lanes.map((lane, index) => {
            const Icon = laneIcons[index]
            const items = matches.filter((t) => t.status === lane)
            return (
              <section
                className={'dl-lane dl-lane-' + index + (target === lane ? ' dl-drop' : '')}
                key={lane}
                onDragOver={(e) => {
                  if (dragging) {
                    e.preventDefault()
                    setTarget(lane)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const t = matches.find((t) => t.id === dragging)
                  if (t) {
                    if ((t.blocked || waitsFor(state, t)) && lane === 'Done')
                      show({ mode: 'task', task: t, project })
                    else move(props, t, lane)
                  }
                  setTarget('')
                  setDragging('')
                }}
              >
                <h3>
                  <Icon size={16} />
                  {lane}
                  <small>{items.length}</small>
                </h3>
                {items.map((t) => {
                  const owner = state.members.find((m) => m.id === t.assignee)
                  const waiting = waitsFor(state, t)
                  return (
                    <article
                      key={t.id}
                      className="dl-task"
                      data-open={cards.isOpen(t.id)}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', t.id)
                        setDragging(t.id)
                      }}
                      onDragEnd={() => {
                        setDragging('')
                        setTarget('')
                      }}
                    >
                      <div className="bc-heading">
                        <button
                          className="dl-task-link"
                          title={t.title}
                          onClick={() => show({ mode: 'task', project, task: t })}
                        >
                          {t.title}
                        </button>
                        {cards.toggle(t.id, t.title)}
                      </div>
                      {(waiting || t.blocked) && (
                        <small className="dl-inline dl-error">
                          <TriangleAlert size={14} />
                          {cards.isOpen(t.id)
                            ? [waiting && 'Waiting for ' + waiting.title, t.blocked]
                                .filter(Boolean)
                                .join(' · ')
                            : 'Blocked'}
                        </small>
                      )}
                      <div className="dl-row">
                        <span className="dl-task-facts">
                          <span
                            className="dl-pip"
                            data-priority={t.priority}
                            role="img"
                            aria-label={t.priority + ' priority'}
                            title={t.priority + ' priority'}
                          />
                          <small>{t.points} pts</small>
                          <TaskDate task={t} />
                        </span>
                        <span
                          className="dl-avatar"
                          aria-label={owner?.name ?? 'Unassigned'}
                          title={owner?.name ?? 'Unassigned'}
                        >
                          {owner ? initials(owner.name) : <UserRound size={15} />}
                        </span>
                      </div>
                      {cards.isOpen(t.id) && (
                        <div className="bc-details">
                          <span>
                            {t.priority} priority · {t.sprint || 'Unscheduled'}
                          </span>
                          {t.description && <p>{t.description}</p>}
                          <span>{owner?.name ?? 'Unassigned'}</span>
                          <StatusControl
                            task={t}
                            waiting={waiting}
                            change={(t, s) => move(props, t, s)}
                          />
                          <button
                            type="button"
                            className="dl-link"
                            onClick={() => show({ mode: 'task', project, task: t })}
                          >
                            <Pencil size={14} />
                            Edit task
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
                <button
                  className="dl-add"
                  onClick={() =>
                    show({
                      mode: 'task',
                      project,
                      stage: lane,
                      sprint: sprint === '*' ? project.sprint : sprint,
                    })
                  }
                >
                  <Plus size={16} />
                  Add task
                </button>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

function ReviewCard({
  version,
  props,
  client = false,
}: {
  version: Version
  props: Selected
  client?: boolean
}) {
  const { project, member, state, update, show } = props
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const href = version.url ? safeLink(version.url) : null
  async function respond(decision?: Version['status']) {
    const message = comment.trim()
    if (!message && decision !== 'Approved') {
      setError('Add a comment explaining what you need.')
      return
    }
    if (busy) return
    setBusy(true)
    setError('')
    const author = client
      ? project.client
      : state.members.find((m) => m.id === member)?.name || 'Project team'
    const saved = await update((d) => {
      const p = d.projects.find((p) => p.id === project.id)!
      const item = p.versions.find((v) => v.id === version.id)!
      if (client && (!p.clientAccess || !item.shared)) return
      if (client && decision) item.status = decision
      const body = decision ? decision + (message ? ' · ' + message : '') : message
      item.comments.push({ id: uid(), author, body, at: now() })
    }, decision ?? 'Comment posted')
    if (saved) setComment('')
    else setError('Unable to save this feedback. Try again.')
    setBusy(false)
  }
  return (
    <article className="dl-panel dl-body">
      <div className="dl-head">
        <div className="dl-stack-sm">
          <small className="dl-inline">
            <FileText size={15} />
            {date(version.created, true)}
            {!client && (version.shared ? ' · Shared' : ' · Private')}
          </small>
          <h3>{version.title}</h3>
        </div>
        <Status version={version} />
      </div>
      {version.description && <p className="dl-copy">{version.description}</p>}
      <div className="dl-actions">
        {href && (
          <a className="dl-btn" href={href} rel="noreferrer noopener" target="_blank">
            <ExternalLink size={15} />
            Open deliverable
          </a>
        )}
        {!client && (
          <>
            <button
              className="dl-btn"
              onClick={() =>
                void update(
                  (d) => {
                    const p = d.projects.find((p) => p.id === project.id)!
                    const v = p.versions.find((v) => v.id === version.id)!
                    v.shared = !v.shared
                  },
                  version.shared ? 'Version hidden from client' : 'Version marked as shared',
                )
              }
            >
              {version.shared ? <LockKeyhole size={16} /> : <Eye size={16} />}
              {version.shared ? 'Make private' : 'Share version'}
            </button>
            <button className="dl-link" onClick={() => show({ mode: 'version', project, version })}>
              <Plus size={15} />
              New revision
            </button>
          </>
        )}
      </div>
      {version.comments.length > 0 && (
        <div className="dl-stack">
          {version.comments.map((c) => (
            <div className="dl-comment" key={c.id}>
              <span className="dl-inline">
                <b>{c.author}</b>
                <small>{date(c.at, true)}</small>
              </span>
              <p className="dl-copy">{c.body}</p>
            </div>
          ))}
        </div>
      )}
      {version.shared && project.clientAccess && (
        <div className="dl-stack">
          <label className="dl-field">
            {client ? 'Your feedback' : 'Reply to client'}
            <textarea
              aria-label={'Feedback on ' + version.title}
              maxLength={1800}
              rows={2}
              value={comment}
              placeholder={client ? 'What would you like to keep or change?' : 'Visible to the client'}
              onChange={(e) => setComment(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="dl-error">
              {error}
            </p>
          )}
          <div className="dl-actions">
            <button className="dl-btn" disabled={!comment.trim() || busy} onClick={() => void respond()}>
              <MessageSquare size={15} />
              Post comment
            </button>
            {client && version.status !== 'Approved' && (
              <>
                <button
                  className="dl-btn"
                  disabled={busy}
                  onClick={() => void respond('Changes requested')}
                >
                  Request changes
                </button>
                <button
                  className="dl-btn dl-main"
                  disabled={busy}
                  onClick={() => void respond('Approved')}
                >
                  <BadgeCheck size={16} />
                  Approve version
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

function Overview(props: Selected) {
  const { project, state, update, show, go } = props
  const tasks = state.tasks.filter((t) => t.projectId === project.id)
  const lead = project.leadId && state.leads.find((l) => l.id === project.leadId)
  const quote = lead && state.quotes.find((q) => q.leadId === project.leadId && q.status === 'Accepted')
  const shared = project.versions.filter((v) => v.shared)
  const waiting = shared.filter((v) => v.status === 'Changes requested')
  const outstanding = tasks.filter((t) => t.status !== 'Done').sort(byUrgency)
  const next = outstanding[0]
  return (
    <>
      <ProjectNav {...props} />
      <div className="dl-columns">
        <div className="dl-stack">
          <div className="dl-panel dl-body">
            <h3>Project plan</h3>
            <p className="dl-copy">
              {project.description || 'Edit the project to set its scope and handover notes.'}
            </p>
            <div className="dl-row">
              <Person user={state.members.find((m) => m.id === project.owner)} />
              <span className="dl-inline dl-meta">
                <CalendarDays size={16} />
                {date(project.due, true)}
              </span>
            </div>
            {project.stage !== 'Complete' && (
              <div className="dl-footer">
                {planFor(state, project.id).baseline ? (
                  <button className="dl-btn" onClick={() => go('control', project.id)}>
                    Review handover checks
                  </button>
                ) : !readyForHandover(project, tasks) ? (
                  <small>Resolve outstanding tasks and requested changes before handover.</small>
                ) : (
                  <button
                    className="dl-btn"
                    onClick={() =>
                      void update((d) => {
                        d.projects.find((p) => p.id === project.id)!.stage = 'Complete'
                      }, 'Project handed over')
                    }
                  >
                    <CheckCircle2 size={16} />
                    Confirm handover
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="dl-row">
            <h3>Deliverables</h3>
            <button className="dl-btn" onClick={() => show({ mode: 'version', project })}>
              <Plus size={16} />
              Add version
            </button>
          </div>
          {project.versions.map((version) => (
            <ReviewCard key={version.id} version={version} props={props} />
          ))}
          {!project.versions.length && (
            <div className="dl-panel">
              <Empty title="No versions yet">
                <p>
                  Add a link, a design summary or instructions for handover. You decide when to share it.
                </p>
              </Empty>
            </div>
          )}
        </div>
        <div className="dl-stack">
          <section className="dl-panel dl-body">
            <div className="dl-row">
              <h3>{project.sprint || 'Sprint plan'}</h3>
              <button
                className="dl-icon"
                aria-label="Plan sprint"
                onClick={() => show({ mode: 'sprint', project })}
              >
                <Settings2 size={18} />
              </button>
            </div>
            <p className="dl-copy">{project.sprintGoal || 'Set a goal for the team.'}</p>
            <Progress tasks={tasks.filter((t) => t.sprint === project.sprint)} />
            {next && (
              <div className="dl-load">
                <small>Next across all sprints</small>
                <button
                  className="dl-link"
                  aria-label={'Open next task ' + next.title}
                  onClick={() => show({ mode: 'task', project, task: next })}
                >
                  {next.title}
                  <ChevronRight size={14} />
                </button>
                {next.blocked && <span className="dl-error">Blocked · {next.blocked}</span>}
                <div className="dl-row">
                  <small>
                    {state.members.find((m) => m.id === next.assignee)?.name ?? 'Unassigned'}
                  </small>
                  <TaskDate task={next} />
                </div>
              </div>
            )}
            <button className="dl-btn dl-main" onClick={() => go('board', project.id)}>
              <Kanban size={17} />
              Open sprint board
            </button>
          </section>
          <section className="dl-panel dl-body">
            <div className="dl-row">
              <h3>Client review</h3>
              <span className={'dl-badge ' + (project.clientAccess ? 'dl-green' : '')}>
                {project.clientAccess ? 'Open' : 'Closed'}
              </span>
            </div>
            <p className="dl-copy">
              {shared.length} shared · {waiting.length} changes requested ·{' '}
              {shared.filter((v) => v.status === 'Approved').length} approved
            </p>
            <small>
              Opening review reveals all shared versions and their comments in the preview. No email is
              sent.
            </small>
            <button
              className="dl-btn"
              onClick={() =>
                void update(
                  (d) => {
                    d.projects.find((p) => p.id === project.id)!.clientAccess = !project.clientAccess
                  },
                  project.clientAccess ? 'Client preview closed' : 'Client preview enabled',
                )
              }
            >
              {project.clientAccess ? <LockKeyhole size={16} /> : <ShieldCheck size={16} />}
              {project.clientAccess ? 'Revoke access' : 'Enable client access'}
            </button>
            {project.clientAccess && (
              <button className="dl-link" onClick={() => go('client', project.id)}>
                <Eye size={16} />
                View as client
              </button>
            )}
          </section>
          {lead && (
            <section className="dl-panel dl-body">
              <h3>Project origin</h3>
              <button className="dl-link" onClick={() => go('crm', project.leadId)}>
                <UsersRound size={16} />
                {lead.name}
              </button>
              {quote && (
                <button className="dl-link" onClick={() => go('proposals', quote.id)}>
                  <FileText size={16} />
                  Accepted proposal
                </button>
              )}
              <button className="dl-link" onClick={() => go('inbox', project.leadId)}>
                <Inbox size={16} />
                Conversation
              </button>
            </section>
          )}
        </div>
      </div>
      <div className="dl-row">
        <h3>All project tasks</h3>
        <Progress tasks={tasks} />
      </div>
      <TaskList props={props} tasks={tasks} project={project} />
    </>
  )
}

function MessagePanel({ state, update, project }: Selected) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const messages = state.messages
    .filter((m) => m.leadId === project.leadId)
    .sort((a, b) => a.at.localeCompare(b.at))
  return (
    <section className="dl-body dl-panel">
      <h3>Project conversation</h3>
      {!messages.length && <p className="dl-meta">Send your first message to the team in this demo.</p>}
      {messages.map((m) => (
        <div key={m.id} className="dl-comment">
          <span className="dl-inline">
            <b>{m.from === 'client' ? project.client : 'Elcomware'}</b>
            <small>{date(m.at, true)}</small>
          </span>
          <p className="dl-copy">{m.body}</p>
        </div>
      ))}
      <label className="dl-field">
        Message the team
        <textarea rows={3} value={text} maxLength={1400} onChange={(e) => setText(e.target.value)} />
      </label>
      <button
        type="button"
        className="dl-btn dl-main"
        disabled={!text.trim() || busy}
        onClick={async () => {
          setBusy(true)
          if (
            await update((d) => {
              d.messages.push({
                id: uid(),
                leadId: project.leadId,
                body: text.trim(),
                at: now(),
                from: 'client',
                read: false,
              })
            }, 'Message added to the team inbox')
          )
            setText('')
          setBusy(false)
        }}
      >
        <Send size={16} />
        Send message
      </button>
    </section>
  )
}
function Portal(props: Selected) {
  const { project, go } = props
  const hasConversation = props.state.leads.some((lead) => lead.id === project.leadId)
  const visible = project.clientAccess ? project.versions.filter((v) => v.shared) : []
  return (
    <>
      <div className="dl-toolbar">
        <span className="dl-inline dl-meta">
          <Eye size={16} />
          Client preview · simulation
        </span>
        <div className="dl-actions">
          <button className="dl-btn" onClick={() => go('projects', project.id)}>
            Return to team view
          </button>
          {project.clientAccess && (
            <button className="dl-btn dl-main" onClick={() => go('portal', project.id)}>
              <ExternalLink size={16} /> Open client portal
            </button>
          )}
        </div>
      </div>
      {!project.clientAccess ? (
        <div className="dl-panel">
          <Empty title="Client access is closed">
            <p>Enable client access from the project overview to view shared materials.</p>
          </Empty>
        </div>
      ) : (
        <>
          <header className="dl-portal">
            <div className="dl-stack-sm">
              <span>{project.client}</span>
              <h2>{project.name}</h2>
            </div>
            <div className="dl-stack-sm">
              <Phase stage={project.stage} />
              <span>
                {project.due ? 'Delivery · ' + date(project.due, true) : 'Delivery date to be agreed'}
              </span>
            </div>
          </header>
          <div className={hasConversation ? 'dl-columns' : 'dl-stack'}>
            <div className="dl-stack">
              <h3>Files & decisions</h3>
              {visible.map((v) => (
                <ReviewCard props={props} key={v.id} version={v} client />
              ))}
              {!visible.length && (
                <div className="dl-panel">
                  <Empty title="Waiting for your first file">
                    <p>Your project team will share drafts here for review.</p>
                  </Empty>
                </div>
              )}
            </div>
            {hasConversation && <MessagePanel {...props} />}
          </div>
        </>
      )}
    </>
  )
}

function DeskPanel(props: PanelProps) {
  const { state, id, view, go, member } = props
  const directTask = view === 'board' && id?.startsWith('task-')
  const task = directTask
    ? state.tasks.find((t) => t.id === id.slice(5))
    : view === 'mine' && id && state.tasks.find((t) => t.id === id && t.assignee === member)
  const owner = task && state.projects.find((p) => p.id === task.projectId)
  const selected = directTask
    ? owner
    : id
      ? state.projects.find((p) => p.id === id)
      : view === 'client'
        ? (state.projects.find((p) => p.clientAccess) ?? state.projects[0])
        : state.projects[0]
  const [modal, setModal] = useState<Modal | null>(
    task && owner ? { mode: 'task', project: owner, task } : null,
  )
  const controls = { ...props, show: setModal }
  const current = selected ? { ...controls, project: selected } : null
  return (
    <div className="dl" data-board={view === 'board'}>
      {view === 'mine' ? (
        <MyWork {...controls} />
      ) : view === 'projects' && !id ? (
        <Directory {...controls} />
      ) : !current ? (
        <div className="dl-panel">
          <Empty title={id ? 'This project is unavailable' : 'No projects yet'}>
            <button className="dl-btn" onClick={() => go('projects')}>
              Browse projects
            </button>
          </Empty>
        </div>
      ) : view === 'board' ? (
        <Board {...current} />
      ) : view === 'client' ? (
        <Portal {...current} />
      ) : (
        <Overview {...current} />
      )}
      {modal && (
        <EditForm
          {...props}
          modal={modal}
          close={() => {
            setModal(null)
            if (directTask && owner) go('board', owner.id)
          }}
        />
      )}
    </div>
  )
}

export function Delivery(props: PanelProps) {
  return <DeskPanel key={props.view + '-' + props.id + '-' + props.member} {...props} />
}
