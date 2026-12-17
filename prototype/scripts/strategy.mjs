// One shared calculation for the planning desk and the reduction sent to Strategy.
export const areas = ['People', 'Process', 'Purpose', 'Profit']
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
      'Profit',
      'Sustain investment in support',
      'Revenue',
      'm6',
      'Contribution margin on work delivered',
      '%',
      18,
      26,
      29,
      32,
      'Review direct cost and maintenance time by offer.',
    ],
  ]
  const goals = examples.map(
    ([area, title, unit, owner, measure, symbol, baseline, a, b, c, task], i) => ({
      id: 'goal-' + i,
      planId: plans[0].id,
      audience: [
        'Staff and volunteers',
        'Service users',
        'Learners and families',
        'Owners and delivery partners',
      ][i],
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
    [3, [21, 24, 27]],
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
  return { plans, goals, updates, positions: [], checks: [] }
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
const visiblePlan = (s, member) =>
  s && !strategy(member) && !['Sales Officer', 'Revenue Officer'].includes(member.role)
    ? { ...s, checks: [], positions: [] }
    : s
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
      const additions = changed.updates.slice(original.updates.length)
      if (
        !additions.length ||
        additions.some((u) => u.by !== id || original.goals.find((g) => g.id === u.goalId)?.owner !== id)
      )
        return false
      next.strategy = { ...original, updates: original.updates.concat(additions) }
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
