import type { Project, Task, State } from './model'

export type Baseline = {
  start: string
  finish: string
  sponsor: string
  outcome: string
  acceptance: string
  budget: number
  rate: number
  hours: number
  daily: number
  review: number
  quality: number
  approved: string
}
export type Schedule = { id: string; start: string; predecessor: string }
export type Milestone = { id: string; name: string; due: string; owner: string; done: boolean }
export type Risk = {
  id: string
  issue: boolean
  title: string
  impact: number
  chance: number
  owner: string
  due: string
  response: string
  status: 'Open' | 'Mitigated' | 'Closed'
}
export type Change = {
  id: string
  reason: string
  budget: number
  days: number
  created: string
  author: string
  decision: 'Pending' | 'Approved' | 'Declined'
  decided: string
  by: string
}
export type LogEntry = {
  id: string
  day: string
  title: string
  actual: number
  tested: number
  passed: number
  member: string
}
export type Cell = {
  id: string
  owner: string
  evidence: string
  state: 'Planned' | 'In progress' | 'Verified' | 'Not applicable'
  by: string
  at: string
}
export type Review = {
  id: string
  name: string
  goal: string
  at: string
  committed: number
  completed: number
  learn: string
  action: string
}

export type Plan = {
  id: string
  baseline?: Baseline
  schedule: Schedule[]
  milestones: Milestone[]
  risks: Risk[]
  changes: Change[]
  checks: LogEntry[]
  cells: Cell[]
  retrospectives: Review[]
  closure?: { date: string; by: string; handover: string; recipient: string; lessons: string }
}
export type ControlState = { plans: Plan[] }
export function planFor(state: State, id: string): Plan {
  return (
    state.controls?.plans.find((p) => p.id === id) ?? {
      id,
      schedule: [],
      milestones: [],
      risks: [],
      changes: [],
      checks: [],
      cells: [],
      retrospectives: [],
    }
  )
}

export const days = (first: string, last: string) =>
  Math.round((Date.parse(last) - Date.parse(first)) / 86400000)
export const shift = (date: string, days: number) => {
  const stamp = Date.parse(date) + days * 86400000
  return Number.isFinite(stamp)
    ? new Date(Math.min(253402214400000, Math.max(-62135596800000, stamp))).toISOString().slice(0, 10)
    : date
}
const sum = <T>(list: T[], fn: (entry: T) => number) => list.reduce((n, v) => n + fn(v), 0)
export const points = (tasks: Task[]) => sum(tasks, (t) => t.points)
export const costSum = (plan: Plan) => sum(plan.checks, (v) => v.actual)

export function initialBase(project: Project, tasks: Task[], today: string): Baseline {
  const finish = project.due || shift(today, 21)
  const start = finish < today ? shift(finish, -14) : today
  return {
    start,
    finish,
    sponsor: project.client,
    outcome: project.description,
    acceptance: '',
    budget: Math.ceil(points(tasks) * 2 * 6000 * 1.2),
    rate: 6000,
    hours: 2,
    daily: 8,
    review: 20,
    quality: 95,
    approved: '',
  }
}
export function approvedBase(plan: Plan, proposed: Baseline): Baseline {
  const base = plan.baseline ?? proposed
  const accepted = plan.changes.filter((c) => c.decision === 'Approved')
  return {
    ...base,
    budget: base.budget + sum(accepted, (t) => t.budget),
    finish: shift(
      base.finish,
      sum(accepted, (t) => t.days),
    ),
  }
}
export function cyclic(links: Schedule[], id: string, predecessor: string) {
  const seen = new Set([id])
  while (predecessor) {
    if (seen.has(predecessor)) return true
    seen.add(predecessor)
    predecessor = links.find((l) => l.id === predecessor)?.predecessor ?? ''
  }
  return false
}

// A forward pass through each open dependency chain. A late predecessor delays
// its successor without overwriting either promised date on the task board.
function projectedFinishes(tasks: Task[], plan: Plan, base: Baseline, start: string) {
  const links = new Map(plan.schedule.map((link) => [link.id, link]))
  const open = new Map(tasks.filter((t) => t.status !== 'Done').map((t) => [t.id, t]))
  const projected = new Map<string, string>()
  for (const task of open.values()) {
    const chain: Task[] = []
    const visited = new Set<string>()
    let pending: Task | undefined = task
    while (pending && !projected.has(pending.id) && !visited.has(pending.id)) {
      chain.push(pending)
      visited.add(pending.id)
      pending = open.get(links.get(pending.id)?.predecessor || '')
    }
    while (chain.length) {
      const row = chain.pop()!
      const entry = links.get(row.id)
      const prior = projected.get(entry?.predecessor || '')
      const earliest = [start, entry?.start || '', prior ? shift(prior, 1) : ''].sort()[2]
      const span = Math.ceil((row.points * base.hours * (1 + base.review / 100)) / base.daily)
      const finish = shift(earliest, Math.max(0, span - 1))
      projected.set(row.id, row.due > finish ? row.due : finish)
    }
  }
  return projected
}

export function waitsFor(state: State, task: Task) {
  const predecessor = planFor(state, task.projectId).schedule.find(
    (link) => link.id === task.id,
  )?.predecessor
  if (predecessor) return state.tasks.find((t) => t.id === predecessor && t.status !== 'Done')
}

export function scheduling(tasks: Task[], plan: Plan, base: Baseline, today = base.start) {
  const forecast = projectedFinishes(tasks, plan, base, base.start > today ? base.start : today)
  const links = new Map(plan.schedule.map((l) => [l.id, l]))
  const work = tasks
    .map((task) => {
      const link = links.get(task.id)
      const due = task.due || base.finish
      const span = Math.max(
        1,
        Math.ceil((task.points * base.hours * (1 + base.review / 100)) / base.daily),
      )
      const start = link?.start || shift(due, 1 - span)
      return { ...task, start, end: due, predecessor: link?.predecessor || '', span }
    })
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end))
  const index = new Map(work.map((t) => [t.id, t]))
  return work.map((t) => {
    const pred = index.get(t.predecessor)
    const expected = forecast.get(t.id)
    const warnings = [
      expected && t.due && expected > t.due ? 'Projected late' : '',
      !t.due ? 'Finish not set' : '',
      t.start > t.end ? 'Start after finish' : '',
      t.start < base.start ? 'Early start' : '',
      t.end > base.finish ? 'Beyond target' : '',
      days(t.start, t.end) + 1 < t.span ? 'Short allocation' : '',
      pred && pred.end >= t.start ? 'Overlap' : '',
      pred && pred.status !== 'Done' ? 'Predecessor open' : '',
      t.blocked ? 'Blocked' : '',
    ].filter(Boolean)
    return {
      ...t,
      expected: expected || (t.status === 'Done' ? 'Done' : ''),
      warnings,
      previous: pred?.title || '',
    }
  })
}

// Calendar-day capacity is an entered team total. The review allowance is a
// workload assumption, never a prediction of the measured acceptance rate.
export function measures(tasks: Task[], plan: Plan, base: Baseline, today: string) {
  const complete = tasks.filter((t) => t.status === 'Done')
  const active = tasks.filter((t) => t.status !== 'Done')
  const done = points(complete)
  const total = points(tasks)
  const fraction = total ? done / total : tasks.length ? complete.length / tasks.length : 0
  const passed = sum(plan.checks, (c) => c.passed)
  const tested = sum(plan.checks, (c) => c.tested)
  const actual = costSum(plan)
  const throughput = Math.max(1, base.daily)
  const effort = points(active) * base.hours
  const required = effort * (1 + base.review / 100)
  const start = base.start > today ? base.start : today
  const capacity = Math.max(0, days(start, base.finish) + 1) * throughput
  const affordable = Math.max(0, base.budget - actual) / base.rate
  const maxReview = effort
    ? Math.max(0, Math.floor((Math.min(capacity, affordable) / effort - 1) * 100))
    : 0
  const duration = Math.max(0, Math.ceil(required / throughput))
  const date = shift(start, Math.max(0, duration - 1))
  const last = Array.from(projectedFinishes(active, plan, base, start).values())
    .concat(plan.milestones.filter((m) => !m.done).map((m) => m.due))
    .filter(Boolean)
    .sort()
    .at(-1)
  const forecast = plan.closure?.date || (last && last > date ? last : date)
  const estimatedCost = actual + Math.ceil(required * base.rate)
  const earned = Math.round(fraction * base.budget)
  const durationDays = Math.max(1, days(base.start, base.finish) + 1)
  const elapsed = Math.max(0, days(base.start, plan.closure?.date || today) + 1)
  const planned = Math.round(Math.min(1, elapsed / durationDays) * base.budget)
  return {
    tested,
    passed,
    actual,
    estimatedCost,
    capacity,
    affordable,
    maxReview,
    effort,
    required,
    forecast,
    elapsed,
    dayDelta: days(base.finish, forecast),
    quality: tested ? (passed / tested) * 100 : null,
    planned,
    earned,
    durationDays,
    remainingCost: base.budget - estimatedCost,
    delivered: Math.round(100 * fraction),
    cpi: actual ? earned / actual : null,
    spi: planned ? earned / planned : null,
  }
}

export function openItems(project: Project, tasks: Task[], plan: Plan) {
  const open: string[] = []
  if (!plan.baseline) open.push('Record a charter and baseline')
  if (tasks.some((t) => t.status !== 'Done')) open.push('Finish the remaining tasks')
  if (project.versions.some((v) => v.shared && v.status !== 'Approved'))
    open.push('Get approval for shared versions')
  if (plan.milestones.some((m) => !m.done)) open.push('Complete each milestone')
  if (plan.risks.some((r) => r.status === 'Open' && (r.issue || r.chance * r.impact >= 15)))
    open.push('Resolve open issues and high risks')
  if (plan.changes.some((c) => c.decision === 'Pending')) open.push('Decide outstanding changes')
  if (plan.cells.some((c) => c.state === 'In progress' || c.state === 'Planned'))
    open.push('Clear the controls marked planned or in progress')
  const tested = sum(plan.checks, (c) => c.tested)
  if (!tested || (sum(plan.checks, (c) => c.passed) / tested) * 100 < (plan.baseline?.quality ?? 0))
    open.push('Record checks that meet the acceptance target')
  return open
}
