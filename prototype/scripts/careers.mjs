// Candidate endpoints expose public postings only. Never return private applications,
// staff details or internal scores, including when a submission is declined.
export function seedPeople(state) {
  if (state.people === undefined) {
    state.people = {
      staff: [],
      contracts: [],
      leave: [],
      candidates: [],
      jobs: [
        {
          id: 'sample-service-designer',
          title: 'Service designer',
          unit: 'Design and technology',
          location: 'Lomé · Hybrid',
          closing: '',
          description:
            'Work with reception staff, families and software engineers to improve the way a school handles applications. Observe a handover, map the steps and test a clearer process with the people who use it.\n\nBring a work sample showing how feedback changed a design. Experience facilitating a small group and communicating decisions clearly will help you in this role.',
          stages: ['Role fit', 'Practical exercise', 'Team interview'],
          criteria: ['Listening and facilitation', 'Clarity of design decisions', 'Practical testing'],
          status: 'Published',
        },
      ],
    }
  }
  return state
}
export function publicJobs(state) {
  const today = new Date().toISOString().slice(0, 10)
  return (state.people?.jobs ?? [])
    .filter((j) => j.status === 'Published' && (!j.closing || j.closing >= today))
    .map(({ id, title, unit, location, description, closing, stages, criteria }) => ({
      id,
      title,
      unit,
      location,
      description,
      closing,
      stages: [...stages],
      criteria: [...criteria],
    }))
}
export function submitApplication(state, body) {
  if (
    !body ||
    typeof body !== 'object' ||
    body.demo !== true ||
    !publicJobs(state).some((j) => j.id === body.job)
  )
    return false
  const field = (k, max) => (typeof body[k] === 'string' && body[k].length <= max ? body[k].trim() : '')
  const email = field('email', 250).toLowerCase(),
    name = field('name', 100),
    note = field('note', 1800)
  const reference = field('reference', 250)
  if (
    !name ||
    !note ||
    !/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.split('@').length !== 2 ||
    /[\r\n]/.test(name)
  )
    return false
  if (
    body.reference !== undefined &&
    (typeof body.reference !== 'string' || body.reference.length > 250)
  )
    return false
  const list = state.people.candidates
  if (list.length >= 4000 || list.some((c) => c.job === body.job && c.email.toLowerCase() === email))
    return false
  list.unshift({
    id: crypto.randomUUID(),
    job: body.job,
    name,
    email,
    source: 'Careers page',
    applied: new Date().toISOString().slice(0, 10),
    portfolio: reference,
    status: 'In review',
    stage: 0,
    assessments: [],
    salary: 0,
    message: '',
    decision: '',
    start: '',
    terms: '',
    employee: '',
    sent: '',
    note,
  })
  return true
}
