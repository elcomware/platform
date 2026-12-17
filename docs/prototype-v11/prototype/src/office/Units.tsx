import { useState } from 'react'
import { ArrowUpRight, Plus, Target, ClipboardList } from 'lucide-react'
import { desks, unitName, officer, mayEdit, mayReview } from '../../scripts/units.mjs'
import { allowed } from '../../scripts/roles.mjs'
import { planning, annualResult } from './Strategy'
import { DataTable } from './DataTable'
import { money, now, today, uid, type PanelProps, type View } from './model'

export type UnitWork = {
  id: string
  unit: string
  goal: string
  year: string
  owner: string
  title: string
  due: string
  evidence: string
  note: string
  status: string
  kind: string
  metric: string
  reviewer: string
  reviewNote: string
  project: string
  target: number
  actual: number
  budget: number
  trail: { at: string; by: string; status: string; note: string }[]
}
const tools: Record<string, [View, string][]> = {
  Executive: [
    ['strategy', 'Strategic plan'],
    ['reports', 'Management reporting'],
    ['settings', 'Access and delegation'],
  ],
  People: [
    ['people', 'Recruitment & staff'],
    ['payroll', 'Payroll register'],
    ['reviews', 'Review cycles'],
  ],
  Operations: [
    ['control', 'Project controls'],
    ['board', 'Sprint planning'],
    ['support', 'Service requests'],
  ],
  Finance: [
    ['finance', 'Invoices & receipts'],
    ['payroll', 'Voucher approvals'],
    ['projects', 'Projects'],
  ],
  Strategy: [
    ['strategy', 'Plan & scorecards'],
    ['reviews', 'My objectives'],
  ],
  Technology: [
    ['control', 'Delivery controls'],
    ['support', 'Support queue'],
    ['integrations', 'Integrations'],
  ],
  Communications: [
    ['studio', 'Brand & templates'],
    ['cms', 'Publishing'],
    ['menus', 'Site navigation'],
  ],
  Marketing: [
    ['marketing', 'Campaigns'],
    ['cms', 'Website content'],
    ['pages', 'Page builder'],
  ],
  Revenue: [
    ['offers', 'Service portfolio'],
    ['finance', 'Receipts'],
    ['reports', 'Reporting'],
  ],
  Sales: [
    ['crm', 'Prospects'],
    ['contacts', 'Contacts'],
    ['proposals', 'Proposals'],
  ],
}
export function Units(p: PanelProps) {
  const { state, member, update, go } = p,
    me = state.members.find((m) => m.id === member)!
  const director = me.role === 'Executive Director'
  const name = (id: string) => state.members.find((m) => m.id === id)?.name || 'Unassigned'
  const linked = state.unitWork?.find((r) => r.id === p.id)
  const [unit, setUnit] = useState(
    () => linked?.unit ?? (desks.some((d) => d[0] === p.id) ? p.id : unitName(me.role)),
  )
  const [year, chooseYear] = useState(linked?.year ?? today().slice(0, 4))
  const desk = desks.find((d) => d[0] === unit)!
  const owner = state.members.find((m) => m.role === desk[2])?.id ?? member
  const [edit, setEdit] = useState<UnitWork>()
  const [detail, setDetail] = useState(linked?.id ?? '')
  const [reason, remark] = useState('')
  const rows = state.unitWork ?? [],
    plan = planning(state)
  const available = plan.goals.filter((g) => g.annual.some((a) => a.year === +year))
  const goals = available.filter((g) => g.unit === unit).map((g) => annualResult(g, plan, +year))
  const list = rows.filter((r) => r.year === year && r.unit === unit)
  const inbox = rows.filter((r) => r.status === 'For review' && mayReview(me, r))
  const current = rows.find((r) => r.id === detail)
  const [pending, waiting] = useState(false)
  const canCreate = director || (officer(me.role) && unitName(me.role) === unit)
  function create(goal = '') {
    const obj = available.find((g) => g.id === goal) ?? available.find((g) => g.unit === unit)
    setEdit({
      id: uid(),
      unit,
      owner,
      year,
      goal: obj?.id ?? '',
      title: obj?.annual.find((a) => a.year === +year)?.task ?? '',
      kind: desk[3],
      status: 'Planned',
      project: '',
      due: year + '-12-31',
      metric: obj?.measure || 'Completed items',
      target: obj?.annual.find((a) => a.year === +year)?.target ?? 1,
      actual: 0,
      budget: 0,
      reviewer: state.members.find((m) => m.id !== owner && officer(m.role))?.id ?? '',
      evidence: '',
      note: '',
      reviewNote: '',
      trail: [],
    })
    setDetail('')
  }
  async function save(row: UnitWork, status: string, review = false) {
    waiting(true)
    const next = {
      ...row,
      status,
      reviewNote: review ? reason : row.reviewNote,
      trail: [{ at: now(), by: member, status, note: review ? reason : row.note }, ...row.trail],
    }
    const saved = await update(
      (s) => {
        s.unitWork = [next, ...(s.unitWork ?? []).filter((x) => x.id !== row.id)]
      },
      row.kind + ' · ' + status,
    )
    if (saved) {
      setEdit(undefined)
      setDetail(row.id)
      remark('')
    }
    waiting(false)
  }
  function patch(delta: Partial<UnitWork>) {
    if (edit) setEdit({ ...edit, ...delta })
  }
  const show = (row: UnitWork) => {
    setEdit(undefined)
    setDetail(row.id)
    remark('')
  }
  return (
    <div className="suite unit-desk">
      <div className="suite-head">
        <div className="suite-row">
          <label>
            Business unit
            <select
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value)
                setEdit(undefined)
                setDetail('')
              }}
            >
              {desks.map((d) => (
                <option value={d[0]} key={d[0]}>
                  {d[0]} · {d[1]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Plan year
            <select
              value={year}
              onChange={(e) => {
                chooseYear(e.target.value)
                setEdit(undefined)
                setDetail('')
              }}
            >
              {Array.from(
                new Set([
                  year,
                  ...plan.goals.flatMap((g) => g.annual.map((a) => String(a.year))),
                  ...rows.map((r) => r.year),
                ]),
              )
                .sort()
                .map((y) => (
                  <option key={y}>{y}</option>
                ))}
            </select>
          </label>
        </div>
        {canCreate && (
          <button className="suite-btn primary" onClick={() => create()}>
            <Plus size={16} />
            {desk[3]}
          </button>
        )}
      </div>
      <section className="suite-card">
        <div className="suite-head">
          <div>
            <small>
              {desk[1]} · {name(owner)}
            </small>
            <h2>{unit}</h2>
          </div>
          <span className="suite-pill">{year}</span>
        </div>
        <p>{desk[4]}</p>
        <div className="suite-row" style={{ marginTop: 15 }}>
          {tools[unit]
            .filter(([v]) => allowed(me.role, v))
            .map(([v, label]) => (
              <button className="suite-btn" key={v} onClick={() => go(v)}>
                {label}
                <ArrowUpRight size={15} />
              </button>
            ))}
          <button className="suite-btn" onClick={() => go('strategy')}>
            <Target size={15} /> Scorecard
          </button>
        </div>
      </section>
      <div className="suite-stats">
        {[
          ['Unit actions', list.length],
          ['Complete', list.filter((r) => r.status === 'Complete').length],
          ['Late', list.filter((r) => r.status !== 'Complete' && r.due < today()).length],
          ['Planned spend', money(list.reduce((n, r) => n + r.budget, 0))],
        ].map(([k, n]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      {inbox.length > 0 && (
        <section className="suite-card">
          <h3>Awaiting your decision</h3>
          <div className="suite-row">
            {inbox.map((r) => (
              <button
                className="suite-btn"
                key={r.id}
                onClick={() => {
                  setUnit(r.unit)
                  chooseYear(r.year)
                  show(r)
                }}
              >
                {r.unit} · {r.title}
              </button>
            ))}
          </div>
        </section>
      )}
      {edit && (
        <form
          className="suite-card suite-form"
          onSubmit={(e) => {
            e.preventDefault()
            void save(edit, edit.trail.length ? 'In progress' : 'Planned')
          }}
        >
          <h3 className="wide">{edit.kind}</h3>
          <label className="wide">
            Action title
            <input required value={edit.title} onChange={(e) => patch({ title: e.target.value })} />
          </label>
          <label>
            Strategic objective
            <select
              required
              value={edit.goal}
              onChange={(e) => {
                const goal = available.find((g) => g.id === e.target.value)
                const objective = goal?.annual.find((a) => a.year === +year)
                patch({
                  goal: e.target.value,
                  ...(objective && goal ? { metric: goal.measure, target: objective.target } : {}),
                })
              }}
            >
              <option value="">Choose an annual objective</option>
              {available.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.unit} · {g.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Project link
            <select value={edit.project} onChange={(e) => patch({ project: e.target.value })}>
              <option value="">Internal work</option>
              {state.projects.map((q) => (
                <option value={q.id} key={q.id}>
                  {q.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Action owner
            <select
              value={edit.owner}
              required
              onChange={(e) =>
                patch({
                  owner: e.target.value,
                  reviewer: edit.reviewer === e.target.value ? '' : edit.reviewer,
                })
              }
            >
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Approver
            <select value={edit.reviewer} required onChange={(e) => patch({ reviewer: e.target.value })}>
              <option value="">Choose a different reviewer</option>
              {state.members
                .filter((m) => officer(m.role) && m.id !== edit.owner)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Due date
            <input
              required
              type="date"
              min={year + '-01-01'}
              max={year + '-12-31'}
              value={edit.due}
              onChange={(e) => patch({ due: e.target.value })}
            />
          </label>
          <label>
            Budget (FCFA)
            <input
              type="number"
              min="0"
              value={edit.budget}
              onChange={(e) => patch({ budget: +e.target.value })}
            />
          </label>
          <label className="wide">
            Measure
            <input required value={edit.metric} onChange={(e) => patch({ metric: e.target.value })} />
          </label>
          <label>
            Target
            <input
              type="number"
              min="0"
              step="any"
              value={edit.target}
              onChange={(e) => patch({ target: +e.target.value })}
            />
          </label>
          <label>
            Actual
            <input
              type="number"
              min="0"
              step="any"
              value={edit.actual}
              onChange={(e) => patch({ actual: +e.target.value })}
            />
          </label>
          <label>
            Work and next step
            <textarea required value={edit.note} onChange={(e) => patch({ note: e.target.value })} />
          </label>
          <label>
            Evidence or record reference
            <textarea value={edit.evidence} onChange={(e) => patch({ evidence: e.target.value })} />
          </label>
          <div className="suite-row wide">
            <button disabled={pending || !edit.title.trim()} className="suite-btn primary">
              Save action
            </button>
            <button type="button" className="suite-btn" onClick={() => setEdit(undefined)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {current && !edit && (
        <section className="suite-card">
          <div className="suite-head">
            <h2>{current.title}</h2>
            <span className="suite-pill">{current.status}</span>
            <button className="suite-btn" onClick={() => setDetail('')}>
              Close details
            </button>
          </div>
          <p>{current.note}</p>
          <p className="suite-muted">
            Owner · {name(current.owner)} · Due {current.due} · Reviewer · {name(current.reviewer)}
          </p>
          <p>
            {current.metric} · {current.actual} / {current.target} · {money(current.budget)}
          </p>
          <p>Evidence · {current.evidence || 'Add a record before submitting for review.'}</p>
          {current.reviewNote && <p>Review · {current.reviewNote}</p>}
          {mayReview(me, current) && current.status === 'For review' && (
            <label>
              Decision rationale
              <textarea value={reason} onChange={(e) => remark(e.target.value)} />
            </label>
          )}
          <div className="suite-row" style={{ marginBlock: 14 }}>
            {mayEdit(me, current) &&
              !['Approved', 'For review', 'Complete'].includes(current.status) && (
                <>
                  <button className="suite-btn" onClick={() => setEdit(current)}>
                    Update action
                  </button>
                  <button
                    className="suite-btn primary"
                    disabled={pending || !current.evidence.trim()}
                    onClick={() => save(current, 'For review')}
                  >
                    Submit for review
                  </button>
                </>
              )}
            {mayReview(me, current) &&
              current.status === 'For review' &&
              ['Approved', 'Changes needed'].map((status) => (
                <button
                  key={status}
                  className="suite-btn"
                  disabled={pending || !reason.trim()}
                  onClick={() => save(current, status, true)}
                >
                  {status === 'Approved' ? 'Approve' : 'Request changes'}
                </button>
              ))}
            {mayEdit(me, current) && current.status === 'Approved' && (
              <button
                disabled={pending}
                className="suite-btn primary"
                onClick={() => save(current, 'Complete')}
              >
                Mark complete
              </button>
            )}
            <button
              className="suite-btn"
              onClick={() => go('strategy', current.goal + '~' + current.year)}
            >
              View objective
            </button>
            {current.project && allowed(me.role, 'projects') && (
              <button className="suite-btn" onClick={() => go('projects', current.project)}>
                Open project
              </button>
            )}
          </div>
          <details>
            <summary>Decision history</summary>
            {current.trail.map((t, i) => (
              <p key={i}>
                {t.at.slice(0, 10)} · {name(t.by)} · {t.status} · {t.note}
              </p>
            ))}
          </details>
        </section>
      )}
      {goals.length > 0 && (
        <div className="suite-grid">
          {goals.map((g) => (
            <div key={g.id} className="suite-card">
              <h3>{g.title}</h3>
              <p>{g.task}</p>
              <p className="suite-muted">
                {g.measure} · {g.actual ?? '—'} / {g.target} {g.symbol}
              </p>
              <div className="suite-row" style={{ marginTop: 13 }}>
                <button className="suite-btn" onClick={() => go('strategy', g.id + '~' + year)}>
                  Review results
                </button>
                {canCreate && (
                  <button className="suite-btn" onClick={() => create(g.id)}>
                    <ClipboardList size={14} />
                    Plan work
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <DataTable
        key={unit + year}
        rows={list}
        title="Action register"
        help="Open a row’s actions to review the owner, due date and supporting evidence. The register follows the selected business unit and plan year."
        empty="No actions in this unit for the selected year."
        columns={[
          { key: 'title', label: 'Action', value: (r) => r.title },
          { key: 'owner', label: 'Owner', value: (r) => name(r.owner), filter: true },
          { key: 'due', label: 'Due', value: (r) => r.due },
          {
            key: 'status',
            label: 'Status',
            value: (r) => r.status,
            filter: true,
            render: (r) => <span className="suite-pill">{r.status}</span>,
          },
          { key: 'metric', label: 'Measure', value: (r) => r.metric },
          { key: 'actual', label: 'Actual', value: (r) => r.actual },
        ]}
        actions={(r) => [
          { label: 'View & follow up', run: () => show(r) },
          { label: 'Open objective', run: () => go('strategy', r.goal + '~' + r.year) },
          ...(mayEdit(me, r) && !['For review', 'Complete', 'Approved'].includes(r.status)
            ? [
                {
                  label: 'Edit action',
                  run: () => {
                    setDetail('')
                    setEdit(r)
                  },
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}
