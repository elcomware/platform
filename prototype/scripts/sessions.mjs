// Public fixtures for the private demonstration. Never register a real password.
// Opaque tokens separate the chosen demos and are never part of a workspace snapshot.
export function accounts(state, scope) {
  const clients = scope === 'client'
  if (!clients && scope !== 'staff') return []
  const people = clients
    ? [
        ...state.projects
          .filter((p) => p.clientAccess)
          .map((p) => ({ id: p.id, name: p.client, role: p.name })),
        { id: '@guest', name: 'Guest reviewer', role: 'No assigned projects' },
      ]
    : state.members
  return people.map(({ id, name, role }) => {
    const key = Array.from(new TextEncoder().encode(id))
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
    const stem = clients ? 'client' : 'team'
    const slug =
      String(name)
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^a-z0-9 ]/g, '')
        .trim()
        .split(' ')[0]
        .slice(0, 15) || stem
    return {
      id,
      name,
      role,
      email: slug + '.' + key.slice(0, 12) + '@' + stem + '.example',
      password: 'Demo-' + (clients ? 'C' : 'T') + key.slice(-8) + '!',
    }
  })
}
const memory = new WeakMap()
function fallback(db) {
  if (!memory.has(db)) memory.set(db, new Map())
  const sessions = memory.get(db)
  return {
    async get(key) {
      return sessions.get(key)
    },
    async put(key, s) {
      sessions.set(key, s)
    },
    async remove(key) {
      sessions.delete(key)
    },
  }
}
async function digest(token) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))),
  )
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('')
}
export async function startSession(store, scope, id) {
  const token = crypto.randomUUID() + crypto.randomUUID()
  const expires = Date.now() + 8 * 3600000
  await (store.sessions ?? fallback(store)).put(await digest(token), { scope, id, expires })
  return { token, id, scope, expires }
}
export async function session(store, request, revoke = false) {
  const token = request.headers.get('x-workspace-session')
  if (!token || token.length !== 72) return null
  const sessions = store.sessions ?? fallback(store)
  const key = await digest(token)
  const current = await sessions.get(key)
  if (!current) return null
  if (revoke || current.expires <= Date.now()) {
    await sessions.remove(key)
    return null
  }
  return { ...current, sessionKey: key }
}
