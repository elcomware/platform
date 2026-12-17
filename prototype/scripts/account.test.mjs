import test from 'node:test'
import assert from 'node:assert/strict'
import { account, totp } from './account.mjs'
test('RFC 6238 time step and 6 digits', async () => {
  assert.equal(await totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082')
})
test('account binding, replay rejection, rate limit, single-use recovery and disabling', async () => {
  const rows = new Map()
  let revoked
  const db = {
    accountRead: (id) => rows.get(id),
    accountSave(id, before, next) {
      if (rows.get(id) !== before) return false
      rows.set(id, next)
      return true
    },
    revokeOthers(id, key) {
      revoked = [id, key]
    },
  }
  const call = (action, code, id = 'm1') =>
    account(db, id, { action, code }, (data, status = 200) => ({ data, status }), { sessionKey: 'this' })
  const { secret } = (await call('begin')).data
  const n = Math.floor(Date.now() / 30000)
  const otp = await totp(secret, n)
  const result = await call('enable', otp)
  assert.ok(result.data.enabled)
  assert.deepEqual(revoked, ['m1', 'this'])
  assert.equal((await call('read')).data.secret, undefined)
  assert.equal((await call('login')).status, 428)
  assert.equal(await call('login', undefined, 'm2'), null)
  assert.equal((await call('login', otp)).status, 422)
  assert.equal(await call('login', await totp(secret, n + 1)), null)
  assert.equal(await call('login', result.data.backup), null)
  assert.equal((await call('login', result.data.backup)).status, 422)
  for (let i = 0; i < 4; i++) await call('login', 'invalid')
  assert.equal((await call('login', 'invalid')).status, 429)
  rows.clear()
  const second = (await call('begin')).data.secret
  const { backup } = (await call('enable', await totp(second, n))).data
  assert.equal((await call('disable', backup)).data.enabled, false)
  assert.equal(await call('login'), null)
})
