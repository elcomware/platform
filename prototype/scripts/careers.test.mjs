import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultMenus } from '../src/site/menus.ts'
import { upgradeCareersLinks } from './careers.mjs'
import { validMenus } from './site.mjs'

function previousMenus() {
  const menu = structuredClone(defaultMenus)
  delete menu.careersAdded
  for (const group of [...menu.header, ...menu.footer]) {
    for (const column of group.columns) {
      column.links = column.links.filter((link) => link.href !== '/en/careers/')
    }
  }
  return menu
}

test('saved navigation gains public careers links once and still supports editor removals', () => {
  const menu = previousMenus()
  assert.ok(validMenus(menu))
  upgradeCareersLinks(menu)
  assert.deepEqual(menu, defaultMenus)
  assert.ok(validMenus(menu))
  upgradeCareersLinks(menu)
  assert.deepEqual(menu, defaultMenus)

  const removed = previousMenus()
  removed.careersAdded = true
  upgradeCareersLinks(removed)
  assert.deepEqual(removed.header, previousMenus().header)
  assert.deepEqual(removed.footer, previousMenus().footer)
})

test('careers migration preserves customised columns and existing vacancy links', () => {
  const menu = previousMenus()
  const studio = menu.footer.find((g) => g.id === 'foot-studio')
  studio.columns[0].links.reverse()
  menu.header[0].columns[0].links[0].href = '/fr/careers/?job=example'
  const before = structuredClone(menu)
  upgradeCareersLinks(menu)
  assert.ok(validMenus(menu))
  assert.deepEqual(menu.footer, before.footer)
  assert.deepEqual(menu.header, before.header)
})
