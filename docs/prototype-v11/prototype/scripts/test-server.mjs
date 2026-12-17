// Loopback-only server for the Windows demo and browser checks. No external services required.
import { createServer } from 'node:http'
import { readFile, readdir, mkdir } from 'node:fs/promises'
import { join, sep, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { api } from './api.mjs'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const seed = JSON.parse(await readFile(join(root, 'demo-seed.json'), 'utf8'))
const memory = process.env.EW_TEST_MODE === '1' || !!process.env.CI
const directory = fileURLToPath(new URL('../.local/', import.meta.url))
if (!memory) await mkdir(directory, { recursive: true })
const db = new DatabaseSync(memory ? ':memory:' : join(directory, 'studio.sqlite'))
db.exec(
  'CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, rev INTEGER NOT NULL, payload TEXT NOT NULL)',
)
const select = db.prepare('SELECT rev,payload FROM workspace WHERE id=1')
const insert = db.prepare('INSERT OR IGNORE INTO workspace(id,rev,payload) VALUES (1,1,?)')
const update = db.prepare('UPDATE workspace SET rev=rev+1,payload=? WHERE id=1 AND rev=?')
db.exec(
  'CREATE TABLE IF NOT EXISTS demo_session (token TEXT PRIMARY KEY, scope TEXT NOT NULL, subject TEXT NOT NULL, expires INTEGER NOT NULL)',
)
db.exec('CREATE TABLE IF NOT EXISTS user_account(subject TEXT PRIMARY KEY,data TEXT NOT NULL)')
const store = {
  accountRead(id) {
    return db.prepare('SELECT data FROM user_account WHERE subject=?').get(id)?.data
  },
  accountSave(id, old, data) {
    return (
      (old
        ? db.prepare('UPDATE user_account SET data=? WHERE subject=? AND data=?').run(data, id, old)
        : db.prepare('INSERT OR IGNORE INTO user_account(subject,data) VALUES(?,?)').run(id, data)
      ).changes === 1
    )
  },
  revokeOthers(id, key) {
    db.prepare("DELETE FROM demo_session WHERE scope='staff' AND subject=? AND token<>?").run(id, key)
  },
  sessions: {
    async get(token) {
      return db.prepare('SELECT scope,subject AS id,expires FROM demo_session WHERE token=?').get(token)
    },
    async put(token, s) {
      db.prepare('DELETE FROM demo_session WHERE expires<=?').run(Date.now())
      db.prepare('INSERT INTO demo_session(token,scope,subject,expires) VALUES(?,?,?,?)').run(
        token,
        s.scope,
        s.id,
        s.expires,
      )
    },
    async remove(token) {
      db.prepare('DELETE FROM demo_session WHERE token=?').run(token)
    },
  },
  async read() {
    const row = select.get()
    return row ? { rev: row.rev, state: JSON.parse(row.payload) } : null
  },
  async write(expectedRev, state) {
    const payload = JSON.stringify(state)
    const result = expectedRev ? update.run(payload, expectedRev) : insert.run(payload)
    return result.changes === 1
  },
}
const files = new Map(
  (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== 'demo-seed.json')
    .map((entry) => {
      const full = join(entry.parentPath, entry.name)
      return ['/' + full.slice(root.length).split(sep).join('/'), full]
    }),
)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

createServer(async (req, res) => {
  try {
    if (!['127.0.0.1:4328', 'localhost:4328'].includes(req.headers.host)) {
      res.writeHead(403).end()
      return
    }
    const base = 'http://' + req.headers.host
    const url = new URL(req.url, base)
    if (url.origin !== base) {
      res.writeHead(400).end()
      return
    }
    const path = url.pathname
    if (path.startsWith('/api/')) {
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        ...(!['GET', 'HEAD'].includes(req.method) ? { body: req, duplex: 'half' } : {}),
      })
      const response = await api(request, store, seed)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
      return
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405).end()
      return
    }
    if (!path.endsWith('/') && files.has(path + '/index.html')) {
      res.writeHead(308, { Location: path + '/' + url.search }).end()
      return
    }
    const file = files.get(path.endsWith('/') ? path + 'index.html' : path)
    const bytes = await readFile(file ?? files.get('/404.html'))
    res.writeHead(file ? 200 : 404, {
      'Content-Type': types[extname(file ?? '404.html')] ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(bytes)
  } catch {
    res.writeHead(500).end()
  }
}).listen(4328, '127.0.0.1')
