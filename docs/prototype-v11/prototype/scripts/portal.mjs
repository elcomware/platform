import { equal } from './roles.mjs'

// One simulated client picker. Only records from projects explicitly shared
// with that picker travel to the browser, even in a signed-in staff tab.
const activity = ({ id, at, body, author }) => ({ id, at, body, author })
const version = ({ id, title, url, description, created, shared, status, comments }) => ({
  id,
  title,
  url,
  description,
  created,
  shared,
  status,
  comments: comments.map(activity),
})
export function portalState(state, projectId) {
  const projects = state.projects
    .filter((p) => p.clientAccess && p.id === projectId)
    .map(({ id, name, client, leadId, owner, due, stage, versions }) => ({
      id,
      name,
      client,
      leadId,
      owner,
      due,
      stage,
      clientAccess: true,
      versions: versions.filter((v) => v.shared).map(version),
    }))
  const shared = new Set(projects.map((p) => p.id))
  const linked = new Set(projects.map((p) => p.leadId).filter(Boolean))
  const visible = (item) => shared.has(item.projectId)
  const tickets = (state.tickets ?? [])
    .filter(visible)
    .map(({ id, projectId, owner, title, body, status, at, replies }) => ({
      id,
      projectId,
      owner,
      title,
      body,
      status,
      at,
      replies: (replies ?? []).map(activity),
    }))
  const contacts = new Set([...projects, ...tickets].map((row) => row.owner))
  return {
    projects,
    tickets,
    members: state.members.filter((m) => contacts.has(m.id)).map(({ id, name }) => ({ id, name })),
    tasks: state.tasks.filter(visible).map(({ projectId, status }) => ({ projectId, status })),
    leads: state.leads.filter((l) => linked.has(l.id)).map(({ id }) => ({ id })),
    messages: state.messages
      .filter((m) => linked.has(m.leadId))
      .map(({ id, leadId, at, body, from, read }) => ({ id, leadId, at, body, from, read })),
    invoices: (state.invoices ?? [])
      .filter((i) => visible(i) && i.status !== 'Draft')
      .map(({ id, projectId, title, due, amount, status, payments }) => ({
        ...(payments?.length
          ? { balance: status === 'Paid' ? 0 : amount - payments.reduce((n, p) => n + p.amount, 0) }
          : {}),
        id,
        projectId,
        title,
        due,
        amount,
        status,
      })),
  }
}

const text = (value, max = 1400) => typeof value === 'string' && !!value.trim() && value.length <= max
const validPost = (m) =>
  typeof m?.id === 'string' &&
  /^[a-zA-Z0-9_-]{1,100}$/.test(m.id) &&
  text(m.body, 1450) &&
  text(m.at, 40) &&
  Number.isFinite(Date.parse(m.at))

// Replay just one permitted change on the server's full record. Compare the
// resulting projection with the submitted view to reject deletions, edits
// to earlier posts, hidden records and any changes outside the client tools.
export function portalUpdate(state, submitted, projectId) {
  if (!['projects', 'tickets', 'messages'].every((key) => Array.isArray(submitted?.[key]))) return null
  const before = portalState(state, projectId)
  const next = structuredClone(state)
  const shared = new Map(
    next.projects.filter((p) => p.clientAccess && p.id === projectId).map((p) => [p.id, p]),
  )
  let event
  if (submitted.messages.length === before.messages.length + 1) {
    const msg = submitted.messages.at(-1)
    if (!validPost(msg) || !before.leads.some((l) => l.id === msg.leadId)) return null
    const { id, at, body, leadId } = msg
    next.messages.push({ id, at, body, leadId, from: 'client', read: false })
    event = 'New client message'
  }
  const offset = submitted.tickets.length - before.tickets.length
  if (offset === 1) {
    const ticket = submitted.tickets[0]
    const project = shared.get(ticket?.projectId)
    if (event || !project || !validPost(ticket) || !text(ticket.title, 120)) return null
    const { id, at, body, title } = ticket
    ;(next.tickets ??= []).unshift({
      id,
      at,
      body,
      title,
      projectId: project.id,
      owner: project.owner,
      status: 'Open',
      replies: [],
    })
    event = 'Client support request opened'
  }
  for (const [index, old] of before.tickets.entries()) {
    const replies = submitted.tickets[index + offset]?.replies
    if (!Array.isArray(replies) || replies.length !== old.replies.length + 1) continue
    const reply = replies.at(-1)
    if (event || !validPost(reply) || old.replies.some((r) => r.id === reply.id)) return null
    const ticket = next.tickets.find((t) => t.id === old.id)
    ;(ticket.replies ??= []).push({ ...activity(reply), author: shared.get(ticket.projectId).client })
    if (ticket.status === 'Resolved') ticket.status = 'Open'
    event = 'Client replied to support'
  }
  for (const [i, project] of before.projects.entries()) {
    for (const [j, old] of project.versions.entries()) {
      const file = submitted.projects[i]?.versions?.[j]
      if (!Array.isArray(file?.comments) || file.comments.length !== old.comments.length + 1) continue
      const comment = file.comments.at(-1)
      if (event || !validPost(comment) || old.comments.some((c) => c.id === comment.id)) return null
      const item = shared.get(project.id).versions.find((v) => v.id === old.id)
      if (file.status !== old.status) {
        if (old.status === 'Approved' || !['Changes requested', 'Approved'].includes(file.status))
          return null
        item.status = file.status
      }
      item.comments = [...item.comments, { ...activity(comment), author: project.client }]
      event = 'Client reviewed a deliverable'
    }
  }
  if (!event || !equal(portalState(next, projectId), submitted)) return null
  next.events.unshift({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    author: 'Client portal',
    body: event,
  })
  return next
}
