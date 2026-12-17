import { firstPlan } from './strategy.mjs'
export const desks = [
  [
    'Executive',
    'CEO',
    'Executive Director',
    'Executive decision',
    'Approve priorities, review exceptions and resolve competing resource requests.',
  ],
  [
    'Strategy',
    'Chief Strategy Officer',
    'Strategy Officer',
    'Strategic initiative',
    'Set annual targets and test differentiation across the service portfolio.',
  ],
  [
    'People',
    'CPO',
    'People Officer',
    'Staffing request',
    'Review capacity, staff development and recruitment needs.',
  ],
  [
    'Finance',
    'CFO',
    'Finance Officer',
    'Expenditure request',
    'Track spend, voucher decisions and receipts.',
  ],
  [
    'Revenue',
    'CRO',
    'Revenue Officer',
    'Pricing review',
    'Protect contribution and renewals across offers.',
  ],
  [
    'Sales',
    'CSO',
    'Sales Officer',
    'Opportunity review',
    'Qualify demand and confirm handover to delivery.',
  ],
  [
    'Technology',
    'CTO',
    'Technology Officer',
    'Change request',
    'Document impact, testing and rollback before a release.',
  ],
  [
    'Operations',
    'COO',
    'Operations Officer',
    'Process improvement',
    'Track handoffs, capacity and service quality.',
  ],
  [
    'Communications',
    'CCO',
    'Communications Officer',
    'Publication sign-off',
    'Review messages, evidence and accessibility before distribution.',
  ],
  [
    'Marketing',
    'CMO',
    'Marketing Officer',
    'Campaign brief',
    'Connect campaigns to audiences and measurable enquiries.',
  ],
]
export const unitName = (role) => desks.find((row) => row[2] === role)?.[0] ?? 'Operations'
export const statuses = [
  'Planned',
  'In progress',
  'For review',
  'Changes needed',
  'Approved',
  'Complete',
]
export function validUnits(s) {
  if (!s.unitWork) return s.unitWork === undefined
  return (
    Array.isArray(s.unitWork) &&
    s.unitWork.every(
      (r) =>
        r &&
        [
          'id',
          'unit',
          'goal',
          'owner',
          'title',
          'due',
          'evidence',
          'note',
          'status',
          'kind',
          'metric',
          'reviewer',
          'reviewNote',
          'year',
          'project',
        ].every((k) => typeof r[k] === 'string' && r[k].length <= 2500) &&
        r.id &&
        r.title.trim() &&
        desks.some((d) => d[0] === r.unit) &&
        statuses.includes(r.status) &&
        [r.target, r.actual, r.budget].every((n) => Number.isFinite(n) && n >= 0) &&
        Array.isArray(r.trail) &&
        r.trail.every(
          (t) =>
            t &&
            typeof t.by === 'string' &&
            typeof t.at === 'string' &&
            typeof t.status === 'string' &&
            typeof t.note === 'string',
        ),
    ) &&
    new Set(s.unitWork.map((r) => r.id)).size === s.unitWork.length
  )
}
export const officer = (role) => desks.some((d) => d[2] === role)
export const mayEdit = (m, r) =>
  m.role === 'Executive Director' || r.owner === m.id || (officer(m.role) && unitName(m.role) === r.unit)
export const mayReview = (m, r) =>
  officer(m.role) && r.owner !== m.id && (m.role === 'Executive Director' || r.reviewer === m.id)
export function unitView(s, m) {
  return s.unitWork
    ? {
        unitWork: s.unitWork.filter(
          (r) => mayEdit(m, r) || mayReview(m, r) || m.role === 'Strategy Officer',
        ),
      }
    : {}
}
export function unitWrite(before, s, m, next) {
  if (!s.unitWork) return !before.unitWork
  const old = new Map((before.unitWork ?? []).map((r) => [r.id, r]))
  const rows = new Map(s.unitWork.map((r) => [r.id, r]))
  for (const r of unitView(before, m).unitWork ?? []) if (!rows.has(r.id)) return false
  for (const r of s.unitWork) {
    const prev = old.get(r.id)
    if (JSON.stringify(r) === JSON.stringify(prev)) continue
    if (!prev) {
      if (
        !officer(m.role) ||
        (m.role !== 'Executive Director' && r.unit !== unitName(m.role)) ||
        r.status !== 'Planned'
      )
        return false
    } else {
      if (prev.status === 'Complete' || prev.unit !== r.unit) return false
      if (prev.status === 'For review') {
        if (
          !mayReview(m, prev) ||
          !['Approved', 'Changes needed'].includes(r.status) ||
          !r.reviewNote.trim()
        )
          return false
        for (const key of Object.keys(prev))
          if (!['status', 'trail', 'reviewNote'].includes(key) && prev[key] !== r[key]) return false
      } else if (
        !mayEdit(m, prev) ||
        (prev.status === 'Approved'
          ? r.status !== 'Complete'
          : !['Planned', 'In progress', 'For review'].includes(r.status))
      )
        return false
    }
    if (prev?.status === 'Approved' || r.status === 'For review') {
      if (!prev || !r.evidence.trim()) return false
      for (const key of Object.keys(prev))
        if (!['status', 'trail'].includes(key) && prev[key] !== r[key]) return false
    }
    if (
      !s.members.some((x) => x.id === r.owner) ||
      !r.note.trim() ||
      !r.metric.trim() ||
      r.due.slice(0, 4) !== r.year ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.due)
    )
      return false
    if (
      !(s.strategy ?? firstPlan()).goals.some(
        (g) => g.id === r.goal && g.annual.some((a) => String(a.year) === r.year),
      )
    )
      return false
    const last = r.trail[0]
    if (
      !last ||
      last.by !== m.id ||
      last.status !== r.status ||
      JSON.stringify(r.trail.slice(1)) !== JSON.stringify(prev?.trail ?? []) ||
      r.owner === r.reviewer ||
      !s.members.some((x) => x.id === r.reviewer && officer(x.role))
    )
      return false
  }
  next.unitWork = [...s.unitWork, ...(before.unitWork ?? []).filter((r) => !rows.has(r.id))]
  return true
}
