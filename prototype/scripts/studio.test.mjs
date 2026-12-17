import test from 'node:test'
import assert from 'node:assert/strict'
import { studioView, studioWrite, validStudio } from './studio.mjs'
import {
  standardBrands,
  prepareDocument,
  readIncoming,
  clearIncoming,
} from '../src/office/documentBrand.ts'
import { wordFile, emailDraft } from '../src/office/documentExport.ts'

const writer = { id: 'staff-1', name: 'Sena', role: 'People Officer' }
const other = { id: 'staff-2', name: 'Afi', role: 'Communications Officer' }
const director = { id: 'staff-3', name: 'Amavi', role: 'Executive Director' }
const brand = standardBrands({})[0]
const draft = {
  date: '2026-12-17',
  kind: 'Letter',
  title: 'A private response',
  body: 'Hello, <reader>',
  recipient: 'Ada',
  email: 'ada@example.org',
  reference: 'CT-04',
  signer: writer.name,
  role: writer.role,
  closing: 'Kind regards,',
  brand,
}
const doc = {
  id: 'letter-1',
  owner: writer.id,
  status: 'Draft',
  revisions: [{ by: writer.name, at: new Date().toISOString(), draft, number: 1 }],
}
const initial = { studio: { brands: [], templates: [], records: [doc] } }

test('team stationery stays separate from restricted correspondence', () => {
  assert.equal(validStudio({}), true)
  assert.equal(validStudio(initial), true)
  assert.deepEqual(studioView(initial, director), initial)
  const packet = structuredClone(studioView(initial, other))
  assert.deepEqual(packet.studio.records, [])
  packet.studio.brands.push(brand)
  const updated = {}
  assert.equal(studioWrite(initial, packet, other, updated), true)
  assert.deepEqual(updated.studio.records, [doc])
  assert.equal(studioView(updated, writer).studio.brands[0].id, brand.id)
  assert.equal(studioWrite(initial, updated, writer, {}), false)
  packet.studio.records.push({ ...doc, owner: other.id })
  assert.equal(studioWrite(initial, packet, other, {}), false)
})
test('a writer can save a new version without rewriting old snapshots or removing documents', () => {
  const packet = structuredClone(initial)
  packet.studio.records[0].revisions.unshift({
    ...doc.revisions[0],
    number: 2,
    draft: { ...draft, title: 'Second draft' },
  })
  assert.equal(studioWrite(initial, packet, writer, {}), true)
  packet.studio.records[0].revisions[1].draft.body = 'Overwrite'
  assert.equal(studioWrite(initial, packet, writer, {}), false)
  packet.studio.records = []
  assert.equal(studioWrite(initial, packet, writer, {}), false)
})
test('malformed email and logo fields never become document assets', () => {
  const updated = structuredClone(initial)
  const input = updated.studio.records[0].revisions[0].draft
  input.email = 'a@example.org\r\nBcc: other@example.org'
  assert.equal(validStudio(updated), false)
  input.email = draft.email
  input.brand.logo = 'https://example.org/external.png'
  assert.equal(validStudio(updated), false)
  input.brand.logo = ''
  input.brand.ink = 'red;background:url(https://example.org)'
  assert.equal(validStudio(updated), false)
})
test('cross-module handoff is temporary and the URL contains only an opaque key', () => {
  let id = ''
  prepareDocument((view, token) => {
    assert.equal(view, 'studio')
    id = token
  }, draft)
  assert.match(id, /^handoff-[0-9a-f-]+$/)
  assert.equal(readIncoming(id).body, draft.body)
  clearIncoming(id)
  assert.equal(readIncoming(id), undefined)
})
test('export templates escape text in both XML and HTML and preserve international characters', async () => {
  const title = 'Pôle · العمل'
  const blob = wordFile({ ...draft, title }, '')
  const bytes = new Uint8Array(await blob.arrayBuffer())
  assert.deepEqual([...bytes.slice(0, 4)], [80, 75, 3, 4])
  const raw = await blob.text()
  assert.ok(raw.includes('word/document.xml') && raw.includes(title) && raw.includes('&lt;reader&gt;'))
  const eml = emailDraft({ ...draft, title }, '')
  assert.ok(eml.includes('X-Unsent: 1') && eml.includes('To: ada@example.org'))
  const part = eml.match(
    /text\/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([a-zA-Z0-9/+\r\n=]+)/,
  )
  assert.ok(part)
  assert.ok(Buffer.from(part[1], 'base64').toString('utf8').includes('&lt;reader&gt;'))
})

import { bodyHTML, blocks, hasRichMarkup, plainBody, validLink } from '../src/office/documentMarkup.ts'

test('rich content renders only approved marks, neutralises arbitrary tags and strips unsafe links', () => {
  const source =
    '<span onclick="alert(1)">literal text</span>\n<a href="javascript:alert(1)">unsafe</a>\n<svg onload=alert(1)>\n<a href="https://example.org/?a=1&amp;b=2"><b>Guidance</b></a>'
  const html = bodyHTML(source)
  assert.ok(!html.includes('<span') && !html.includes('<svg') && !html.includes('href="javascript'))
  assert.match(html, /&lt;span onclick=/)
  assert.match(html, /<p>unsafe<\/p>/)
  assert.ok(
    html.includes(
      '<a href="https://example.org/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"><b>Guidance</b></a>',
    ),
  )
  for (const invalid of [
    'data:text/html,hi',
    '//example.org',
    'https://name:secret@example.org',
    'mailto:one@example.org?bcc=other@example.org',
    'https://example.org/" onerror="test',
  ])
    assert.equal(validLink(invalid), '')
  assert.ok(validLink('mailto:hello@example.org'))
  assert.equal(hasRichMarkup('A simple paragraph'), false)
  assert.equal(hasRichMarkup('Another\n## Example'), true)
})

test('paper, Word and email preserve headings, alignment, styles, numbered lists and links', async () => {
  const body =
    ':center: ## <b>Field notes</b>\n1. Test <i>contrast</i>\n1. Test <u>alignment</u>\n> Check <mark>the time</mark>\n---\n<a href="https://example.org/kit?a=1&amp;b=2">Get the kit</a>'
  const content = blocks(body)
  assert.equal(content[0].align, 'center')
  assert.equal(content[2].text, '2. Test alignment')
  assert.ok(plainBody(body).includes('Field notes\n1. Test contrast\n2. Test alignment'))
  assert.ok(
    bodyHTML(body).includes('<ol><li>Test <i>contrast</i></li><li>Test <u>alignment</u></li></ol>'),
  )
  const word = await wordFile({ ...draft, body }, '').text()
  for (const part of [
    '<w:jc w:val="center"/>',
    '<w:outlineLvl w:val="0"/>',
    '<w:highlight w:val="yellow"/>',
    '<w:i/>',
    '<w:u w:val="single"/>',
    '<w:br w:type="page"/>',
    '<w:hyperlink r:id="link0">',
    'Target="https://example.org/kit?a=1&amp;b=2" TargetMode="External"',
  ])
    assert.ok(word.includes(part), part)
  const eml = emailDraft({ ...draft, body }, '')
  const part = eml.match(
    /text\/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([a-zA-Z0-9/+\r\n=]+)/,
  )
  assert.ok(part)
  const html = Buffer.from(part[1], 'base64').toString('utf8')
  assert.ok(html.includes('<h3 style="text-align:center"><b>Field notes</b></h3>'))
  assert.ok(html.includes('href="https://example.org/kit?a=1&amp;b=2"'))
})
