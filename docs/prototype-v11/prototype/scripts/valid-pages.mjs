// Layout documents contain data only. Rendering never interprets stored HTML,
// CSS, selectors, SVG paths, image URLs or JavaScript.
const word = (s) => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(s)
const short = (s) => typeof s === 'string' && s.length <= 255
const text = (copy) =>
  !!copy &&
  short(copy.marker) &&
  short(copy.title) &&
  short(copy.alt) &&
  short(copy.action) &&
  typeof copy.text === 'string' &&
  copy.text.length <= 8000
function link(raw) {
  if (typeof raw !== 'string' || raw.length > 1800) return false
  const href = raw.trim()
  if (!href) return true
  if (/[\u0000-\u0020\\]/.test(href)) return false
  if (href.startsWith('/') && !href.startsWith('//'))
    return new URL(href, 'https://elcomware.invalid').pathname === href.split(/[?#]/)[0]
  if (/^#[\w-]+$/.test(href)) return true
  if (!/^https:\/\//i.test(href)) return false
  try {
    const url = new URL(href)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}
function validBlock(b) {
  return (
    b &&
    word(b.id) &&
    ['built-in', 'feature', 'text', 'callout', 'download'].includes(b.kind) &&
    typeof b.visible === 'boolean' &&
    text(b.en) &&
    text(b.fr) &&
    (b.icon === '' || word(b.icon)) &&
    (b.image === '' || word(b.image)) &&
    ['none', 'grid', 'lines', 'dots'].includes(b.pattern) &&
    ['ink', 'paper', 'soft', 'gold'].includes(b.tone) &&
    typeof b.flipped === 'boolean' &&
    link(b.href) &&
    (b.kind !== 'download' ||
      !b.href.trim() ||
      /^https:\/\//i.test(b.href.trim()) ||
      /^\/downloads\/[a-z0-9-]+\.(?:pdf|docx)$/i.test(b.href.trim()))
  )
}
function unique(rows, max, test) {
  return (
    Array.isArray(rows) &&
    rows.length <= max &&
    rows.every(test) &&
    new Set(rows.map((b) => b.id)).size === rows.length
  )
}
export function validPages(v) {
  if (
    !v ||
    !unique(
      v.items,
      120,
      (p) =>
        p &&
        word(p.id) &&
        p.title &&
        short(p.title.en) &&
        short(p.title.fr) &&
        (p.slug === '' || word(p.slug)) &&
        unique(p.blocks, 60, validBlock),
    )
  )
    return false
  const slugs = v.items.map((p) => p.slug).filter(Boolean)
  return slugs.length === new Set(slugs).size
}

// Keep hidden sections out of public responses. Only a visibility flag is needed
// to suppress built-in sections, which already exist in the static template.
export function publicPages(v) {
  return {
    items: v.items.map(({ id, slug, title, blocks }) => ({
      id,
      slug,
      title,
      blocks: blocks
        .filter((b) => b.visible || b.kind === 'built-in')
        .map((b) => (b.visible ? b : { id: b.id, kind: b.kind, visible: false })),
    })),
  }
}
