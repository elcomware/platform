import React from 'react'
import { type Lang } from '../office/model'
import { Glyph } from './Glyph'
import { Socials, Contacts } from './Contact'
import { menuHref, publicContact, type MenuConfig, type MenuGroup } from './menus'

type Slot = 'utility' | 'rail' | 'primary' | 'mobile' | 'workspace' | 'footer'
export interface DirectoryProps {
  slot: Slot
  lang: Lang
  path: string
  config: MenuConfig
}
const covers: Record<string, string> = {
  'brand-work': 'kit',
  'web-work': 'technology-640',
  'software-work': 'console',
  'space-work': 'environment-640',
}

function Panel({
  group,
  lang,
  slot,
  cta,
}: {
  group: MenuGroup
  lang: Lang
  slot: Slot
  cta: MenuConfig['cta']
}) {
  const href = (link: string) => menuHref(link, lang)
  const columns = group.columns.filter((c) => !c.hidden)
  const fr = lang === 'fr',
    personal = group.id === 'workspace'
  const leading = personal || slot === 'mobile'
  const label = (
    <>
      {leading && <Glyph name={group.icon} size={19} />}
      <span>{group[lang]}</span>
    </>
  )
  if (!columns.length)
    return (
      <a className={personal ? 'nav-title access-direct' : 'nav-title'} href={href(group.href)}>
        {label}
      </a>
    )
  const all: Record<string, string> = fr
    ? {
        journal: 'Toutes les ressources',
        services: 'Tous les services',
        work: 'Voir tous les projets',
        about: 'À propos d’Elcomware',
      }
    : {
        journal: 'All resources',
        services: 'All services',
        work: 'View all projects',
        about: 'About Elcomware',
      }
  return (
    <details className={'nav-group' + (personal ? ' workspace-menu' : '')} data-group={group.id}>
      <summary className="nav-title">
        {label}
        <Glyph name="down" size={15} className="nav-chevron" />
      </summary>
      <div className={'nav-panel' + (personal ? ' access-panel' : ' fly')}>
        <div className="panel-content">
          <div
            className="panel-grid"
            style={{ '--count': Math.min(columns.length, 4) } as React.CSSProperties}
          >
            {columns.map((c) => (
              <section key={c.id} className="nav-col">
                {!personal && (
                  <a className="nav-heading" href={href(c.href)}>
                    {group.id === 'work' && covers[c.id] && (
                      <img alt="" src={'/images/' + covers[c.id] + '.webp'} loading="lazy" />
                    )}
                    <Glyph name={c.icon} size={23} />
                    <span>{c[lang]}</span>
                  </a>
                )}
                {c.links
                  .filter((l) => !l.hidden)
                  .map((l) => (
                    <a key={l.id} className="nav-destination" data-nav-id={l.id} href={href(l.href)}>
                      <Glyph name={l.icon} size={18} />
                      <span>
                        <strong>{l[lang]}</strong>
                        {l.desc?.[lang] && <small>{l.desc[lang]}</small>}
                      </span>
                    </a>
                  ))}
              </section>
            ))}
            {group.id === 'about' && (
              <div className="nav-still">
                <img src="/images/kit.webp" loading="lazy" alt="" />
              </div>
            )}
          </div>
          {!personal && group.href && (
            <div className="panel-end">
              <a href={href(group.href)}>
                <Glyph name={group.icon} size={17} />
                {all[group.id] || group[lang]}
              </a>
              {group.id !== 'about' && !cta.hidden && (
                <a href={href(cta.href)}>
                  <Glyph name={cta.icon} size={17} />
                  {cta[lang]}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </details>
  )
}

export function Directory({ slot, lang, path, config }: DirectoryProps) {
  const fr = lang === 'fr',
    home = '/' + lang + '/',
    href = (link: string) => menuHref(link, lang)
  const info = { ...publicContact, ...config.contact }
  if (slot === 'utility')
    return (
      <div className="wrap ew-utility-row">
        <Socials lang={lang} info={info} />
        <Contacts lang={lang} info={info} />
      </div>
    )
  if (slot === 'rail') {
    const quick = [
      ['discover', 'compass', 'Discover', 'Identité'],
      ['pricing', 'finance', 'Estimate', 'Devis'],
      ['resources', 'book', 'Library', 'Guides'],
      ['contact', 'messages', 'Contact', 'Contact'],
    ]
    return (
      <>
        {quick.map(([url, icon, en, label]) => (
          <a key={url} href={home + url + '/'} aria-current={path === url ? 'page' : undefined}>
            <Glyph name={icon} size={21} />
            {fr ? label : en}
          </a>
        ))}
        <a href="#top" className="ew-top" aria-label={fr ? 'Haut de page' : 'Back to top'}>
          <Glyph name="up" size={22} />
          {fr ? 'Haut' : 'Top'}
        </a>
      </>
    )
  }
  if (slot !== 'footer') {
    const links = config.header.filter(
      (g) => !g.hidden && (slot === 'mobile' || (g.id === 'workspace') === (slot === 'workspace')),
    )
    return (
      <>
        {links.map((group) => (
          <Panel key={group.id} group={group} slot={slot} lang={lang} cta={config.cta} />
        ))}
        {slot === 'mobile' && !config.cta.hidden && (
          <a className="btn" href={href(config.cta.href)}>
            <Glyph name={config.cta.icon} size={18} />
            {config.cta[lang]}
          </a>
        )}
      </>
    )
  }
  const { cta } = config
  return (
    <>
      {!!path && !cta.hidden && !['contact', 'discover', 'letterhead', 'pricing'].includes(path) && (
        <div className="close-story">
          <div className="wrap close-copy">
            <h2>{cta.desc?.[lang] || cta[lang]}</h2>
            <a href={href(cta.href)} className="btn">
              <Glyph name={cta.icon} size={21} />
              {cta[lang]}
            </a>
          </div>
        </div>
      )}
      <div className="wrap footer-matrix">
        <div className="footer-brand">
          <a href={home}>
            <img src="/brand/elcomware.svg" width="200" height="52" alt="Elcomware" />
          </a>
          <Contacts info={info} lang={lang} full />
          <Socials info={info} lang={lang} />
          {config.tagline[lang] && <p>{config.tagline[lang]}</p>}
        </div>
        <div className="footer-nav">
          {config.footer
            .filter((g) => !g.hidden)
            .map((g) => (
              <section key={g.id}>
                <h3>
                  <a href={href(g.href)}>
                    <Glyph name={g.icon} size={17} />
                    {g[lang]}
                  </a>
                </h3>
                {g.columns
                  .filter((c) => !c.hidden)
                  .flatMap((c) =>
                    c.links
                      .filter((l) => !l.hidden)
                      .map((l) => (
                        <a className="foot-link" href={href(l.href)} key={c.id + '-' + l.id}>
                          <Glyph name={l.icon} size={17} />
                          <span>{l[lang]}</span>
                        </a>
                      )),
                  )}
              </section>
            ))}
        </div>
      </div>
      <div className="wrap footer-credit">
        <span>
          © {new Date().getUTCFullYear()} {info.organisation || 'Elcomware'}
        </span>
        <a href={home + 'privacy/'}>{fr ? 'Confidentialité' : 'Privacy'}</a>
        <a href="#top" className="foot-up">
          {fr ? 'Haut de page' : 'Back to top'}
          <Glyph name="up" size={17} />
        </a>
      </div>
    </>
  )
}
