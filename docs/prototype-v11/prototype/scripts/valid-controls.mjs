const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const text = (v, limit = 3000) => typeof v === 'string' && v.trim() !== '' && v.length <= limit
const day = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d
const at = (d) => typeof d === 'string' && Number.isFinite(Date.parse(d))
const number = (n, min = 0, max = 1e12) => Number.isSafeInteger(n) && n >= min && n <= max
const list = (a, valid) =>
  Array.isArray(a) &&
  a.every((t) => obj(t) && text(t.id, 160) && valid(t)) &&
  a.length === new Set(a.map((x) => x.id)).size

function baseline(b) {
  return (
    obj(b) &&
    day(b.start) &&
    day(b.finish) &&
    b.finish >= b.start &&
    b.start >= '1900-01-01' &&
    b.finish <= '2200-12-31' &&
    text(b.sponsor, 150) &&
    text(b.outcome) &&
    text(b.acceptance, 1600) &&
    at(b.approved) &&
    number(b.budget) &&
    number(b.rate, 1, 1e7) &&
    Number.isFinite(b.hours) &&
    b.hours >= 0.25 &&
    b.hours <= 48 &&
    number(b.hours * 4, 1, 192) &&
    number(b.daily, 1, 500) &&
    number(b.review, 0, 100) &&
    number(b.quality, 1, 100)
  )
}

function schedule(links, tasks) {
  if (
    !list(
      links,
      (l) => tasks.has(l.id) && day(l.start) && (l.predecessor === '' || tasks.has(l.predecessor)),
    )
  )
    return false
  const table = new Map(links.map((l) => [l.id, l.predecessor]))
  const checked = new Set()
  for (const first of table.keys()) {
    const trail = new Set()
    let id = first
    while (id && !checked.has(id)) {
      if (trail.has(id)) return false
      trail.add(id)
      id = table.get(id)
    }
    for (const id of trail) checked.add(id)
  }
  return true
}

function changes(plan) {
  const items = plan.changes
  if (
    !list(
      items,
      (c) =>
        text(c.reason, 1200) &&
        number(c.budget, -1e12, 1e12) &&
        number(c.days, -3650, 3650) &&
        text(c.author) &&
        at(c.created) &&
        ['Approved', 'Declined', 'Pending'].includes(c.decision) &&
        (c.decision === 'Pending' ? c.by === '' && c.decided === '' : text(c.by) && at(c.decided)),
    )
  )
    return false
  if (!items.length) return true
  if (!plan.baseline) return false
  const resolved = items.filter((t) => t.decision === 'Approved')
  const end = Date.parse(plan.baseline.finish) + resolved.reduce((n, t) => n + t.days, 0) * 86400000
  const budget = plan.baseline.budget + resolved.reduce((n, t) => n + t.budget, 0)
  return (
    end >= Date.parse(plan.baseline.start) && end <= Date.parse('2300-12-31') && number(budget, 0, 1e14)
  )
}

export function validControls(controls, projects, tasks) {
  if (!obj(controls) || !Array.isArray(projects) || !Array.isArray(tasks)) return false
  const ids = new Map(projects.filter(obj).map((p) => [p.id, p]))
  return list(controls.plans, (p) => {
    if (!ids.has(p.id)) return false
    const work = tasks.filter((t) => t?.projectId === p.id)
    if (p.baseline !== undefined && !baseline(p.baseline)) return false
    if (!schedule(p.schedule, new Set(work.map((t) => t.id))) || !changes(p)) return false
    if (
      !list(
        p.milestones,
        (t) => text(t.name, 150) && text(t.owner) && day(t.due) && typeof t.done === 'boolean',
      )
    )
      return false
    if (
      !list(
        p.risks,
        (r) =>
          typeof r.issue === 'boolean' &&
          text(r.title, 220) &&
          text(r.owner) &&
          day(r.due) &&
          text(r.response, 800) &&
          number(r.chance, r.issue ? 5 : 1, 5) &&
          number(r.impact, 1, 5) &&
          ['Open', 'Mitigated', 'Closed'].includes(r.status),
      )
    )
      return false
    if (
      !list(
        p.checks,
        (c) =>
          day(c.day) &&
          text(c.title, 250) &&
          text(c.member) &&
          number(c.actual) &&
          number(c.tested, 0, 100000) &&
          number(c.passed, 0, c.tested) &&
          (c.tested > 0 || c.actual > 0),
      )
    )
      return false
    if (
      !list(
        p.cells,
        (c) =>
          /^[0-9]-[0-4]$/.test(c.id) &&
          text(c.owner) &&
          text(c.evidence, 1200) &&
          ['Planned', 'In progress', 'Verified', 'Not applicable'].includes(c.state) &&
          text(c.by) &&
          at(c.at),
      )
    )
      return false
    if (
      !list(
        p.retrospectives,
        (r) =>
          text(r.name) &&
          typeof r.goal === 'string' &&
          at(r.at) &&
          number(r.committed) &&
          number(r.completed, 0, r.committed) &&
          text(r.action, 900) &&
          text(r.learn, 900),
      )
    )
      return false
    const close = p.closure
    if (
      close !== undefined &&
      (!obj(close) ||
        !p.baseline ||
        !day(close.date) ||
        !text(close.recipient, 200) ||
        !text(close.by) ||
        !text(close.handover, 1200) ||
        !text(close.lessons, 1200) ||
        ids.get(p.id).stage !== 'Complete')
    )
      return false
    return true
  })
}
