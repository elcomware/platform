import { useState, type ReactNode } from 'react'
import {
  UsersRound,
  FolderKanban,
  Network,
  CalendarDays,
  BriefcaseBusiness,
  ReceiptText,
  ArrowRight,
} from 'lucide-react'
import { DataTable } from './DataTable'
import { Hiring } from './Recruitment'
import { PayDesk } from './PayDesk'
import { prepareDocument } from './documentBrand'
import { awardFor } from './Reviews'
import {
  context,
  editPeople,
  contractFor,
  newContract,
  replaceRow,
  ancestry,
  type Employee,
  type Contract,
  type Absence,
} from './people-model'
import { money, today, uid, type PanelProps } from './model'
import './people.css'

export type { PeopleState, PayrollState, Employee } from './people-model'
export { staffDirectory } from './people-model'

type Section = 'Directory' | 'Organisation' | 'Hiring' | 'Open roles' | 'Annual leave'
const tabs = [
  ['Directory', UsersRound],
  ['Organisation', Network],
  ['Hiring', FolderKanban],
  ['Open roles', BriefcaseBusiness],
  ['Annual leave', CalendarDays],
] as const
export function People(p: PanelProps) {
  const { hr, staff } = context(p)
  const [tab, setTab] = useState<Section>('Directory')
  const [selected, setSelected] = useState(p.id)
  const select = (id: string) => {
    setSelected(id)
    setTab('Directory')
  }
  const person = staff.find((m) => m.id === selected)
  if (p.view === 'payroll')
    return (
      <div className="suite people-desk">
        <PayDesk p={p} />
      </div>
    )
  return (
    <div className="suite people-desk">
      <div className="suite-head">
        <div className="suite-tabs" aria-label="People views">
          {tabs
            .filter(([key]) => key !== 'Hiring' || hr)
            .map(([key, Icon]) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  setSelected('')
                  setTab(key)
                }}
              >
                <Icon size={15} />
                {key}
              </button>
            ))}
        </div>
        <button className="suite-btn" onClick={() => p.go('payroll')}>
          <ReceiptText size={16} />
          {hr ? 'Payroll' : 'My payslips'}
        </button>
      </div>
      {tab === 'Hiring' || tab === 'Open roles' ? (
        <Hiring key={tab} p={p} board={tab === 'Open roles'} openPerson={select} />
      ) : tab === 'Organisation' ? (
        <Org p={p} select={select} />
      ) : tab === 'Annual leave' ? (
        <Leave p={p} />
      ) : person ? (
        <EmployeeCard key={person.id} p={p} e={person} select={select} />
      ) : (
        <Directory p={p} select={select} />
      )}
    </div>
  )
}
type Browse = { p: PanelProps; select: (id: string) => void }
function Directory({ p, select }: Browse) {
  const { hr, staff, person, people } = context(p)
  return (
    <>
      <div className="suite-head">
        <div>
          <h2>People directory</h2>
          <p className="suite-muted">
            Open a colleague’s name to see their reporting line, team and location.
          </p>
        </div>
        <button className="suite-btn" onClick={() => select(p.member)}>
          My profile <ArrowRight size={16} />
        </button>
      </div>
      <div className="suite-stats">
        {[
          ['People', staff.length],
          ['Departments', new Set(staff.map((o) => o.unit)).size],
          ['Locations', new Set(staff.map((o) => o.location)).size],
          ['Leave requests', people.leave.filter((l) => l.status === 'Requested').length],
        ].map(([name, n]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <DataTable
        title="Team members and employees"
        rows={staff}
        columns={[
          {
            key: 'name',
            label: 'Name',
            value: (e) => e.name,
            render: (e) => (
              <button className="hr-link" onClick={() => select(e.id)}>
                {e.name}
              </button>
            ),
          },
          { key: 'role', label: 'Position', value: (e) => e.role },
          { key: 'unit', label: 'Department', value: (e) => e.unit, filter: true },
          { key: 'team', label: 'Team', value: (e) => e.team, filter: true },
          {
            key: 'manager',
            label: 'Manager',
            value: (e) => (e.manager ? person(e.manager) : '—'),
            filter: true,
          },
          { key: 'location', label: 'Location', value: (e) => e.location, filter: true },
        ]}
        actions={(e) => [
          { label: 'Open profile', run: () => select(e.id) },
          ...(hr || e.id === p.member || e.manager === p.member
            ? [{ label: 'Performance reviews', run: () => p.go('reviews', e.id) }]
            : []),
          ...(hr ? [{ label: 'Employment terms', run: () => select(e.id) }] : []),
        ]}
      />
      {hr && (
        <p className="suite-muted">
          New hires enter the directory after accepting an offer. Team sign-in permissions are managed
          separately.
        </p>
      )}
    </>
  )
}
function Org({ p, select }: Browse) {
  const { staff, person } = context(p)
  const [key, setKey] = useState<'manager' | 'team' | 'unit' | 'branch' | 'location'>('manager')
  const groups = new Map<string, Employee[]>()
  for (const row of staff) {
    const value = row[key] || 'Unassigned'
    groups.set(value, [...(groups.get(value) ?? []), row])
  }
  function tree(row: Employee, depth = 0): ReactNode {
    const children = groups.get(row.id) ?? []
    return (
      <li key={row.id}>
        <button className="hr-node" onClick={() => select(row.id)}>
          <span className="hr-monogram" aria-hidden="true">
            {row.name
              .split(' ')
              .slice(0, 2)
              .map((x) => x[0])
              .join('')}
          </span>
          <span>
            <strong>{row.name}</strong>
            <small>
              {row.role} · {row.location}
            </small>
          </span>
          {children.length > 0 && <span className="suite-pill">{children.length} direct</span>}
        </button>
        {children.length > 0 && depth < staff.length && (
          <ul>{children.map((e) => tree(e, depth + 1))}</ul>
        )}
      </li>
    )
  }
  return (
    <>
      <div className="suite-head">
        <h2>Organisation chart</h2>
        <label>
          Group by
          <select value={key} onChange={(e) => setKey(e.target.value as typeof key)}>
            <option value="manager">Reporting line</option>
            <option value="unit">Department</option>
            <option value="team">Team</option>
            <option value="branch">Sub-organisation</option>
            <option value="location">Location</option>
          </select>
        </label>
      </div>
      {key === 'manager' ? (
        <div className="suite-card hr-org">
          <ul>
            {staff.filter((e) => !staff.some((manager) => manager.id === e.manager)).map((e) => tree(e))}
          </ul>
        </div>
      ) : (
        <div className="suite-grid">
          {[...groups].map(([name, rows]) => (
            <section className="suite-card" key={name}>
              <div className="suite-head">
                <h3>{name}</h3>
                <span className="suite-pill">{rows.length}</span>
              </div>
              {rows.map((e) => (
                <div className="hr-rule" key={e.id}>
                  <button className="hr-link" onClick={() => select(e.id)}>
                    {e.name}
                  </button>
                  <br />
                  {e.role} · {e.manager ? 'Reports to ' + person(e.manager) : 'Executive team'}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </>
  )
}
function EmployeeCard({ p, e, select }: Browse & { e: Employee }) {
  const { hr, staff, person } = context(p)
  const [edit, setEdit] = useState(false)
  const [error, setError] = useState('')
  const mine = e.id === p.member
  const seat = p.state.members.find((m) => m.id === e.id)
  const [linking, setLinking] = useState(false)
  const { executive } = context(p)
  const source = contractFor(p.state, e.id)
  const fields = [
    ['role', 'Position'],
    ['unit', 'Department'],
    ['team', 'Team'],
    ['branch', 'Sub-organisation'],
    ['location', 'Location'],
  ] as const
  return (
    <>
      <div className="suite-head">
        <button className="suite-btn" onClick={() => select('')}>
          Back to directory
        </button>
        {(hr || mine || e.manager === p.member) && (
          <button className="suite-btn" onClick={() => p.go('reviews', e.id)}>
            Performance reviews
          </button>
        )}
      </div>
      <section className="suite-card">
        <div className="suite-head">
          <div>
            <h2>{e.name}</h2>
            <p>
              {e.role} · {e.unit} · {e.location}
            </p>
          </div>
          {hr && (
            <button className="suite-btn" onClick={() => setEdit(!edit)}>
              {edit ? 'Cancel' : 'Edit assignment'}
            </button>
          )}
        </div>
        {edit && hr ? (
          <form
            className="suite-form"
            onSubmit={async (event) => {
              event.preventDefault()
              const f = new FormData(event.currentTarget)
              const patch = { ...e }
              for (const [key] of fields) {
                patch[key] = String(f.get(key)).trim()
                if (!patch[key]) return setError('Complete each assignment field.')
              }
              patch.manager = String(f.get('manager'))
              if (patch.manager && ancestry(staff, patch.manager).has(e.id))
                return setError('A manager cannot report to someone in their own reporting line.')
              if (
                await p.update((s) => replaceRow(editPeople(s).staff, patch), 'Reporting line updated')
              )
                setEdit(false)
            }}
          >
            {fields.map(([key, name]) => (
              <label key={key}>
                {name}
                <input name={key} defaultValue={e[key]} maxLength={90} required />
              </label>
            ))}
            <label>
              Reports to
              <select name="manager" defaultValue={e.manager}>
                <option value="">No manager</option>
                {staff
                  .filter((x) => !ancestry(staff, x.id).has(e.id))
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
            <p className="suite-muted wide">
              Changing a position does not grant workspace access or permissions.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="wide">
              <button className="suite-btn primary">Save assignment</button>
            </div>
          </form>
        ) : (
          <div className="suite-row">
            <span>
              {e.team} · {e.branch}
            </span>
            {e.manager && (
              <button className="hr-link" onClick={() => select(e.manager)}>
                Reports to {person(e.manager)}
              </button>
            )}
            {staff
              .filter((x) => x.manager === e.id)
              .map((x) => (
                <button key={x.id} className="suite-btn" onClick={() => select(x.id)}>
                  {x.name}
                </button>
              ))}
          </div>
        )}
      </section>
      {(hr || mine) && <Employment p={p} e={e} source={source} />}
      {hr && (
        <section className="suite-card">
          <div className="suite-head">
            <h3>Team sign-in</h3>
            <span className="suite-pill">{seat ? 'Enabled · ' + seat.role : 'No account'}</span>
          </div>
          {seat ? (
            <p className="suite-muted">
              This profile shares one employee record with tasks, reviews, leave and approved payslips.
            </p>
          ) : source?.status !== 'Signed' ? (
            <p>Sign the employment contract before enabling the employee demo.</p>
          ) : executive ? (
            <>
              <p>
                Use this employee record for personal tasks and HR self-service. The employee will appear
                in Demo accounts. Assign additional permissions in Settings if needed.
              </p>
              <button
                className="suite-btn primary"
                disabled={linking}
                onClick={async () => {
                  setLinking(true)
                  try {
                    await p.update((s) => {
                      if (!s.members.some((m) => m.id === e.id))
                        s.members.push({ id: e.id, name: e.name, role: 'Employee' })
                    }, 'Enabled employee self-service')
                  } finally {
                    setLinking(false)
                  }
                }}
              >
                Enable employee demo
              </button>
            </>
          ) : (
            <p>The Executive Director can enable self-service on this profile.</p>
          )}
        </section>
      )}
    </>
  )
}
const cash = [
  ['base', 'Monthly base'],
  ['allowance', 'Cash allowances'],
  ['benefit', 'Employer-funded benefits'],
  ['deduction', 'Other employee deductions'],
] as const
const rates = [
  ['tax', 'Tax on gross cash'],
  ['insurance', 'Employee insurance on base'],
  ['companyInsurance', 'Employer insurance on base'],
] as const
function Employment({ p, e, source }: { p: PanelProps; e: Employee; source?: Contract }) {
  const { hr } = context(p)
  const [edit, setEdit] = useState(false)
  const [error, setError] = useState('')
  const c = source ?? newContract(e.id)
  if (!source && !hr) return <p className="suite-muted">Your contract will appear here once signed.</p>
  const print = () =>
    prepareDocument(p.go, {
      kind: 'Contract',
      title: 'Employment agreement · ' + e.role,
      recipient: e.name,
      email: c.email,
      reference: 'HR-' + c.id.slice(0, 8).toUpperCase(),
      body: [
        e.name + ' · ' + e.role + ' · ' + e.unit,
        e.location + ' · ' + c.starts + ' to ' + (c.expires || 'open-ended'),
        'Category · ' + c.category,
        '## Monthly compensation',
        ...cash.map(([k, label]) => label + ' · ' + money(c[k])),
        ...rates.map(([k, label]) => label + ' · ' + c[k] + '%'),
        'Annual leave · ' + c.leave + ' days',
        '## Agreed terms',
        c.terms,
        'Employee signature ___________________\nEmployer signature ___________________',
      ].join('\n\n'),
    })
  return (
    <section className="suite-card">
      <div className="suite-head">
        <h3>Employment contract</h3>
        {hr && (
          <button className="suite-btn" onClick={() => setEdit(!edit)}>
            {edit ? 'Cancel' : source ? 'Edit contract' : 'Create contract'}
          </button>
        )}
      </div>
      {!edit || !hr ? (
        source ? (
          <>
            <p>
              {c.category} · {c.starts} to {c.expires || 'open-ended'} · {c.status}
            </p>
            <dl className="hr-breakdown">
              {cash.map(([k, label]) => (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{money(c[k])}</dd>
                </div>
              ))}
              {rates.map(([k, label]) => (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{c[k]}%</dd>
                </div>
              ))}
              <div>
                <dt>Annual leave</dt>
                <dd>{c.leave} days</dd>
              </div>
            </dl>
            <p className="hr-preserve">{c.terms}</p>
            <div className="suite-row">
              <button className="suite-btn" onClick={print}>
                Open branded contract
              </button>
              {c.status === 'Signed' && (
                <button className="suite-btn primary" onClick={() => p.go('payroll', e.id)}>
                  {hr ? 'Prepare payroll' : 'My payslips'}
                </button>
              )}
            </div>
          </>
        ) : (
          <p>Enter employment terms before preparing payroll.</p>
        )
      ) : (
        <form
          className="suite-form"
          onSubmit={async (event) => {
            event.preventDefault()
            const f = new FormData(event.currentTarget)
            const text = (k: string) => String(f.get(k) ?? '').trim()
            const patch: Contract = {
              ...c,
              email: text('email'),
              category: text('category'),
              starts: text('starts'),
              expires: text('expires'),
              terms: text('terms'),
              status: text('status') as Contract['status'],
              leave: Number(text('leave')),
            }
            for (const [k] of [...rates, ...cash]) patch[k] = Number(text(k))
            if (patch.expires && patch.expires < patch.starts)
              return setError('The end date precedes the start date.')
            if (!patch.category || !patch.terms) return setError('Complete category and contract terms.')
            if (
              await p.update((s) => replaceRow(editPeople(s).contracts, patch), 'Employment terms saved')
            ) {
              setError('')
              setEdit(false)
            }
          }}
        >
          <p className="suite-muted wide">
            Use fictional monthly amounts in FCFA. The percentages are configurable simulation inputs.
            Verify all rates and legal terms separately before any real use.
          </p>
          <label>
            Employment category
            <input
              required
              name="category"
              defaultValue={c.category}
              placeholder="Permanent · Grade 3"
            />
          </label>
          <label>
            Employee email
            <input type="email" name="email" defaultValue={c.email} />
          </label>
          <label>
            Start date
            <input type="date" name="starts" required defaultValue={c.starts} />
          </label>
          <label>
            End date (optional)
            <input type="date" name="expires" defaultValue={c.expires} />
          </label>
          {cash.map(([k, label]) => (
            <label key={k}>
              {label} (FCFA)
              <input type="number" step={1} name={k} required min={0} max={1e10} defaultValue={c[k]} />
            </label>
          ))}
          {rates.map(([k, label]) => (
            <label key={k}>
              {label} (%)
              <input name={k} type="number" min={0} max={100} step="0.01" defaultValue={c[k]} required />
            </label>
          ))}
          <label>
            Annual leave days
            <input type="number" min={0} max={366} name="leave" required defaultValue={c.leave} />
          </label>
          <label className="wide">
            Terms, conditions and benefits
            <textarea name="terms" rows={5} required defaultValue={c.terms} />
          </label>
          <label>
            Contract status
            <select name="status" defaultValue={c.status}>
              <option>Draft</option>
              <option>Signed</option>
              <option>Ended</option>
            </select>
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="wide">
            <button className="suite-btn primary">Save contract</button>
          </div>
        </form>
      )}
    </section>
  )
}

function Leave({ p }: { p: PanelProps }) {
  const { hr, person, staff, people } = context(p)
  const [employee, setEmployee] = useState(p.member)
  const [selected, setSelected] = useState('')
  const [year, setYear] = useState(today().slice(0, 4))
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(hr)
  const contract = contractFor(p.state, employee)
  const all = people.leave.filter((l) => l.employee === employee && l.from.startsWith(year + '-'))
  const allowance = awardFor(p.state, employee, Number(year))?.leave ?? contract?.leave ?? 0
  const days = (status: string) => all.filter((l) => l.status === status).reduce((n, l) => n + l.days, 0)
  const approved = days('Approved')
  const remaining = allowance - approved
  const current = all.find((l) => l.id === selected)
  const rows = showAll && hr ? people.leave : all
  const open = (l: Absence) => {
    setSelected(l.id)
    setEmployee(l.employee)
    setYear(l.from.slice(0, 4))
    setError('')
  }
  const letter = (l: Absence) =>
    prepareDocument(p.go, {
      kind: 'Letter',
      title: 'Annual leave · ' + l.status,
      recipient: person(l.employee),
      email: contractFor(p.state, l.employee)?.email,
      body: [
        'Dear ' + person(l.employee) + ',',
        'Your annual leave request for ' +
          l.days +
          ' days from ' +
          l.from +
          ' to ' +
          l.to +
          ' has been ' +
          l.status.toLowerCase() +
          '.',
        l.note,
        'People team',
      ].join('\n\n'),
    })
  return (
    <>
      <div className="suite-head">
        <h2>Annual leave</h2>
        <div className="suite-row">
          {hr && (
            <label>
              Employee
              <select
                value={employee}
                onChange={(e) => {
                  setEmployee(e.target.value)
                  setSelected('')
                  setShowAll(false)
                }}
              >
                {staff.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Leave year
            <input
              type="number"
              min={2000}
              max={2200}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
        </div>
      </div>
      <div className="suite-stats">
        {[
          ['Annual entitlement', allowance],
          ['Approved', approved],
          ['Pending', days('Requested')],
          ['Balance', remaining],
        ].map(([name, n]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {current ? (
        <section className="suite-card">
          <div className="suite-head">
            <h3>
              {person(current.employee)} · {current.status}
            </h3>
            <button className="suite-btn" onClick={() => setSelected('')}>
              Close details
            </button>
          </div>
          <p>
            {current.from} – {current.to} · {current.days} days
          </p>
          <p>{current.reason}</p>
          {current.status === 'Requested' ? (
            hr && (
              <form
                className="suite-form"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  const status = String(f.get('status')) as Absence['status']
                  if (status === 'Approved' && remaining < current.days)
                    return setError('Review the leave entitlement before approving additional days.')
                  if (
                    await p.update(
                      (s) =>
                        replaceRow(editPeople(s).leave, {
                          ...current,
                          status,
                          reviewer: p.member,
                          note: String(f.get('note')).trim(),
                        }),
                      'Leave decision recorded',
                    )
                  )
                    setError('')
                }}
              >
                <label>
                  Decision
                  <select required name="status" defaultValue="">
                    <option value="">Choose</option>
                    <option>Approved</option>
                    <option>Declined</option>
                  </select>
                </label>
                <label>
                  Message to employee
                  <input name="note" required />
                </label>
                <div className="wide">
                  <button className="suite-btn primary">Save leave decision</button>
                </div>
              </form>
            )
          ) : (
            <>
              <p>
                {person(current.reviewer)} · {current.note}
              </p>
              <button className="suite-btn" onClick={() => letter(current)}>
                Open decision letter
              </button>
            </>
          )}
        </section>
      ) : (
        <section className="suite-card">
          <h3>Request leave · {person(employee)}</h3>
          <form
            key={employee + year}
            className="suite-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = e.currentTarget
              const f = new FormData(form)
              const from = String(f.get('from')),
                to = String(f.get('to')),
                count = Number(f.get('days'))
              if (
                !from.startsWith(year + '-') ||
                !to.startsWith(year + '-') ||
                from > to ||
                count > 1 + (Date.parse(to) - Date.parse(from)) / 86400000
              )
                return setError('Check the leave year and the number of days between these dates.')
              if (all.some((l) => l.status !== 'Declined' && l.from <= to && l.to >= from))
                return setError('There is already a leave request for these dates.')
              const row: Absence = {
                id: uid(),
                employee,
                from,
                to,
                days: count,
                status: 'Requested',
                note: '',
                reviewer: '',
                reason: String(f.get('reason')).trim(),
              }
              if (await p.update((s) => editPeople(s).leave.unshift(row), 'Annual leave requested')) {
                form.reset()
                open(row)
              }
            }}
          >
            <label>
              From
              <input name="from" type="date" min={year + '-01-01'} max={year + '-12-31'} required />
            </label>
            <label>
              Through
              <input name="to" type="date" required min={year + '-01-01'} max={year + '-12-31'} />
            </label>
            <label>
              Working days
              <input type="number" name="days" required min={1} max={366} />
            </label>
            <label>
              Handover plan
              <input required name="reason" />
            </label>
            <div className="wide">
              <button className="suite-btn primary">Request leave</button>
            </div>
          </form>
        </section>
      )}
      {hr && (
        <div className="suite-tabs">
          <button aria-pressed={showAll} onClick={() => setShowAll(true)}>
            All requests
          </button>
          <button aria-pressed={!showAll} onClick={() => setShowAll(false)}>
            Selected employee and year
          </button>
        </div>
      )}
      <DataTable
        title="Leave register"
        rows={rows}
        columns={[
          {
            key: 'employee',
            label: 'Employee',
            value: (l) => person(l.employee),
            render: (l) => (
              <button className="hr-link" onClick={() => open(l)}>
                {person(l.employee)}
              </button>
            ),
          },
          { key: 'from', label: 'From', value: (l) => l.from },
          { key: 'to', label: 'Through', value: (l) => l.to },
          { key: 'days', label: 'Days', value: (l) => l.days },
          { key: 'status', label: 'Status', value: (l) => l.status, filter: true },
        ]}
        actions={(l) => [
          { label: 'View request', run: () => open(l) },
          ...(l.status !== 'Requested' ? [{ label: 'Decision letter', run: () => letter(l) }] : []),
        ]}
      />
    </>
  )
}
