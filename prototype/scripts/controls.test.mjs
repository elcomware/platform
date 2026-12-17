import test from 'node:test'
import assert from 'node:assert/strict'
import { validControls } from './valid-controls.mjs'
import {
  initialBase,
  approvedBase,
  planFor,
  measures,
  openItems,
  scheduling,
  cyclic,
} from '../src/office/projectMeasures.ts'
const start = '2026-05-01'
const project = {
  id: 'Alpha',
  due: '2026-05-10',
  description: 'Art catalogue',
  client: 'College',
  versions: [],
  stage: 'Develop',
}
const work = [
  { id: 'a', projectId: 'Alpha', title: 'Layout', points: 4, status: 'Done', due: '2026-05-02' },
  { id: 'b', projectId: 'Alpha', title: 'Proof', points: 6, status: 'To do', due: '2026-05-05' },
]
function plan() {
  return {
    ...planFor({}, 'Alpha'),
    baseline: { ...initialBase(project, work, start), acceptance: 'Proof reviewed', approved: start },
  }
}
const valid = (p) => validControls({ plans: [p] }, [project], work)
test('the estimate varies with review effort, budget and capacity independently of recorded quality', () => {
  const p = plan()
  p.checks.push({
    id: '1',
    title: 'Paper proof',
    member: 'm1',
    day: start,
    actual: 40000,
    tested: 5,
    passed: 4,
  })
  const base = approvedBase(p, p.baseline)
  const run = (changes) => measures(work, p, { ...base, ...changes }, start)
  const normal = run({})
  assert.equal(normal.delivered, 40)
  assert.equal(normal.estimatedCost, 126400)
  assert.equal(normal.earned, 57600)
  assert.equal(normal.quality, 80)
  assert.equal(run({ review: 50 }).estimatedCost, 148000)
  assert.equal(run({ daily: 2 }).forecast, '2026-05-08')
  assert.equal(run({ daily: 2 }).quality, 80)
  assert.equal(run({ budget: 70000 }).maxReview, 0)
  assert.equal(run({ budget: 70000 }).remainingCost, -56400)
  assert.ok(valid(p))
  p.checks[0].passed = 6
  assert.equal(valid(p), false)
})
test('project schedules reject cyclic and cross-project references, and flag impossible overlaps', () => {
  const p = plan()
  p.schedule = [{ id: 'b', predecessor: 'a', start: '2026-05-02' }]
  assert.ok(valid(p))
  assert.ok(
    scheduling(work, p, p.baseline)
      .find((t) => t.id === 'b')
      .warnings.includes('Overlap'),
  )
  assert.ok(cyclic(p.schedule, 'a', 'b'))
  p.schedule.push({ id: 'a', predecessor: 'b', start })
  assert.equal(valid(p), false)
  p.schedule[0].predecessor = 'other'
  assert.equal(valid(p), false)
  assert.equal(valid({ ...p, id: 'unknown', schedule: [] }), false)
})
test('only approved changes modify the baseline and formal handover requires completed work and acceptance', () => {
  const p = plan()
  p.changes = [
    {
      id: '1',
      budget: -10000,
      days: 2,
      reason: 'Reduce paper',
      decision: 'Pending',
      author: 'm1',
      by: '',
      created: start,
      decided: '',
    },
  ]
  assert.equal(approvedBase(p, p.baseline).finish, project.due)
  assert.ok(valid(p))
  assert.equal(openItems(project, work, p).length, 3)
  Object.assign(p.changes[0], { decision: 'Approved', by: 'm5', decided: start })
  p.checks.push({
    id: '1',
    title: 'Final proof',
    member: 'm1',
    day: start,
    actual: 10000,
    tested: 1,
    passed: 1,
  })
  assert.ok(valid(p))
  const current = approvedBase(p, p.baseline)
  assert.equal(current.finish, '2026-05-12')
  assert.equal(current.budget, 134000)
  assert.deepEqual(
    openItems(
      project,
      work.map((t) => ({ ...t, status: 'Done' })),
      p,
    ),
    [],
  )
  p.changes[0].days = -25
  assert.equal(valid(p), false)
})

test('a delayed predecessor moves the forecast and leaves baseline due dates intact', () => {
  const p = plan()
  p.schedule.push({ id: 'b', predecessor: 'a', start: '2026-05-03' })
  const linked = [{ ...work[0], status: 'In progress', due: '2026-05-11' }, work[1]]
  const metrics = measures(linked, p, p.baseline, start)
  assert.equal(metrics.forecast, '2026-05-13')
  assert.equal(metrics.dayDelta, 3)
  const next = scheduling(linked, p, p.baseline, start).find((t) => t.id === 'b')
  assert.equal(next.expected, '2026-05-13')
  assert.equal(next.end, '2026-05-05')
  assert.ok(next.warnings.includes('Projected late'))
})
