import { useState } from 'react'
import { Building2, Globe2, Save, Undo2 } from 'lucide-react'
import { contactIssue } from '../../scripts/contact.mjs'
import { defaultMenus, publicContact, type MenuConfig, type PublicContact } from '../site/menus'
import type { PanelProps, State } from './model'
import './contact.css'

const labels: Record<keyof PublicContact, string> = {
  organisation: 'Company name',
  address: 'Office or postal address',
  phone: 'Public phone',
  email: 'Public email',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
  youtube: 'YouTube',
  x: 'X',
}
const keys = Object.keys(labels) as (keyof PublicContact)[]
const details = (menu?: MenuConfig) => ({ ...publicContact, ...menu?.contact })
const same = (a: PublicContact, b: PublicContact) => keys.every((key) => a[key] === b[key])

export function ContactFields({
  value,
  onChange,
}: {
  value: PublicContact
  onChange: (next: PublicContact) => void
}) {
  const problem = contactIssue(value)
  const examples =
    value.email.endsWith('.example') ||
    value.phone.includes('XX') ||
    Object.values(value).some((v) => v.includes('['))
  return (
    <>
      <p>Leave a field empty to hide it. Use the full HTTPS link for each social profile.</p>
      {examples && (
        <p className="ew-contact-examples">
          Bracketed entries, the example email and the phone number with Xs are placeholders. Replace
          them with public details or clear them to hide them.
        </p>
      )}
      <div className="ew-contact-grid">
        {keys.map((key) => {
          const change = (text: string) => onChange({ ...value, [key]: text })
          const type = key === 'phone' ? 'tel' : key === 'email' ? 'email' : 'text'
          const social = !['organisation', 'address', 'phone', 'email'].includes(key)
          const hint =
            key === 'organisation'
              ? 'Organisation name'
              : key === 'phone'
                ? '+228 …'
                : key === 'email'
                  ? 'contact@example.org'
                  : 'https://…'
          return (
            <label key={key} data-field={key}>
              {labels[key]}
              {key === 'address' ? (
                <textarea
                  rows={3}
                  value={value[key]}
                  maxLength={350}
                  autoComplete="off"
                  onChange={(e) => change(e.target.value)}
                />
              ) : (
                <input
                  type={type}
                  inputMode={social ? 'url' : undefined}
                  value={value[key]}
                  placeholder={hint}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={key === 'organisation' ? 90 : 350}
                  onChange={(e) => change(e.target.value)}
                />
              )}
            </label>
          )
        })}
      </div>
      {problem && <p role="alert">{problem}</p>}
    </>
  )
}

export const menuDraftKey = (member: string) => 'ew-menu-v1:' + member
type LocalMenu = { base: string; draft: MenuConfig }
function localMenu(member: string): LocalMenu | null {
  try {
    const scratch = JSON.parse(sessionStorage.getItem(menuDraftKey(member)) ?? 'null')
    return scratch?.draft?.cta && scratch.draft.header && scratch.draft.footer ? scratch : null
  } catch {
    return null
  }
}

export function ContactSettings({
  state,
  member,
  update,
}: Pick<PanelProps, 'state' | 'member' | 'update'>) {
  const draft = state.menus?.draft ?? defaultMenus
  const live = state.menus?.published ?? defaultMenus
  const saved = details(draft)
  const published = details(live)
  const base = JSON.stringify([saved, published])
  const [edits, setEdits] = useState<{ base: string; value: PublicContact }>()
  const [saving, setSaving] = useState(false)
  const current = edits?.value ?? saved
  const dirty = !same(current, saved)
  const pending = !same(saved, published)
  const stale = dirty && edits?.base !== base
  const scratch = localMenu(member)
  const conflict = !!scratch && !same(details(scratch.draft), saved)
  const blocked = saving || stale || conflict || !!contactIssue(current)

  async function save(publish: boolean) {
    if (blocked) return
    setSaving(true)
    try {
      const nextDraft = { ...draft, contact: current }
      const ok = await update(
        (copy) => {
          copy.menus = {
            draft: nextDraft,
            published: publish ? { ...live, contact: current } : live,
          }
        },
        publish ? 'Contact details published' : 'Contact draft saved',
      )
      if (!ok) return
      setEdits(undefined)
      // Rebase a local menu edit only when it still matches the old shared
      // draft. A genuinely stale menu stays protected by its own conflict UI.
      if (scratch && scratch.base === JSON.stringify(draft)) {
        try {
          sessionStorage.setItem(
            menuDraftKey(member),
            JSON.stringify({
              base: JSON.stringify(nextDraft),
              draft: { ...scratch.draft, contact: current },
            }),
          )
        } catch {
          // The Menu builder will report any stale edits on its next visit.
        }
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="ew-contact-settings" aria-labelledby="ew-contact-title">
      <h2 id="ew-contact-title">
        <Building2 size={19} /> Organisation &amp; contact details
      </h2>
      <p>
        The website, proposals and invoices use the published details. Publishing here leaves all other
        menu edits in draft.
      </p>
      {conflict && (
        <p role="alert">
          This tab has different contact details in an unsaved menu. Save or discard those edits in{' '}
          <a href="#menus">Menu builder</a> before editing here.
        </p>
      )}
      {pending && (
        <p className="ew-contact-pending">
          These fields include the shared contact draft. Publish it here or review it in{' '}
          <a href="#menus">Menu builder</a>.
        </p>
      )}
      <fieldset disabled={saving || conflict} aria-label="Contact details and social links">
        <ContactFields
          value={current}
          onChange={(value) =>
            setEdits(same(value, saved) ? undefined : { base: edits?.base ?? base, value })
          }
        />
      </fieldset>
      {stale && (
        <p role="alert">
          The saved contact details changed while you were editing. Discard your edits to load the latest
          version, or <button onClick={() => setEdits({ base, value: current })}>keep my edits</button>{' '}
          before saving.
        </p>
      )}
      <div className="ew-contact-actions">
        {dirty && (
          <button onClick={() => setEdits(undefined)} disabled={saving}>
            <Undo2 size={15} />
            Discard edits
          </button>
        )}
        <button disabled={blocked || !dirty} onClick={() => save(false)}>
          <Save size={16} />
          Save contact draft
        </button>
        <button
          className="ws-action"
          disabled={blocked || (!dirty && !pending)}
          onClick={() => save(true)}
        >
          <Globe2 size={16} />
          Publish contact details
        </button>
      </div>
    </section>
  )
}

export function DocumentContact({ state }: { state: State }) {
  const { organisation, address, phone, email } = {
    ...publicContact,
    ...(state.menus?.published.contact ?? state.documentContact),
  }
  const line = [phone, email].filter(Boolean).join(' · ')
  if (!organisation && !address && !line) return null
  return (
    <address className="ew-document-contact">
      {organisation && <strong>{organisation}</strong>}
      {address && <span>{address}</span>}
      {line && <span>{line}</span>}
    </address>
  )
}
