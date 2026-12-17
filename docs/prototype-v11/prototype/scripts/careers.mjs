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

// The public header and footer share one destination, including menus stored
// by earlier releases when the only careers link pointed at the staff portal.
export function careersLink(zone) {
  return {
    id: zone === 'header' ? 'careers' : 'foot-careers',
    en: 'Careers',
    fr: 'Carrières',
    href: '/en/careers/',
    icon: 'briefcase',
    hidden: false,
    ...(zone === 'header'
      ? {
          desc: {
            en: 'Find an open role and see how we hire.',
            fr: 'Découvrez nos offres et les étapes du recrutement.',
          },
        }
      : {}),
  }
}

export function upgradeCareersLinks(menu) {
  if (menu.careersAdded) return
  const groups = [...menu.header, ...menu.footer]
  const columns = groups.flatMap((g) => g.columns)
  const existing = new Set(
    [menu.cta, ...groups, ...columns, ...columns.flatMap((c) => c.links)].map((i) => i.id),
  )
  for (const [zone, parent, column, prior] of [
    ['header', 'about', 'contact', 'brief,client'],
    ['footer', 'foot-studio', 'foot-studio-links', 'foot-about,foot-work,foot-journal,foot-method'],
  ]) {
    const group = menu[zone].find((g) => g.id === parent)
    const links = group?.columns.find((c) => c.id === column)?.links
    const entry = careersLink(zone)
    // Keep customised menus and intentional removals intact. Only upgrade the
    // original columns and skip any area with a separate careers destination.
    if (!links || links.map((l) => l.id).join(',') !== prior || existing.has(entry.id)) continue
    if (
      menu[zone].some((g) =>
        g.columns.some((c) => c.links.some((l) => /^\/(?:en|fr)\/careers\//.test(l.href))),
      )
    )
      continue
    links.splice(zone === 'header' ? 0 : 3, 0, entry)
  }
  menu.careersAdded = true
}
