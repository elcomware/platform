// One shared calculation for the planning desk and the reduction sent to Strategy.
export const areas = ['People', 'Process', 'Purpose']
export const choices = ['Differentiation', 'Cost leadership', 'Focused differentiation', 'Cost focus']
export const methods = ['Latest', 'Average', 'Total']
export const reviewSteps = ['Self', 'Peer', 'Manager', 'Moderation', 'Released', 'Acknowledged']
const roles = ['Self', 'Peer', 'Manager']
export function firstPlan() {
  const start = 2026
  const plans = [
    {
      id: 'studio-plan',
      name: 'Better work for institutions',
      start,
      end: start + 2,
      approach: choices[0],
      intent:
        'Win on quality. Adapt each tool to its users and check that staff can maintain it after handover.',
    },
  ]
  const examples = [
    [
      'People',
      'Enable staff to work independently',
      'People',
      'm8',
      'Colleagues completing a supervised handover',
      '%',
      70,
      85,
      92,
      98,
      'Pair new colleagues with a project lead.',
    ],
    [
      'Process',
      'Remove manual handoffs',
      'Technology',
      'm2',
      'Days between a request and first working version',
      'days',
      22,
      16,
      12,
      9,
      'Review the queue and remove one avoidable wait.',
    ],
    [
      'Purpose',
      'Make services accessible',
      'Operations',
      'm5',
      'Teams adopting an agreed accessibility change',
      'teams',
      0,
      8,
      16,
      24,
      'Visit classrooms and reception desks after installation.',
    ],
    [
      'Purpose',
      'Meet commitments to shareholders',
      'Revenue',
      'm6',
      'Agreed distributions made on time',
      '%',
      70,
      90,
      95,
      100,
      'Review distribution schedules and explain any shortfall to shareholders.',
    ],
  ]
  const goals = examples.map(
    ([area, title, unit, owner, measure, symbol, baseline, a, b, c, task], i) => ({
      id: 'goal-' + i,
      planId: plans[0].id,
      audience: ['Staff and volunteers', 'Service users', 'Learners and families', 'Shareholders'][i],
      area,
      title,
      unit,
      owner,
      measure,
      symbol,
      baseline,
      lower: i === 1,
      method: methods[i === 2 ? 2 : i === 1 ? 1 : 0],
      annual: [a, b, c].map((target, n) => ({ year: start + n, target, task })),
    }),
  )
  const updates = []
  for (const [i, values] of [
    [0, [72, 77, 81]],
    [1, [21, 18, 15]],
    [2, [1, 3, 3]],
    [3, [74, 85, 90]],
  ]) {
    values.forEach((value, n) =>
      updates.push({
        id: 'actual-' + i + '-' + n,
        goalId: goals[i].id,
        date: '2026-0' + (3 + n * 3) + '-28',
        value,
        by: goals[i].owner,
        note: 'Illustrative quarterly return',
      }),
    )
  }
  return { plans, goals, updates, positions: [], checks: [], stakeholders: sampleRegister() }
}
// Keep planned outcomes separate from accounting records. A stakeholder can
// reuse an objective's actuals, or report an independent measure against it.
function sampleRegister() {
  const template = [
    [
      'Customers',
      'Teams can use the new tools independently',
      2,
      'Accessibility changes adopted',
      '',
      '',
      0,
      [],
    ],
    [
      'Employees',
      'Staff can run the service without outside help',
      0,
      'Successful handovers',
      '',
      '',
      0,
      [],
    ],
    [
      'Leadership',
      'Faster turnaround for client requests',
      1,
      'Time to first working version',
      '',
      '',
      0,
      [],
    ],
    [
      'Shareholders',
      'Receive the distribution agreed at the annual meeting',
      3,
      'Dividend per share',
      'FCFA',
      'Latest',
      600,
      [420, 530, 580],
    ],
    [
      'Public authorities',
      'Receive complete filings on time',
      1,
      'On-time filings',
      '%',
      'Average',
      100,
      [90, 100, 100],
    ],
    [
      'Inspection bodies',
      'Close every corrective action',
      2,
      'Unresolved findings',
      'findings',
      'Latest',
      0,
      [4, 2, 0],
    ],
    [
      'Environment',
      'Keep replaced equipment in use',
      2,
      'Equipment reused or refurbished',
      '%',
      'Latest',
      80,
      [61, 74, 85],
    ],
  ]
  const groups = [],
    stakes = [],
    readings = []
  template.forEach(([name, title, goal, measure, symbol, method, target, values], i) => {
    const id = 'interest-' + i,
      groupId = 'group-' + i
    groups.push({ id: groupId, planId: 'studio-plan', name })
    stakes.push({
      id,
      groupId,
      title,
      goalId: 'goal-' + goal,
      source: method ? 'Direct' : 'Objective',
      measure,
      symbol,
      method: method || 'Latest',
      lower: i === 5,
      targets: [2026, 2027, 2028].map((year) => ({ year, value: target })),
    })
    values.forEach((value, n) =>
      readings.push({
        id: 'reading-' + i + '-' + n,
        stakeId: id,
        by: 'm10',
        date: '2026-0' + (3 + n * 3) + '-28',
        value,
        note: 'Illustrative quarterly record · ' + measure,
      }),
    )
  })
  return { groups, stakes, readings }
}
export function upgradeStrategy(state) {
  const s = state.strategy
  if (!s) return
  for (const goal of s.goals) if (goal.area === 'Profit') goal.area = 'Purpose'
  if (!s.stakeholders) {
    const starter = firstPlan()
    const demo = starter.goals.every((g) =>
      s.goals.some(
        (prev) =>
          prev.id === g.id &&
          prev.planId === g.planId &&
          (prev.title === g.title ||
            (prev.id === 'goal-3' && prev.title === 'Sustain investment in support')) &&
          prev.annual.length === 3 &&
          prev.annual[0].year === 2026,
      ),
    )
    s.stakeholders = demo ? starter.stakeholders : { groups: [], stakes: [], readings: [] }
  }
}
export function stakeResult(s, stake, year) {
  const objective = s.goals.find((g) => g.id === stake.goalId)
  const linked = stake.source === 'Objective'
  const metric = linked ? objective : stake
  const target = linked
    ? objective.annual.find((a) => a.year === year)?.target
    : stake.targets.find((a) => a.year === year)?.value
  const records = (linked ? s.updates : s.stakeholders.readings)
    .filter(
      (r) =>
        (linked ? r.goalId === objective.id : r.stakeId === stake.id) && +r.date.slice(0, 4) === year,
    )
    .sort((a, b) => a.date.localeCompare(b.date))
  const total = records.reduce((a, b) => a + b.value, 0)
  const actual = !records.length
    ? null
    : metric.method === 'Total'
      ? total
      : metric.method === 'Average'
        ? total / records.length
        : records.at(-1).value
  // Positive always means the commitment was surpassed, including lower-is-better indicators.
  const gap =
    actual === null || target === undefined
      ? null
      : Math.round((metric.lower ? target - actual : actual - target) * 1e8) / 1e8
  return {
    goal: objective,
    records,
    measure: metric.measure,
    method: metric.method,
    symbol: metric.symbol,
    lower: metric.lower,
    target,
    actual,
    gap,
    status: gap === null ? 'Unreported' : gap >= 0 ? 'Met' : 'Shortfall',
  }
}
function visibleRegister(s, member) {
  const { groups, stakes, readings } = s.stakeholders
  const assigned = stakes.filter((x) => s.goals.some((g) => g.id === x.goalId && g.owner === member.id))
  const audiences = new Set(assigned.map((x) => x.groupId)),
    ids = new Set(assigned.map((x) => x.id))
  return {
    groups: groups.filter((g) => audiences.has(g.id)),
    stakes: assigned,
    readings: readings.filter((r) => ids.has(r.stakeId)),
  }
}
export const initialPlan = (member) => visiblePlan(firstPlan(), member)
function validRegister(s) {
  const book = s.stakeholders
  if (book === undefined) return true
  if (!book) return false
  const groups = new Map(),
    stakes = new Map()
  return (
    rows(book.groups, (g) => {
      const plan = s.plans.find((p) => p.id === g.planId)
      if (!plan || !texts(g, 'name') || !g.name.trim()) return false
      groups.set(g.id, plan)
      return true
    }) &&
    rows(book.stakes, (x) => {
      const plan = groups.get(x.groupId)
      if (
        !plan ||
        !texts(x, 'title measure symbol') ||
        !x.title.trim() ||
        !['Objective', 'Direct'].includes(x.source) ||
        !s.goals.some((g) => g.id === x.goalId && g.planId === plan.id) ||
        (x.source === 'Direct' && (!x.measure.trim() || !x.symbol.trim())) ||
        !methods.includes(x.method) ||
        typeof x.lower !== 'boolean' ||
        !Array.isArray(x.targets) ||
        x.targets.length !== plan.end - plan.start + 1 ||
        !x.targets.every((t, i) => t && t.year === plan.start + i && num(t.value))
      )
        return false
      stakes.set(x.id, x)
      return true
    }) &&
    rows(book.readings, (r) => {
      const stake = stakes.get(r.stakeId)
      return (
        stake?.source === 'Direct' &&
        texts(r, 'note by') &&
        r.note.trim() &&
        r.by &&
        num(r.value) &&
        date(r.date) &&
        stake.targets.some((t) => t.year === +r.date.slice(0, 4))
      )
    })
  )
}

export function portfolio(state) {
  const offers = state.entries.filter((e) => e.kind === 'offer' && e.published)
  const lines = []
  for (const q of state.quotes) {
    if (q.status === 'Draft') continue
    const lead = state.leads.find((l) => l.id === q.leadId)
    for (const item of q.items) {
      const match = lead?.requestedOffers?.find((o) => o.label === item.label)
      const offer =
        offers.find((e) => e.id === match?.id) ||
        offers.find((e) => [e.published.en.title, e.published.fr.title].includes(item.label))
      lines.push({
        year: +q.created.slice(0, 4),
        offer: offer?.id || '',
        service: offer?.published.service || lead?.service || 'unsure',
        value: item.price * item.qty,
        quantity: item.qty,
        status: q.status,
      })
    }
  }
  return { lines }
}
const hr = (m) => m.role === 'People Officer' || m.role === 'Executive Director'
const strategy = (m) => m.role === 'Strategy Officer' || m.role === 'Executive Director'
export function assignedStep(item, id) {
  return item.employee === id ? 'Self' : item.peer === id ? 'Peer' : item.manager === id ? 'Manager' : ''
}
function limitedReview(item, id) {
  const part = assignedStep(item, id)
  const final = ['Released', 'Acknowledged'].includes(item.phase)
  const supervisor = part === 'Manager'
  const includeResults = supervisor || (final && part === 'Self')
  return {
    ...item,
    ratings: item.ratings.filter((r) => includeResults || r.id === part),
    evidence: item.evidence.filter((e) => part !== 'Peer' || e.shared || e.by === id),
    decisions: includeResults && final ? [item.decisions.at(-1)].filter(Boolean) : [],
    acknowledged: part === 'Peer' ? '' : item.acknowledged,
  }
}
function visiblePlan(s, member) {
  if (!s || strategy(member)) return s
  const view = { ...s }
  if (!['Sales Officer', 'Revenue Officer'].includes(member.role)) {
    view.checks = []
    view.positions = []
  }
  if (s.stakeholders) view.stakeholders = visibleRegister(s, member)
  return view
}
export function strategyView(state, member) {
  const out = {}
  if (state.strategy) out.strategy = visiblePlan(state.strategy, member)
  if (member.role === 'Strategy Officer') out.strategyMetrics = portfolio(state)
  if (state.reviews)
    out.reviews = hr(member)
      ? state.reviews
      : {
          cycles: state.reviews.cycles
            .filter((r) => assignedStep(r, member.id))
            .map((r) => limitedReview(r, member.id)),
        }
  return out
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function strategyWrite(before, submitted, member, next) {
  const { id } = member
  if (!same(visiblePlan(before.strategy, member), submitted.strategy)) {
    const original = before.strategy || firstPlan()
    const changed = submitted.strategy
    if (!changed) return false
    if (!strategy(member)) {
      const visible = visiblePlan(original, member)
      const additions = changed.updates.slice(original.updates.length)
      const readings = (changed.stakeholders?.readings ?? []).slice(
        visible.stakeholders?.readings.length ?? 0,
      )
      if (
        !(additions.length || readings.length) ||
        additions.some(
          (u) => u.by !== id || original.goals.find((g) => g.id === u.goalId)?.owner !== id,
        ) ||
        readings.some(
          (r) =>
            r.by !== id ||
            !visible.stakeholders?.stakes.some((x) => x.id === r.stakeId && x.source === 'Direct'),
        )
      )
        return false
      const result = { ...original, updates: original.updates.concat(additions) }
      if (readings.length)
        result.stakeholders = {
          ...original.stakeholders,
          readings: original.stakeholders.readings.concat(readings),
        }
      if (!same(visiblePlan(result, member), changed)) return false
      next.strategy = result
    } else next.strategy = changed
  }
  if (hr(member)) {
    if (submitted.reviews) next.reviews = submitted.reviews
    return true
  }
  if (!before.reviews) return !submitted.reviews
  if (!submitted.reviews) return false
  const cycles = []
  for (const r of before.reviews.cycles) {
    const role = assignedStep(r, id)
    if (!role) {
      cycles.push(r)
      continue
    }
    const projection = limitedReview(r, id)
    const sent = submitted.reviews.cycles.find((c) => c.id === r.id)
    if (!sent) return false
    if (same(sent, projection)) {
      cycles.push(r)
      continue
    }
    const copy = structuredClone(r)
    if (
      r.phase === 'Released' &&
      role === 'Self' &&
      sent.phase === 'Acknowledged' &&
      sent.acknowledged
    ) {
      copy.phase = 'Acknowledged'
      copy.acknowledged = sent.acknowledged
    } else {
      if (!roles.includes(r.phase)) return false
      const extra = sent.evidence.slice(projection.evidence.length)
      if (extra.some((e) => e.by !== id || (role === 'Peer' && !e.shared))) return false
      copy.evidence.push(...extra)
      if (sent.phase !== r.phase) {
        const score = sent.ratings.find((s) => s.id === role)
        if (
          role !== r.phase ||
          !score ||
          !copy.evidence.length ||
          score.by !== id ||
          sent.phase !== reviewSteps[reviewSteps.indexOf(r.phase) + 1]
        )
          return false
        copy.ratings.push(score)
        copy.phase = sent.phase
      }
    }
    // Comparing the new projection also protects hidden ratings and history.
    if (!same(limitedReview(copy, id), sent)) return false
    cycles.push(copy)
  }
  next.reviews = { cycles }
  return validStrategy(next)
}
const texts = (v, names) =>
  !!v && names.split(' ').every((k) => typeof v[k] === 'string' && v[k].length <= 4000)
const num = (v, max = 1e12, min = 0) => Number.isFinite(v) && v >= min && v <= max
const integer = (v, max, min) => Number.isInteger(v) && num(v, max, min)
const rows = (list, check) =>
  Array.isArray(list) &&
  list.length <= 3000 &&
  list.every((x) => texts(x, 'id') && x.id && check(x)) &&
  new Set(list.map((x) => x.id)).size === list.length
const date = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  !Number.isNaN(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d

function validPlan(s) {
  return (
    rows(
      s.plans,
      (p) =>
        texts(p, 'name intent') &&
        integer(p.start, 2199, 1900) &&
        integer(p.end, p.start + 9, p.start) &&
        choices.includes(p.approach),
    ) &&
    s.plans.length > 0 &&
    rows(s.goals, (g) => {
      const p = s.plans.find((x) => x.id === g.planId)
      return (
        !!p &&
        texts(g, 'title unit owner measure symbol') &&
        (g.audience === undefined || texts(g, 'audience')) &&
        methods.includes(g.method) &&
        areas.includes(g.area) &&
        num(g.baseline) &&
        typeof g.lower === 'boolean' &&
        Array.isArray(g.annual) &&
        g.annual.length === p.end - p.start + 1 &&
        g.annual.every(
          (a, i) =>
            texts(a, 'task') &&
            a.year === p.start + i &&
            num(a.target) &&
            (g.lower ? a.target < g.baseline : a.target > g.baseline),
        )
      )
    }) &&
    rows(
      s.updates,
      (u) =>
        texts(u, 'note by') &&
        date(u.date) &&
        num(u.value) &&
        s.goals.find((g) => g.id === u.goalId)?.annual.some((a) => a.year === +u.date.slice(0, 4)),
    ) &&
    validRegister(s) &&
    rows(
      s.positions,
      (p) =>
        texts(p, 'planId offer reason') &&
        choices.includes(p.approach) &&
        s.plans.some((o) => o.id === p.planId),
    ) &&
    rows(
      s.checks,
      (x) =>
        texts(x, 'offer by note') &&
        date(x.date) &&
        num(x.cost) &&
        num(x.revenue) &&
        num(x.quality, 100),
    )
  )
}
const stamp = (v) => typeof v === 'string' && Number.isFinite(Date.parse(v))
const safeEvidence = (file) =>
  file === undefined ||
  (file &&
    typeof file.name === 'string' &&
    file.name.length < 310 &&
    /^[^/\\]+\.(pdf|png|jpe?g|txt)$/i.test(file.name) &&
    typeof file.data === 'string' &&
    file.data.length <= 98304 &&
    file.data.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(file.data))
function validCycle(r) {
  return (
    texts(r, 'name employee employeeName manager peer acknowledged') &&
    date(r.deadline) &&
    (!r.acknowledged || stamp(r.acknowledged)) &&
    integer(r.year, 2200, 1900) &&
    new Set([r.employee, r.manager, r.peer]).size === 3 &&
    reviewSteps.includes(r.phase) &&
    Array.isArray(r.labels) &&
    r.labels.length === 5 &&
    r.labels.every((l) => typeof l === 'string' && l.length > 0 && l.length <= 100) &&
    Array.isArray(r.weights) &&
    r.weights.length === 3 &&
    r.weights.every((w) => integer(w, 100, 1)) &&
    r.weights.reduce((a, b) => a + b, 0) === 100 &&
    rows(r.goals, (g) => texts(g, 'goalId title result') && integer(g.weight, 100, 1)) &&
    r.goals.reduce((a, b) => a + b.weight, 0) === 100 &&
    rows(
      r.evidence,
      (e) =>
        texts(e, 'by at note ref') &&
        typeof e.shared === 'boolean' &&
        stamp(e.at) &&
        safeEvidence(e.file) &&
        r.goals.some((g) => g.id === e.objective),
    ) &&
    rows(
      r.ratings,
      (s) =>
        roles.includes(s.id) &&
        texts(s, 'by at') &&
        stamp(s.at) &&
        rows(
          s.answers,
          (a) => texts(a, 'note') && integer(a.score, 5, 1) && r.goals.some((g) => g.id === a.id),
        ) &&
        s.answers.length === r.goals.length,
    ) &&
    rows(
      r.decisions,
      (d) =>
        texts(d, 'by at reason reference next message') &&
        stamp(d.at) &&
        d.reason.trim() &&
        d.reference.trim() &&
        num(d.bonus) &&
        num(d.leave, 366) &&
        integer(d.level, 5, 1),
    )
  )
}
export function validStrategy(state) {
  return (
    (state.strategy === undefined || (!!state.strategy && validPlan(state.strategy))) &&
    (state.reviews === undefined ||
      (!!state.reviews &&
        rows(state.reviews.cycles, validCycle) &&
        new Set(state.reviews.cycles.map((c) => c.employee + '-' + c.year)).size ===
          state.reviews.cycles.length &&
        state.reviews.cycles
          .flatMap((c) => c.evidence)
          .reduce((n, e) => n + (e.file?.data.length ?? 0), 0) <= 450000))
  )
}
