// Only fictional applicants, contracts and vouchers belong in this demonstration.
// All configured rates are examples entered by the user, with separate employee
// and employer costs. Round each line to whole FCFA before summing the voucher.
export function calculatePay(c, bonus) {
  const gross = c.base + c.allowance + bonus
  const insurance = Math.round((c.base * c.insurance) / 100)
  const contribution = Math.round((c.base * c.companyInsurance) / 100)
  const withheld = Math.round((gross * c.tax) / 100)
  const net = gross - insurance - withheld - c.deduction
  const cost = gross + contribution + c.benefit
  return { gross, insurance, contribution, withheld, net, cost }
}
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const string = (x) => typeof x === 'string' && x.length <= 18000
const strings = (row, keys) => isObj(row) && keys.split(' ').every((k) => string(row[k]))
const list = (rows, check) => Array.isArray(rows) && rows.length <= 4000 && rows.every(check)
const records = (a, check) =>
  list(a, (o) => isObj(o) && string(o.id) && o.id && check(o)) &&
  new Set(a.map((o) => o.id)).size === a.length
const amount = (x) => Number.isSafeInteger(x) && x >= 0 && x <= 1e12
const date = (x) =>
  string(x) &&
  /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x
const rate = (x) => Number.isFinite(x) && x >= 0 && x <= 100
const contract = (c) =>
  strings(c, 'id employee email category starts expires terms status') &&
  date(c.starts) &&
  (!c.expires || (date(c.expires) && c.expires >= c.starts)) &&
  ['Draft', 'Signed', 'Ended'].includes(c.status) &&
  [c.base, c.allowance, c.benefit, c.deduction, c.leave].every(amount) &&
  c.leave <= 366 &&
  [c.insurance, c.companyInsurance, c.tax].every(rate)
const voucher = (v) => {
  if (
    !strings(
      v,
      'period employee name role review notes status createdBy approvedBy paidOn reference comment',
    ) ||
    !contract(v.contract) ||
    v.contract.employee !== v.employee ||
    v.contract.status !== 'Signed' ||
    !amount(v.bonus) ||
    !date(v.period + '-01') ||
    v.contract.starts.slice(0, 7) > v.period ||
    (v.contract.expires && v.contract.expires.slice(0, 7) < v.period) ||
    !['Draft', 'Submitted', 'Approved', 'Returned', 'Paid'].includes(v.status) ||
    (v.status === 'Paid' && (!date(v.paidOn) || !v.reference.trim())) ||
    !list(v.trail, (t) => strings(t, 'at by status note'))
  )
    return false
  const { net, cost } = calculatePay(v.contract, v.bonus)
  return net === v.net && cost === v.cost && net >= 0
}
const assessment = (a) =>
  strings(a, 'stage reviewer at notes evidence') &&
  list(
    a.ratings,
    (r) => strings(r, 'criterion') && Number.isInteger(r.score) && r.score >= 1 && r.score <= 5,
  )
const names = (a) => list(a, (s) => string(s) && s.trim()) && a.length > 0 && a.length <= 30
const unique = (rows, field) => new Set(rows.map(field)).size === rows.length
// Responsibility is independent of the reporting line. An onboarding owner must
// have an active workspace seat. A new starter can receive tasks before sign-in.
const currentDay = () => new Date().toISOString().slice(0, 10)
export function onboardingPlan(members, employee, owner, starts, manager) {
  const seat = (id) => members.some((m) => m.id === id)
  const lead = seat(manager) ? manager : owner
  const technology = members.find((m) => m.role === 'Technology Officer')?.id ?? owner
  const task = (id, title, assignee, offset) => {
    const due = new Date(starts)
    due.setUTCDate(due.getUTCDate() + offset)
    return {
      id,
      title,
      assignee,
      due: due.toISOString().slice(0, 10),
      status: /** @type {'To do'|'In progress'|'Blocked'|'Done'} */ ('To do'),
      note: '',
      completedBy: '',
      completedOn: '',
    }
  }
  return {
    id: employee,
    employee,
    owner,
    starts,
    tasks: [
      task('welcome', 'Confirm the start date and send the welcome pack', owner, -3),
      task('access', 'Prepare equipment and arrange account access', technology, -1),
      task('team', 'Review team contacts and working agreements', employee, 0),
      task('priorities', 'Agree the first week’s priorities together', lead, 2),
      task('support', 'Review the first week and identify support needs', owner, 7),
      task('month', 'Hold the first-month check-in', lead, 30),
    ],
  }
}
export function seedOnboarding(s) {
  if (!s.people || s.people.onboarding !== undefined) return
  const sample =
    s.members.some((m) => m.id === 'm7' && m.role === 'Volunteer' && m.name === 'Sena Dovi') &&
    s.members.some((m) => m.id === 'm8' && m.role === 'People Officer' && m.name === 'Mina Agbo')
  if (!sample) return
  const plan = onboardingPlan(s.members, 'm7', 'm8', currentDay(), 'm1')
  for (const task of plan.tasks.slice(0, 3))
    Object.assign(task, { status: 'Done', completedBy: task.assignee, completedOn: task.due })
  plan.tasks[3].status = 'In progress'
  s.people.onboarding = [plan]
}

function validPlans(p, members) {
  if (p.onboarding === undefined) return true
  const seats = new Set(Array.isArray(members) ? members.map((m) => m?.id) : [])
  const staff = new Set(p.staff.map((m) => m.id))
  const seat = (id) => !members || seats.has(id)
  return records(
    p.onboarding,
    (plan) =>
      Object.keys(plan).length === 5 &&
      strings(plan, 'employee owner starts') &&
      plan.id === plan.employee &&
      (staff.has(plan.employee) || seat(plan.employee)) &&
      plan.owner.trim() &&
      plan.owner !== plan.employee &&
      seat(plan.owner) &&
      date(plan.starts) &&
      records(
        plan.tasks,
        (t) =>
          Object.keys(t).length === 8 &&
          strings(t, 'title assignee due status note completedBy completedOn') &&
          t.title.trim() &&
          t.title.length <= 140 &&
          t.note.length <= 1000 &&
          t.assignee.trim() &&
          (seat(t.assignee) || t.assignee === plan.employee) &&
          date(t.due) &&
          ['To do', 'In progress', 'Blocked', 'Done'].includes(t.status) &&
          (t.status !== 'Blocked' || t.note.trim()) &&
          (t.status === 'Done'
            ? t.completedBy.trim() &&
              (t.completedBy === plan.employee || seat(t.completedBy)) &&
              date(t.completedOn) &&
              t.completedOn <= currentDay()
            : !t.completedBy && !t.completedOn),
      ) &&
      plan.tasks.length > 0 &&
      plan.tasks.length <= 60,
  )
}

function visiblePlans(p, id) {
  if (p.onboarding === undefined) return {}
  const reports = new Set(p.staff.filter((m) => m.manager === id).map((m) => m.id))
  return {
    onboarding: p.onboarding.flatMap((plan) => {
      if (plan.employee === id || plan.owner === id || reports.has(plan.employee)) return [plan]
      const tasks = plan.tasks.filter((t) => t.assignee === id)
      return tasks.length ? [{ ...plan, tasks }] : []
    }),
  }
}

// A non-HR owner can coordinate milestones on their plan. Contributors can
// record their own work only. Merge updates back into the complete plan so a
// restricted view can never erase colleagues' tasks or employment records.
function applyPlans(people, visible, plans, id) {
  const old = people.onboarding
  if (!Array.isArray(plans) || !visible || !old || plans.length !== visible.length) return null
  const proposed = new Map(plans.map((plan) => [plan.id, plan]))
  const merged = []
  for (const plan of old) {
    const edit = proposed.get(plan.id)
    if (!edit) {
      merged.push(plan)
      continue
    }
    if (edit.owner !== plan.owner || edit.employee !== plan.employee || edit.starts !== plan.starts)
      return null
    const manages = plan.owner === id
    const known = new Map(plan.tasks.map((task) => [task.id, task]))
    const changes = new Map()
    for (const task of edit.tasks) {
      const original = known.get(task.id)
      if (same(original, task)) continue
      if (
        !manages &&
        (!original ||
          original.assignee !== id ||
          task.assignee !== id ||
          task.due !== original.due ||
          task.title !== original.title)
      )
        return null
      if (task.status === 'Done') {
        if (original?.status === 'Done') {
          if (task.completedBy !== original.completedBy || task.completedOn !== original.completedOn)
            return null
        } else if (task.completedBy !== id || task.completedOn !== currentDay()) return null
      }
      changes.set(task.id, task)
    }
    if (manages) {
      const ids = new Set(edit.tasks.map((t) => t.id))
      if (plan.tasks.some((t) => !ids.has(t.id))) return null
      merged.push(edit)
    } else {
      merged.push({ ...plan, tasks: plan.tasks.map((t) => changes.get(t.id) ?? t) })
    }
  }
  return same(visiblePlans({ ...people, onboarding: merged }, id).onboarding, plans) ? merged : null
}

export function validHR({ people: p, payroll: b, members }) {
  if (p !== undefined) {
    if (
      !isObj(p) ||
      !records(p.staff, (o) => strings(o, 'name role unit team branch location manager')) ||
      !validPlans(p, members) ||
      !records(
        p.jobs,
        (j) =>
          strings(j, 'title description unit location closing status') &&
          names(j.stages) &&
          names(j.criteria) &&
          (!j.closing || date(j.closing)) &&
          ['Draft', 'Published', 'Closed'].includes(j.status),
      ) ||
      !records(
        p.candidates,
        (c) =>
          strings(
            c,
            'job name email source applied portfolio status decision message terms start employee sent',
          ) &&
          p.jobs.some((j) => j.id === c.job) &&
          ['In review', 'Offer', 'Declined', 'Hired', 'Withdrawn'].includes(c.status) &&
          records(c.assessments, assessment) &&
          amount(c.stage) &&
          amount(c.salary) &&
          (c.note === undefined || string(c.note)),
      ) ||
      !records(p.contracts, contract) ||
      !unique(p.contracts, (c) => c.employee) ||
      !records(
        p.leave,
        (l) =>
          strings(l, 'employee from to reason status note reviewer') &&
          date(l.from) &&
          date(l.to) &&
          l.from <= l.to &&
          l.from.slice(0, 4) === l.to.slice(0, 4) &&
          amount(l.days) &&
          l.days > 0 &&
          l.days <= 1 + (Date.parse(l.to) - Date.parse(l.from)) / 86400000 &&
          ['Requested', 'Approved', 'Declined'].includes(l.status),
      )
    )
      return false
  }
  return (
    b === undefined ||
    (isObj(b) &&
      records(b.vouchers, voucher) &&
      unique(b.vouchers, (v) => v.employee + '/' + v.period) &&
      unique(
        b.vouchers.filter((v) => v.review),
        (v) => v.review,
      ))
  )
}
const hr = 'People Officer',
  finance = 'Finance Officer'
export function visibleHR(state, member) {
  const { role, id } = member
  const out = {}
  const p = state.people
  if (p) {
    if (role === hr || role === 'Executive Director') out.people = p
    else
      out.people = {
        staff: p.staff.map(({ id, name, role, unit, team, branch, location, manager }) => ({
          id,
          name,
          role,
          unit,
          team,
          branch,
          location,
          manager,
        })),
        contracts: p.contracts.filter((c) => c.employee === id && c.status !== 'Draft'),
        jobs: p.jobs.filter((j) => j.status === 'Published'),
        candidates: [],
        leave: p.leave.filter((l) => l.employee === id),
        ...visiblePlans(p, id),
      }
  }
  if (state.payroll) {
    out.payroll = {
      vouchers: state.payroll.vouchers
        .filter(
          (v) =>
            role === hr ||
            role === 'Executive Director' ||
            (role === finance && v.status !== 'Draft') ||
            (v.employee === id && ['Approved', 'Paid'].includes(v.status)),
        )
        .map((v) =>
          role === hr || role === finance || role === 'Executive Director'
            ? v
            : {
                ...v,
                trail: [],
                notes: '',
                comment: '',
                createdBy: '',
                approvedBy: '',
                review: '',
                reference: v.status === 'Paid' ? 'Recorded' : '',
              },
        ),
    }
  }
  return out
}
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y)
const snapshot = (v) => [
  v.id,
  v.employee,
  v.name,
  v.role,
  v.period,
  v.net,
  v.cost,
  v.bonus,
  v.review,
  v.contract,
  v.notes,
  v.createdBy,
]
export function applyHR(next, before, submitted, member) {
  const { id, role } = member
  const visible = visibleHR(before, member)
  if (!same(visible.people, submitted.people)) {
    if (role === hr) {
      if (!submitted.people) return false
      next.people = submitted.people
    } else if (!same(visible.people?.onboarding, submitted.people?.onboarding)) {
      if (!before.people || !submitted.people || !validPlans(submitted.people, before.members))
        return false
      const onboarding = applyPlans(
        before.people,
        visible.people?.onboarding,
        submitted.people.onboarding,
        id,
      )
      if (!onboarding) return false
      next.people = { ...before.people, onboarding }
      if (!same(visibleHR(next, member).people, submitted.people)) return false
    } else {
      const old = before.people ?? { staff: [], jobs: [], candidates: [], contracts: [], leave: [] }
      const addition = submitted.people?.leave[0]
      if (
        !addition ||
        addition.employee !== id ||
        addition.status !== 'Requested' ||
        addition.reviewer ||
        addition.note ||
        old.leave.some(
          (l) =>
            l.id === addition.id ||
            (l.employee === id &&
              l.status !== 'Declined' &&
              addition.from <= l.to &&
              addition.to >= l.from),
        )
      )
        return false
      next.people = { ...old, leave: [addition, ...old.leave] }
    }
  }
  return applyPayroll(next, before, submitted, member, visible)
}
export function applyPayroll(next, before, submitted, member, visible = visibleHR(before, member)) {
  const { id, role } = member
  const executive = role === 'Executive Director'
  if (!same(visible.payroll, submitted.payroll)) {
    if (!submitted.payroll || (!executive && ![finance, hr].includes(role))) return false
    const existing = before.payroll?.vouchers ?? []
    const input = submitted.payroll.vouchers
    const merged = new Map(existing.map((v) => [v.id, v]))
    for (const v of input) {
      const old = merged.get(v.id)
      if (same(v, old)) continue
      if (role === hr || (executive && ['Draft', 'Submitted'].includes(v.status))) {
        if (
          (old && !['Draft', 'Returned'].includes(old.status)) ||
          !['Draft', 'Submitted'].includes(v.status) ||
          v.createdBy !== id ||
          v.approvedBy ||
          v.reference ||
          v.paidOn ||
          !before.people?.contracts.some((c) => same(c, v.contract))
        )
          return false
      } else {
        if (
          !old ||
          !same(snapshot(v), snapshot(old)) ||
          v.createdBy === id ||
          v.employee === id ||
          v.approvedBy !== id
        )
          return false
        if (old.status === 'Submitted' && ['Approved', 'Returned'].includes(v.status)) {
          if (v.paidOn || v.reference) return false
        } else if (old.status !== 'Approved' || v.status !== 'Paid') return false
      }
      if (
        v.trail.length !== (old?.trail.length ?? 0) + 1 ||
        !same(v.trail.slice(0, -1), old?.trail ?? []) ||
        v.trail.at(-1).by !== id ||
        v.trail.at(-1).status !== v.status
      )
        return false
      merged.set(v.id, v)
    }
    if ((role === hr || executive) && existing.some((v) => !input.some((w) => w.id === v.id)))
      return false
    next.payroll = { vouchers: role === hr || executive ? input : [...merged.values()] }
  }
  // The caller also compares the projected result to the submitted state.
  return validHR(next)
}
