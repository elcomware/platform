import { today, uid, type State, type PanelProps } from './model'
export type Employee = {
  id: string
  name: string
  role: string
  unit: string
  team: string
  branch: string
  location: string
  manager: string
}
export type Job = {
  id: string
  title: string
  description: string
  unit: string
  location: string
  closing: string
  stages: string[]
  criteria: string[]
  status: 'Draft' | 'Published' | 'Closed'
}
export type Assessment = {
  id: string
  stage: string
  reviewer: string
  at: string
  notes: string
  evidence: string
  ratings: { criterion: string; score: number }[]
}
export type Candidate = {
  id: string
  job: string
  name: string
  email: string
  source: string
  applied: string
  portfolio: string
  note?: string
  stage: number
  assessments: Assessment[]
  status: 'In review' | 'Offer' | 'Declined' | 'Hired' | 'Withdrawn'
  decision: string
  message: string
  terms: string
  salary: number
  start: string
  employee: string
  sent: string
}
export type Contract = {
  id: string
  employee: string
  email: string
  category: string
  starts: string
  expires: string
  base: number
  allowance: number
  benefit: number
  insurance: number
  companyInsurance: number
  tax: number
  deduction: number
  leave: number
  terms: string
  status: 'Draft' | 'Signed' | 'Ended'
}
export type Absence = {
  id: string
  employee: string
  from: string
  to: string
  days: number
  reason: string
  status: 'Requested' | 'Approved' | 'Declined'
  note: string
  reviewer: string
}
export type Voucher = {
  id: string
  period: string
  employee: string
  name: string
  role: string
  contract: Contract
  bonus: number
  review: string
  notes: string
  net: number
  cost: number
  status: 'Draft' | 'Submitted' | 'Approved' | 'Returned' | 'Paid'
  createdBy: string
  approvedBy: string
  paidOn: string
  reference: string
  comment: string
  trail: { at: string; by: string; status: string; note: string }[]
}
export type OnboardingTask = {
  id: string
  title: string
  assignee: string
  due: string
  status: 'To do' | 'In progress' | 'Blocked' | 'Done'
  note: string
  completedBy: string
  completedOn: string
}
export type OnboardingPlan = {
  id: string
  employee: string
  owner: string
  starts: string
  tasks: OnboardingTask[]
}
export type PeopleState = {
  onboarding?: OnboardingPlan[]
  staff: Employee[]
  jobs: Job[]
  candidates: Candidate[]
  contracts: Contract[]
  leave: Absence[]
}
export type PayrollState = { vouchers: Voucher[] }
export const emptyPeople = (): PeopleState => ({
  staff: [],
  jobs: [],
  candidates: [],
  contracts: [],
  leave: [],
})
export const editPeople = (s: State) => (s.people ??= emptyPeople())
export function staffDirectory(state: State): Employee[] {
  const overrides = state.people?.staff ?? []
  const director = state.members.find((m) => m.role === 'Executive Director')?.id ?? ''
  const staff = state.members.map((m) => {
    const unit = m.role.replace(/ (?:Officer|Director)$/, '')
    return (
      overrides.find((x) => x.id === m.id) ?? {
        id: m.id,
        name: m.name,
        role: m.role,
        team: unit,
        unit,
        manager: m.id === director ? '' : director,
        branch: 'Elcomware',
        location: 'Lomé',
      }
    )
  })
  return [...staff, ...overrides.filter((x) => !staff.some((m) => m.id === x.id))]
}
export function ancestry(staff: Employee[], person: string) {
  const seen = new Set<string>()
  let parent = person
  while (parent && !seen.has(parent)) {
    seen.add(parent)
    parent = staff.find((x) => x.id === parent)?.manager ?? ''
  }
  return seen
}
export function context(p: PanelProps) {
  const current = p.state.members.find((m) => m.id === p.member)!
  const executive = current.role === 'Executive Director'
  const hr = executive || current.role === 'People Officer'
  const finance = executive || current.role === 'Finance Officer'
  const staff = staffDirectory(p.state)
  return {
    current,
    executive,
    hr,
    finance,
    staff,
    person: (id: string) => staff.find((o) => o.id === id)?.name || 'Unassigned',
    people: p.state.people ?? emptyPeople(),
    payroll: p.state.payroll ?? { vouchers: [] },
  }
}
export function contractFor(s: State, id: string) {
  return s.people?.contracts.find((c) => c.employee === id)
}
export function newContract(employee: string): Contract {
  return {
    id: uid(),
    employee,
    email: '',
    starts: today(),
    expires: '',
    category: '',
    base: 0,
    allowance: 0,
    benefit: 0,
    insurance: 0,
    companyInsurance: 0,
    tax: 0,
    deduction: 0,
    leave: 0,
    terms: '',
    status: 'Draft',
  }
}
export const letters = (s: string) => [
  ...new Set(
    s
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean),
  ),
]
export function stageName(c: Candidate, j: Job) {
  return c.status !== 'In review' ? c.status : (j.stages[c.stage] ?? 'Final review')
}
export function score(c: Candidate) {
  const scores = c.assessments.flatMap((a) => a.ratings.map((r) => r.score))
  return scores.length ? Math.round((scores.reduce((s, n) => s + n, 0) * 100) / scores.length) / 100 : 0
}
export const replaceRow = <T extends { id: string }>(arr: T[], row: T) => {
  const index = arr.findIndex((item) => item.id === row.id)
  if (index < 0) arr.unshift(row)
  else arr[index] = row
}
