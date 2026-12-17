// All users can draft. The shared template gallery and stationery are managed centrally.
// Only directors see all saved correspondence. HR letters must not leak into a public catalogue.
const formats = [
  'Letter',
  'Email',
  'Report',
  'Publication',
  'Proposal',
  'Offer letter',
  'Contract',
  'Payslip',
]
const text = (s, n = 255) => typeof s === 'string' && s.length <= n
const title = (s) => text(s) && s.trim().length > 0
const colour = (s) => /^#[\da-f]{6}$/i.test(s) && text(s, 7)
const id = (s) => text(s, 120) && /^[a-zA-Z0-9_-]+$/.test(s)
const list = (a, validate, max) =>
  Array.isArray(a) &&
  a.length <= max &&
  a.every((v) => v && id(v.id) && validate(v)) &&
  new Set(a.map((v) => v.id)).size === a.length
const brand = (b) =>
  !!b &&
  id(b.id) &&
  (b.uses === undefined ||
    (Array.isArray(b.uses) &&
      b.uses.length <= formats.length &&
      b.uses.every((k) => formats.includes(k)))) &&
  title(b.name) &&
  title(b.organisation) &&
  text(b.address, 500) &&
  text(b.contact, 500) &&
  text(b.footer, 500) &&
  colour(b.ink) &&
  colour(b.accent) &&
  ['Georgia', 'Arial', 'Cambria'].includes(b.typeface) &&
  ['Band', 'Classic', 'Editorial'].includes(b.layout) &&
  text(b.logo, 32000) &&
  (!b.logo ||
    b.logo === 'mark' ||
    /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(b.logo))
const content = (d) =>
  !!d && formats.includes(d.kind) && title(d.title) && text(d.body, 24000) && text(d.closing)
const draft = (d) =>
  content(d) &&
  (d.imported === undefined || typeof d.imported === 'boolean') &&
  text(d.recipient, 500) &&
  text(d.email) &&
  !/[\r\n]/.test(d.email) &&
  text(d.reference) &&
  text(d.signer) &&
  text(d.role) &&
  text(d.date, 10) &&
  /^\d{4}-\d{2}-\d{2}$/.test(d.date) &&
  brand(d.brand)
const revision = (rev) =>
  rev &&
  Number.isSafeInteger(rev.number) &&
  rev.number > 0 &&
  text(rev.by) &&
  text(rev.at, 32) &&
  Number.isFinite(Date.parse(rev.at)) &&
  draft(rev.draft)
const record = (v) =>
  id(v.owner) &&
  ['Draft', 'Ready', 'Archived'].includes(v.status) &&
  Array.isArray(v.revisions) &&
  v.revisions.length > 0 &&
  v.revisions.length <= 6 &&
  v.revisions.every((r, i) => revision(r) && (!i || r.number === v.revisions[i - 1].number - 1))
export function validStudio(state) {
  const d = state.studio
  return (
    d === undefined ||
    (!!d &&
      list(d.brands, brand, 20) &&
      formats.every((k) => d.brands.filter((b) => b.uses?.includes(k)).length <= 1) &&
      list(d.templates, (t) => content(t) && title(t.name) && id(t.brandId), 60) &&
      list(d.records, record, 350))
  )
}

export function studioView(state, member) {
  const d = state.studio
  return d
    ? {
        studio: {
          brands: d.brands,
          templates: d.templates,
          records:
            member.role === 'Executive Director'
              ? d.records
              : d.records.filter((r) => r.owner === member.id),
        },
      }
    : {}
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function studioWrite(before, submitted, member, next) {
  const current = before.studio ?? { brands: [], templates: [], records: [] }
  const d = submitted.studio
  if (d === undefined) return !before.studio
  if (!validStudio(submitted)) return false
  if (member.role === 'Executive Director') {
    next.studio = d
    return true
  }
  if (
    member.role !== 'Communications Officer' &&
    (!same(current.templates, d.templates) || !same(current.brands, d.brands))
  )
    return false
  const all = new Map(current.records.map((r) => [r.id, r]))
  const mine = new Set(current.records.filter((r) => r.owner === member.id).map((r) => r.id))
  for (const r of d.records) {
    const prior = all.get(r.id)
    if (r.owner !== member.id || (prior && prior.owner !== member.id)) return false
    mine.delete(r.id)
    if (!same(r.revisions, prior?.revisions)) {
      const head = r.revisions[0]
      if (
        head.by !== member.name ||
        head.number !== (prior?.revisions[0].number ?? 0) + 1 ||
        !same(r.revisions.slice(1), prior?.revisions.slice(0, 5) ?? [])
      )
        return false
    }
  }
  if (mine.size) return false
  next.studio = {
    brands: d.brands,
    templates: d.templates,
    records: [...d.records, ...current.records.filter((r) => r.owner !== member.id)],
  }
  return validStudio(next)
}
