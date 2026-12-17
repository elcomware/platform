const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const enc = new TextEncoder()
function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => alphabet[b & 31]).join('')
}
export async function totp(key, step) {
  const bits = [...key].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('')
  const raw = Uint8Array.from(bits.match(/.{8}/g), (x) => parseInt(x, 2))
  const signer = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, [
    'sign',
  ])
  const buf = new ArrayBuffer(8)
  new DataView(buf).setBigUint64(0, BigInt(step))
  const mac = new DataView(await crypto.subtle.sign('HMAC', signer, buf))
  return String((mac.getUint32(mac.getUint8(19) & 15) & 0x7fffffff) % 1000000).padStart(6, '0')
}
async function hash(code) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(code)))).join('.')
}
export async function account(store, id, body, send, who) {
  const previous = await store.accountRead(id)
  const a = JSON.parse(previous || '{}'),
    now = Date.now(),
    action = body.action
  const save = () => store.accountSave(id, previous, JSON.stringify(a))
  const fail = (error, status = 400) => send({ error }, status)
  const conflict = () => fail('Account changed. Refresh and try again.', 409)
  const info = () => ({
    profile: a.profile || {},
    revision: a.rev || 0,
    enabled: !!a.key,
    recovery: !!a.backup,
    expires: who?.expires,
  })
  if (action === 'read') return send(info())
  if (action === 'save') {
    const p = body.profile
    if (
      !p ||
      Object.keys(p).some(
        (k) =>
          ![
            'name',
            'photo',
            'phone',
            'location',
            'bio',
            'locale',
            'zone',
            'theme',
            'badge',
            'time',
          ].includes(k) ||
          typeof p[k] !== 'string' ||
          p[k].length > (k === 'photo' ? 105000 : k === 'bio' ? 420 : 80),
      )
    )
      return fail('Check profile fields.')
    if (p.photo && !/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.photo))
      return fail('Invalid photo.')
    if (
      !['en-GB', 'en-US', 'fr-TG', 'fr-FR', 'pt-PT', 'ar-EG'].includes(p.locale) ||
      !['light', 'dark'].includes(p.theme) ||
      !['12', '24'].includes(p.time) ||
      !['on', 'off'].includes(p.badge)
    )
      return fail('Check preferences.')
    try {
      new Intl.DateTimeFormat(p.locale, { timeZone: p.zone })
    } catch {
      return fail('Invalid time zone.')
    }
    if (body.revision !== (a.rev || 0)) return conflict()
    a.profile = p
    a.rev = (a.rev || 0) + 1
  } else if (action === 'begin' && !a.key) {
    a.pending = secret()
    a.until = now + 600000
    if (!(await save())) return conflict()
    return send({ secret: a.pending })
  } else if (action === 'others') {
    await store.revokeOthers(id, who.sessionKey)
  } else {
    if (action === 'login' && !a.key) return null
    if (!['login', 'enable', 'disable'].includes(action)) return fail('Unknown action.')
    if (action === 'enable' ? a.key || !a.pending || now > a.until : !a.key)
      return fail('Refresh and start setup again.')
    const code = String(body.code || '')
      .trim()
      .toUpperCase()
    if (!code) return fail('Enter a six-digit authenticator code or your recovery key.', 428)
    if (a.block > now) return fail('Too many attempts. Wait a minute and retry.', 429)
    const step = Math.floor(now / 30000)
    let valid = false
    if (a.backup && (await hash(code)) === a.backup) {
      valid = true
      delete a.backup
    } else if (/^\d{6}$/.test(code)) {
      for (const n of [step, step - 1, step + 1]) {
        if (n > (a.last || 0) && (await totp(a.key || a.pending, n)) === code) {
          valid = true
          a.last = n
          break
        }
      }
    }
    if (!valid) {
      a.fails = (a.fails || 0) + 1
      if (a.fails >= 5) {
        a.block = now + 60000
        a.fails = 0
      }
      if (!(await save())) return conflict()
      return fail('Invalid or used code. Try the next code.', 422)
    }
    a.fails = 0
    if (action === 'enable') {
      a.key = a.pending
      delete a.pending
      const backup = secret().slice(0, 20)
      a.backup = await hash(backup)
      if (!(await save())) return conflict()
      await store.revokeOthers(id, who.sessionKey)
      return send({ ...info(), backup })
    }
    if (action === 'disable') {
      delete a.key
      delete a.last
      delete a.backup
    }
  }
  if (!(await save())) return conflict()
  return action === 'login' ? null : send(info())
}
