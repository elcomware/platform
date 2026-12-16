// Shared by the locale editor and the demo API. Keep this module free of browser and Node globals.
const whole = (n, max = 8) => Number.isInteger(n) && n >= 0 && n <= max
const separators = ['', '.', ',', ' ', '\u00a0', '\u202f', '’', "'", '٫', '٬']
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const safeKey = (s) => typeof s === 'string' && !['__proto__', 'constructor', 'prototype'].includes(s)

export function localeIssue(c) {
  if (
    !object(c) ||
    typeof c.id !== 'string' ||
    !/^[a-z]{2,8}(-[a-z0-9]{1,8})*$/.test(c.id) ||
    !safeKey(c.id)
  )
    return 'Choose a locale tag such as pt-BR.'
  if (typeof c.label !== 'string' || !c.label.trim() || c.label.length > 60)
    return 'Give the language a short display name.'
  if (
    typeof c.enabled !== 'boolean' ||
    !['rtl', 'ltr'].includes(c.dir) ||
    !['en', 'fr'].includes(c.source)
  )
    return 'Choose the text direction and source language.'
  if (typeof c.tag !== 'string' || !/^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*$/.test(c.tag))
    return 'Use a locale tag such as pt-BR.'
  try {
    const tag = new Intl.Locale(c.tag)
    if (
      !Intl.NumberFormat.supportedLocalesOf([c.tag]).length ||
      !Intl.DateTimeFormat.supportedLocalesOf([c.tag]).length
    )
      return 'This language is unavailable here. Try a supported regional variant.'
    if (['en', 'fr'].includes(c.id) && (tag.language !== c.id || c.source !== c.id))
      return 'Keep the original language for this route. Use Add locale for a new language.'
  } catch {
    return 'The language tag is invalid. Try pt-BR or ar-EG.'
  }
  if (
    typeof c.numbering !== 'string' ||
    typeof c.calendar !== 'string' ||
    typeof c.zone !== 'string' ||
    !c.zone
  )
    return 'Check the calendar, time zone and numeral system.'
  try {
    const numbers = new Intl.NumberFormat(c.tag, { numberingSystem: c.numbering })
    const dates = new Intl.DateTimeFormat(c.tag, { calendar: c.calendar, timeZone: c.zone })
    if (
      numbers.resolvedOptions().numberingSystem !== c.numbering ||
      dates.resolvedOptions().calendar !== c.calendar
    )
      return 'Choose a supported numeral system and calendar.'
    const sample = numbers.formatToParts(1234567.8)
    const symbol = (part) => sample.find((x) => x.type === part)?.value
    if (
      !separators.includes(c.decimal) ||
      !separators.includes(c.group) ||
      typeof c.grouping !== 'boolean'
    )
      return 'Use recognised decimal and thousands separators.'
    if (c.grouping && (c.decimal || symbol('decimal')) === (c.group || symbol('group')))
      return 'The decimal and grouping separators must differ.'
  } catch {
    return 'Choose a valid time zone, numeral system and calendar.'
  }
  if (
    !whole(c.minimum) ||
    !whole(c.maximum) ||
    c.minimum > c.maximum ||
    !whole(c.percent) ||
    !whole(c.currencyDigits)
  )
    return 'Choose 0 to 8 fractional digits. The minimum cannot exceed the maximum.'
  if (
    typeof c.currency !== 'string' ||
    !/^[A-Z]{3}$/.test(c.currency) ||
    !['symbol', 'code', 'name', 'narrowSymbol'].includes(c.currencyDisplay)
  )
    return 'Use a three-letter currency code.'
  if (!Number.isFinite(c.rate) || c.rate <= 0 || c.rate > 1e12 || (c.currency === 'XOF' && c.rate !== 1))
    return 'Enter a positive display rate per 1 XOF. XOF itself always uses 1.'
  if (
    !['short', 'medium', 'long', 'full'].includes(c.dateStyle) ||
    !['h12', 'h23'].includes(c.hourCycle) ||
    !whole(c.firstDay, 7) ||
    c.firstDay < 1
  )
    return 'Choose a date format, clock and first day of the week.'
  if (
    !object(c.dictionary) ||
    Object.entries(c.dictionary).some(
      ([key, value]) =>
        !key.trim() ||
        !safeKey(key) ||
        key.length > 6000 ||
        typeof value !== 'string' ||
        value.length > 6000,
    )
  )
    return 'Check each translation. A phrase may contain up to 6,000 characters.'
  return ''
}

export function listIssue(list) {
  if (!Array.isArray(list) || !list.length) return 'Include at least one locale.'
  const ids = new Set()
  const tags = new Set()
  for (const c of list) {
    const issue = localeIssue(c)
    if (issue) return issue
    const tag = Intl.getCanonicalLocales(c.tag)[0]
    if (ids.has(c.id) || tags.has(tag)) return 'Use different language tags for each locale.'
    ids.add(c.id)
    tags.add(tag)
  }
  if (!list.some((c) => c.enabled)) return 'Keep at least one language visible to visitors.'
  return ''
}

export function validLocales(v) {
  return v === undefined || (object(v) && !listIssue(v.draft) && !listIssue(v.published))
}
