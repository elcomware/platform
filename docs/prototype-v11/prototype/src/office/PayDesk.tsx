import { HelpTip } from './HelpTip'
import { useState } from 'react'
import { calculatePay } from '../../scripts/hr.mjs'
import { DataTable } from './DataTable'
import { awardFor } from './Reviews'
import { prepareDocument } from './documentBrand'
import { context, replaceRow, type Voucher, type Contract } from './people-model'
import { money, now, today, uid, type PanelProps } from './model'

function newVoucher(p: PanelProps, c: Contract, period: string): Voucher {
  const { staff } = context(p)
  const row = staff.find((x) => x.id === c.employee)!
  return {
    id: uid(),
    period,
    employee: c.employee,
    name: row.name,
    role: row.role,
    contract: c,
    bonus: 0,
    review: '',
    notes: '',
    net: 0,
    cost: 0,
    status: 'Draft',
    createdBy: p.member,
    approvedBy: '',
    paidOn: '',
    reference: '',
    comment: '',
    trail: [],
  }
}
function inPeriod(c: Contract, period: string) {
  return (
    c.status === 'Signed' &&
    c.starts.slice(0, 7) <= period &&
    (!c.expires || c.expires.slice(0, 7) >= period)
  )
}
const line = (v: Voucher, full = true): [string, number][] => {
  const pay = calculatePay(v.contract, v.bonus)
  return [
    ['Monthly base', v.contract.base],
    ['Cash allowances', v.contract.allowance],
    ['Bonus', v.bonus],
    ['Gross cash', pay.gross],
    ['Employee insurance', -pay.insurance],
    ['Tax withheld', -pay.withheld],
    ['Other deductions', -v.contract.deduction],
    ['Net pay', pay.net],
    ...(full
      ? ([
          ['Non-cash benefits', v.contract.benefit],
          ['Employer insurance', pay.contribution],
          ['Employer cost', pay.cost],
        ] as [string, number][])
      : []),
  ]
}
export function PayDesk({ p }: { p: PanelProps }) {
  const { hr, finance, staff, person, people, payroll } = context(p)
  const [selected, setSelected] = useState(
    hr
      ? (payroll.vouchers.find((v) => v.employee === p.id && v.period === today().slice(0, 7))?.id ?? '')
      : '',
  )
  const [period, setPeriod] = useState(today().slice(0, 7))
  const [error, setError] = useState('')
  const [newFor, setNewFor] = useState(hr && !selected ? p.id : '')
  const current = payroll.vouchers.find((v) => v.id === selected)
  const signed = people.contracts.filter(
    (c) => inPeriod(c, period) && staff.some((o) => o.id === c.employee),
  )
  const contract = signed.find((c) => c.employee === newFor)
  const open = (id = '') => {
    setError('')
    setNewFor('')
    setSelected(id)
  }
  const filtered = payroll.vouchers.filter((v) => !period || v.period === period)
  const send = async (v: Voucher) => {
    const used = payroll.vouchers.filter((old) => old.id !== v.id)
    if (v.review && used.some((o) => o.review === v.review)) {
      setError('This award has already been included in a voucher.')
      return
    }
    if (used.some((o) => o.employee === v.employee && o.period === v.period)) {
      setError('This person already has a voucher for the selected month.')
      return
    }
    if (!v.period || v.net < 0) {
      setError('Choose a period and review the deductions. Net pay cannot be negative.')
      return
    }
    const patch = {
      ...v,
      trail: [
        ...v.trail,
        { by: p.member, at: now(), status: v.status, note: v.comment || v.reference || v.notes },
      ],
    }
    if (
      await p.update(
        (s) => replaceRow((s.payroll ??= { vouchers: [] }).vouchers, patch),
        'Payroll voucher · ' + v.status,
      )
    )
      open(v.id)
  }
  const draft = current ?? (contract ? newVoucher(p, contract, period) : null)
  const canDecide = finance && draft && draft.createdBy !== p.member && draft.employee !== p.member
  const editing = hr && draft && (draft.status === 'Draft' || draft.status === 'Returned')
  const print = (v: Voucher, slip: boolean) =>
    prepareDocument(p.go, {
      title: (slip ? 'Payslip' : 'Payroll voucher') + ' · ' + v.period,
      kind: slip ? 'Payslip' : 'Report',
      recipient: v.name,
      email: slip ? v.contract.email : '',
      reference: 'PAY-' + v.id.slice(0, 8).toUpperCase(),
      body: [
        v.role + ' · ' + v.contract.category,
        v.status + (v.reference ? ' · ' + v.reference + ' · ' + v.paidOn : ''),
        '## Pay breakdown',
        ...line(v, !slip).map(([name, n]) => name + ' · ' + money(n)),
        ...(slip
          ? []
          : [
              'Prepared by ' + person(v.createdBy),
              v.notes,
              ...v.trail.map(
                (a) => a.at.slice(0, 10) + ' · ' + person(a.by) + ' · ' + a.status + ' ' + a.note,
              ),
            ]),
        'Illustrative payroll for demonstration only.',
      ]
        .filter(Boolean)
        .join('\n\n'),
    })
  if (draft)
    return (
      <>
        <div className="suite-head">
          <div>
            <p className="suite-muted">
              {draft.role} · {draft.period}
            </p>
            <h2>{draft.name}</h2>
          </div>
          <button className="suite-btn" onClick={() => open()}>
            All vouchers
          </button>
        </div>
        <div className="suite-row">
          <span className="suite-pill">{draft.status}</span>
          <span>Contract · {draft.contract.category}</span>
          {current && (hr || finance) && (
            <button className="suite-btn" onClick={() => print(draft, false)}>
              Open branded voucher
            </button>
          )}
          {current && ['Approved', 'Paid'].includes(current.status) && (
            <button className="suite-btn primary" onClick={() => print(current, true)}>
              Open payslip
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {editing ? (
          <PayEditor
            key={draft.employee + draft.period + draft.status}
            p={p}
            draft={draft}
            send={send}
          />
        ) : (
          <>
            <section className="suite-card">
              <h3>Pay breakdown</h3>
              <PayLines v={draft} full={hr || finance} />
            </section>
            {finance && !canDecide && ['Submitted', 'Approved'].includes(draft.status) && (
              <p className="suite-card">
                Another authorised reviewer must handle this voucher. Switch to an independent Finance
                Officer or Executive Director.
              </p>
            )}
            {canDecide && draft.status === 'Submitted' && (
              <section className="suite-card">
                <h3>Finance review</h3>
                <p>
                  Submitted by {person(draft.createdBy)} · {draft.notes || 'No additional comments'}
                </p>
                <form
                  className="suite-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const fields = new FormData(e.currentTarget)
                    const status = fields.get('action') === 'return' ? 'Returned' : 'Approved'
                    void send({
                      ...draft,
                      approvedBy: p.member,
                      status,
                      comment: String(fields.get('comment')).trim(),
                    })
                  }}
                >
                  <label>
                    Decision
                    <select name="action" required defaultValue="">
                      <option value="">Choose a decision</option>
                      <option value="approve">Approve payment</option>
                      <option value="return">Return for revision</option>
                    </select>
                  </label>
                  <label>
                    Finance note
                    <input required name="comment" pattern=".*\S.*" />
                  </label>
                  <div className="wide">
                    <button className="suite-btn primary">Confirm decision</button>
                  </div>
                </form>
              </section>
            )}
            {canDecide && draft.status === 'Approved' && (
              <section className="suite-card">
                <h3>Payment record</h3>
                <p>No funds move in this demo. Record a fictional payment to settle the voucher.</p>
                <form
                  className="suite-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    const reference = String(f.get('reference')).trim()
                    if (!reference) return setError('Enter the payment reference.')
                    void send({
                      ...draft,
                      approvedBy: p.member,
                      status: 'Paid',
                      comment: '',
                      reference,
                      paidOn: String(f.get('paidOn')),
                    })
                  }}
                >
                  <label>
                    Payment date
                    <input type="date" name="paidOn" required defaultValue={today()} max={today()} />
                  </label>
                  <label>
                    Payment reference
                    <input name="reference" required />
                  </label>
                  <div className="wide">
                    <button className="suite-btn primary">Mark paid in demo</button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
        {current && (hr || finance) && (
          <section className="suite-card">
            <h3>Approval history</h3>
            {draft.trail
              .slice()
              .reverse()
              .map((a, i) => (
                <div className="hr-rule" key={i}>
                  <strong>{a.status}</strong> · {person(a.by)} · {a.at.slice(0, 10)}
                  <p>{a.note}</p>
                </div>
              ))}
          </section>
        )}
      </>
    )
  return (
    <>
      <div className="suite-head">
        <div>
          <div className="suite-row">
            <h2>{hr || finance ? 'Payroll and approvals' : 'My payslips'}</h2>
            <HelpTip label="Pay period">
              {hr
                ? 'Prepare one voucher per signed contract each month.'
                : finance
                  ? 'Review submitted vouchers before recording a payment.'
                  : 'Your payslips are available after approval.'}
            </HelpTip>
          </div>
        </div>
        <label>
          Pay period
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
      </div>
      <div className="suite-row">
        <button className="suite-btn" onClick={() => setPeriod('')}>
          All periods
        </button>
        <button className="suite-btn" onClick={() => setPeriod(today().slice(0, 7))}>
          Current month
        </button>
        {hr && (
          <button className="suite-btn" onClick={() => p.go('people')}>
            Manage contracts
          </button>
        )}
        {finance && (
          <button className="suite-btn" onClick={() => p.go('finance')}>
            Finance
          </button>
        )}
      </div>
      <div className="suite-stats">
        <div>
          <small>Vouchers</small>
          <strong>{filtered.length}</strong>
        </div>
        {(hr || finance) && (
          <>
            <div>
              <small>Awaiting approval</small>
              <strong>{filtered.filter((v) => v.status === 'Submitted').length}</strong>
            </div>
            <div>
              <small>Employer cost</small>
              <strong>{money(filtered.reduce((n, v) => n + v.cost, 0))}</strong>
            </div>
          </>
        )}
        <div>
          <small>Net pay</small>
          <strong>{money(filtered.reduce((n, v) => n + v.net, 0))}</strong>
        </div>
      </div>
      {hr && period && (
        <section className="suite-card">
          <h3>Prepare payroll · {period}</h3>
          {signed.length === 0 ? (
            <p>Add a signed employment contract covering this month in the People directory.</p>
          ) : (
            <div className="suite-row">
              {signed.map((c) => {
                const existing = filtered.find((v) => v.employee === c.employee)
                return (
                  <button
                    className="suite-btn"
                    key={c.id}
                    onClick={() => (existing ? open(existing.id) : setNewFor(c.employee))}
                  >
                    {person(c.employee)} · {existing?.status ?? 'Prepare'}
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}
      <DataTable
        title="Payment register"
        rows={filtered}
        columns={[
          {
            key: 'name',
            label: 'Employee',
            value: (v) => v.name,
            render: (v) => (
              <button className="hr-link" onClick={() => open(v.id)}>
                {v.name}
              </button>
            ),
          },
          { key: 'period', label: 'Period', value: (v) => v.period, filter: true },
          { key: 'net', label: 'Net', value: (v) => v.net, render: (v) => money(v.net) },
          { key: 'status', label: 'Status', value: (v) => v.status, filter: true },
          { key: 'paid', label: 'Payment', value: (v) => v.paidOn || '—' },
        ]}
        actions={(v) => [
          {
            label:
              finance && v.createdBy !== p.member && v.employee !== p.member && v.status === 'Submitted'
                ? 'Review voucher'
                : 'Open voucher',
            run: () => open(v.id),
          },
          ...(['Approved', 'Paid'].includes(v.status)
            ? [{ label: 'Prepare payslip', run: () => print(v, true) }]
            : []),
        ]}
        empty="No vouchers in this period. Switch to all periods to see earlier records."
      />
    </>
  )
}
function PayLines({ v, full }: { v: Voucher; full: boolean }) {
  return (
    <dl className="hr-breakdown">
      {line(v, full).map(([name, n]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{money(n)}</dd>
        </div>
      ))}
    </dl>
  )
}
function PayEditor({
  p,
  draft,
  send,
}: {
  p: PanelProps
  draft: Voucher
  send: (v: Voucher) => Promise<void>
}) {
  const { people } = context(p)
  const [bonus, setBonus] = useState(draft.bonus)
  const [review, setReview] = useState(draft.review)
  const [notes, setNotes] = useState(draft.notes)
  const contract = people.contracts.find((c) => c.employee === draft.employee)
  if (!contract || !inPeriod(contract, draft.period))
    return (
      <p role="alert">
        This contract does not cover the selected month. Review its dates and signature before
        continuing.
      </p>
    )
  const { net, cost } = calculatePay(contract, bonus)
  const payments = {
    ...draft,
    createdBy: p.member,
    approvedBy: '',
    bonus,
    review,
    notes,
    comment: '',
    contract,
    net,
    cost,
  }
  const year = Number(draft.period.slice(0, 4))
  const warnings = payments.net < 0 || !Number.isSafeInteger(bonus) || bonus < 0 || bonus > 1e10
  return (
    <div className="suite-grid">
      <section className="suite-card">
        <div className="suite-row">
          <h3>Contract and adjustments</h3>
          <HelpTip label="Contract and adjustments">
            Employee and employer insurance use the monthly base salary. Tax uses gross cash. Non-cash
            benefits increase employer cost. The example uses the entered rates for a full month without
            proration.
          </HelpTip>
        </div>
        <p>
          {money(contract.base)} monthly base · {contract.insurance}% employee insurance ·{' '}
          {contract.companyInsurance}% employer insurance · {contract.tax}% tax
        </p>

        <label>
          One-time bonus in FCFA
          <input
            type="number"
            min={0}
            step={1}
            max={1e10}
            value={String(bonus)}
            onChange={(e) => {
              setBonus(Number(e.target.value))
              setReview('')
            }}
          />
        </label>
        {[year, year - 1].map((y) => {
          const award = awardFor(p.state, draft.employee, y)
          return award && award.bonus > 0 ? (
            <button
              key={y}
              className="suite-btn"
              onClick={() => {
                setBonus(award.bonus)
                setReview(award.reviewId)
              }}
            >
              {review === award.reviewId ? 'Linked' : 'Apply'} · {y} award · {money(award.bonus)}
            </button>
          ) : null
        })}
        <label>
          Notes for Finance
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {draft.comment && <p>Finance feedback · {draft.comment}</p>}
        <div className="suite-row">
          <button
            className="suite-btn"
            disabled={warnings}
            onClick={() => send({ ...payments, status: 'Draft' })}
          >
            Save voucher
          </button>
          <button
            className="suite-btn primary"
            disabled={warnings}
            onClick={() => send({ ...payments, status: 'Submitted' })}
          >
            Submit to Finance
          </button>
        </div>
        {warnings && (
          <p role="alert">
            Review the bonus and deductions. Values must be whole FCFA and net pay cannot be negative.
          </p>
        )}
      </section>
      <section className="suite-card">
        <h3>Live calculation</h3>
        <PayLines v={payments} full={true} />
      </section>
    </div>
  )
}
