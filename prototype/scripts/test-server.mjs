// Loopback-only server for Playwright. Serve only the files in the static build.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { join, sep, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const files = new Map(
  (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const full = join(entry.parentPath, entry.name)
      return ['/' + full.slice(root.length).split(sep).join('/'), full]
    }),
)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname
  const file = files.get(path.endsWith('/') ? path + 'index.html' : path)
  try {
    const bytes = await readFile(file ?? files.get('/404.html'))
    res.writeHead(file ? 200 : 404, {
      'Content-Type': types[extname(file ?? '404.html')] ?? 'application/octet-stream',
    })
    res.end(bytes)
  } catch {
    res.writeHead(500).end()
  }
}).listen(4328, '127.0.0.1')
