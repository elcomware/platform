// Contact fields can be cleared. Limit account links to the named service.
const domains = {
  linkedin: ['linkedin.com'],
  github: ['github.com'],
  facebook: ['facebook.com'],
  instagram: ['instagram.com'],
  youtube: ['youtube.com'],
  whatsapp: ['wa.me', 'api.whatsapp.com', 'whatsapp.com'],
  x: ['x.com', 'twitter.com'],
}
export function contactIssue(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'Invalid contact details.'
  for (const [key, raw] of Object.entries(data)) {
    if (typeof raw !== 'string' || raw.length > 350) return 'Use up to 350 characters per contact field.'
    if (!raw) continue
    if (key === 'organisation' && raw.trim() && raw.length <= 90) continue
    if (key === 'phone' && raw === '+228 XX XX XX XX') continue
    if (Object.hasOwn(domains, key) && raw.toLowerCase() === '[' + key + ']') continue
    if (key === 'address' && raw.trim()) continue
    if (key === 'phone' && /^\+?[\d ()-]{6,35}$/.test(raw) && raw.replace(/\D/g, '').length >= 6)
      continue
    if (key === 'email' && /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(raw)) continue
    if (Object.hasOwn(domains, key)) {
      try {
        const url = new URL(raw)
        if (
          url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.port &&
          !/[\s\\]/.test(raw) &&
          url.pathname.length > 1 &&
          domains[key].some((d) => url.hostname === d || url.hostname.endsWith('.' + d))
        )
          continue
      } catch {}
      return 'Enter the full HTTPS address of your ' + key + ' profile or clear this field.'
    }
    return 'Check the ' + key + ' field in Contact details.'
  }
  return ''
}
