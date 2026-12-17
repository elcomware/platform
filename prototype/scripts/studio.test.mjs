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
