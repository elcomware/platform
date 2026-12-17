// Verify the built files, including links which are present without JavaScript.
import { readFile, readdir } from 'node:fs/promises'
import { sep } from 'node:path'
import { strict as assert } from 'node:assert'
const dist = new URL('../dist/', import.meta.url)
const files = new Set(
  (await readdir(dist, { recursive: true })).map((name) => '/' + name.split(sep).join('/')),
)
const pages = new Map()
const origin = 'http://elcomware.invalid'
for (const file of files) {
  if (!file.endsWith('.html')) continue
  const html = await readFile(new URL(file.slice(1), dist), 'utf8')
  const route = file.replace(/index\.html$/, '')
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, 'Expected one heading on ' + route)
  assert.match(html, /<title>[^<]+<\/title>/)
  assert.match(html, /<meta name="robots" content="noindex/)
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  assert.equal(ids.length, new Set(ids).size, 'Duplicate ID on ' + route)
  pages.set(route, { html, ids })
}
let references = 0
for (const [route, { html }] of pages) {
  if (/^\/(en|fr)\//.test(route)) {
    const pair = route.replace(/^\/(en|fr)\//, route.startsWith('/en/') ? '/fr/' : '/en/')
    assert.ok(pages.has(pair), 'Missing paired page ' + pair)
    assert.ok(html.includes('href="' + pair + '"'), 'Missing alternate link on ' + route)
    assert.ok(html.includes('<html lang="' + route.slice(1, 3) + '"'), 'Wrong language on ' + route)
  }
  const links = [...html.matchAll(/\s(?:href|src|data-href|data-contact)="([^"]*)"/g)].map((m) => m[1])
  for (const match of html.matchAll(/\ssrcset="([^"]+)"/g)) {
    links.push(...match[1].split(',').map((entry) => entry.trim().split(' ')[0]))
  }
  for (const link of links) {
    if (link === 'https://github.com/elcomware') continue
    references++
    const url = new URL(link, origin + route)
    assert.equal(url.origin, origin, 'Unexpected external reference ' + link)
    const target = url.pathname
    const file = target.endsWith('/') ? target + 'index.html' : target
    assert.ok(files.has(file), 'Broken link from ' + route + ' to ' + link)
    if (
      target === '/office/' &&
      ['#crm', '#careers', '#portal', '#ecosystem', '#ecosystem/journey', '#overview'].includes(url.hash)
    )
      continue
    if (url.hash)
      assert.ok(
        pages.get(target)?.ids.includes(url.hash.slice(1)),
        'Broken anchor ' + link + ' on ' + route,
      )
  }
}
assert.ok(pages.has('/404.html'))
assert.ok(pages.has('/en/contact/') && pages.has('/fr/contact/'))
console.log(
  'Checked ' +
    pages.size +
    ' pages and ' +
    references +
    ' local references, including language pairs and anchors.',
)
