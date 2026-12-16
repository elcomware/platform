import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  MoveRight,
  ClipboardList,
  Check,
  Plus,
  Minus,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Glyph } from './Glyph'
import { ToolShowcase } from './ToolShowcase'
import { entries, type PublicEntry } from '../office/content'
import { money, type Lang } from '../office/model'

const images = ['studio', 'school', 'environment', 'technology', 'identity']
function Pic({ name, alt = '', priority = false }: { name: string; alt?: string; priority?: boolean }) {
  if (['kit', 'console', 'atelier'].includes(name))
    return (
      <img
        src={'/images/' + name + '.webp'}
        width={name === 'atelier' ? 1942 : 2048}
        height={name === 'atelier' ? 809 : 2048}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
      />
    )
  const stem = '/images/' + (images.includes(name) ? name : 'studio')
  return (
    <img
      alt={alt}
      src={stem + '-1024.webp'}
      srcSet={[640, 1024, 1536].map((n) => stem + '-' + n + '.webp ' + n + 'w').join(', ')}
      sizes={priority ? '(max-width: 900px) 100vw, 53vw' : '(max-width: 740px) 100vw, 38vw'}
      width="1536"
      height="1024"
      loading={priority ? 'eager' : 'lazy'}
    />
  )
}

type FrontProps = { lang: Lang; view?: 'home' | 'pricing' }
const serviceIcons = ['compass', 'layers', 'rocket']
function catalogue(content: PublicEntry[]) {
  const group = (kind: PublicEntry['kind']) => content.filter((e) => e.kind === kind && e.published)
  const services = ['identity', 'technology', 'environment'].flatMap((id) =>
    group('service').filter((item) => item.id === id),
  )
  return { services, offers: group('offer') }
}

export function Front({ lang, view = 'home' }: FrontProps) {
  const [content, setContent] = useState(entries)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    document.getElementById('front')?.setAttribute('data-hydrated', 'true')
    document.dispatchEvent(new Event('ew:hydrated'))
    let stop = false,
      version = 0
    async function refresh() {
      if (document.hidden) return
      try {
        const r = await fetch('/api/public', { cache: 'no-store' })
        if (!r.ok) throw Error()
        const data = await r.json()
        if (!stop && data.rev > version) {
          version = data.rev
          setContent(data.entries)
        }
        if (!stop) setOffline(false)
      } catch {
        if (!stop) setOffline(true)
      }
    }

    refresh()
    window.addEventListener('focus', refresh)
    const interval = window.setInterval(refresh, 6000)
    return () => {
      stop = true
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return (
    <div className="front">
      {offline && (
        <div className="fr-offline">
          {lang === 'en'
            ? 'Showing the saved preview. Live updates will resume when connected.'
            : 'Aperçu enregistré. Mise à jour à la reconnexion.'}
        </div>
      )}
      {view === 'pricing' ? (
        <Planner lang={lang} content={content} />
      ) : (
        <Home lang={lang} content={content} />
      )}
    </div>
  )
}

type PageProps = { lang: Lang; content: PublicEntry[] }

function Home({ lang, content }: PageProps) {
  const t = (en: string, fr: string) => (lang === 'en' ? en : fr)
  const root = '/' + lang + '/'
  const [slide, setSlide] = useState(0)
  const [focus, setFocus] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const get = (id: string) =>
    content.find((e) => e.id === id)?.published ?? entries.find((e) => e.id === id)!.published!
  const { services, offers } = catalogue(content)
  const home = get('home'),
    story = get('story')
  const notes = content
    .filter((e) => e.kind === 'article' && e.published)
    .sort((a, b) => (Date.parse(b.updated) || 0) - (Date.parse(a.updated) || 0))
    .slice(0, 4)
  const opened = content.find((e) => e.id === focus && e.published)
  const brief = (service = 'unsure') => root + 'contact/?service=' + service
  const areas = [
    t('Purpose, language & identity', 'Mission, langage et identité'),
    t('Websites, software & spaces', 'Sites, logiciels et espaces'),
    t('Launch, installation & training', 'Lancement, installation et formation'),
  ]
  const map = [
    [
      t('Design & engineering studio', 'Design et ingénierie'),
      home[lang].summary,
      home.image,
      t('The studio', 'Le studio'),
    ],
    ...services.map(({ published: p }, i) => [areas[i], p![lang].summary, p!.image, p![lang].title]),
  ]

  const examples: Record<string, string> = {
    identity: t(
      'We sit with the admissions team and follow one family’s application. Which questions are hard to answer? Where does someone copy information by hand?',
      'Avec l’équipe des admissions, nous suivons le dossier d’une famille. Quelles questions posent problème ? Où faut-il recopier les données ?',
    ),
    technology: t(
      'A parent tries the form on a phone. A receptionist finds the same record at a mock counter. We adjust the words, the screen and the reach to the scanner.',
      'Un parent remplit le formulaire sur son téléphone. À un comptoir d’essai, une réceptionniste retrouve le dossier. Nous ajustons les mots, l’écran et la position du scanner.',
    ),
    environment: t(
      'We set up the desk, launch the form and run through a busy morning with the team. Staff practise correcting a record and updating next term’s dates.',
      'Nous installons le comptoir, activons le formulaire et simulons une matinée chargée avec l’équipe. Le personnel apprend à corriger un dossier et à modifier les dates.',
    ),
  }
  useEffect(() => {
    function hash() {
      // Keep shared links and existing CMS menus working after the homepage was shortened.
      if (location.hash === '#pricing' || location.hash === '#work') {
        const destination = new URL(root + location.hash.slice(1) + '/', location.origin)
        const query = new URLSearchParams(location.search)
        for (const name of ['locale', 'service', 'offers', 'category']) {
          const value = query.get(name)
          if (value && /^[A-Za-z0-9,_-]{1,700}$/.test(value)) destination.searchParams.set(name, value)
        }
        location.replace(destination)
        return
      }
      if (location.hash === '#process') {
        location.replace('#services')
        return
      }
      setFocus(location.hash.startsWith('#item-') ? location.hash.slice(6) : '')
    }
    hash()
    window.addEventListener('hashchange', hash)
    return () => window.removeEventListener('hashchange', hash)
  }, [root])
  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) dialog.current.showModal()
    if (!opened) dialog.current?.close()
  }, [opened])
  function close() {
    if (location.hash.startsWith('#item-'))
      history.replaceState(null, '', location.pathname + location.search)
    setFocus('')
  }
  const [discipline, setDiscipline] = useState(0)
  const selectedService = services[discipline]
  const illustratedService = selectedService ?? services[0]
  const headlines = [
    home[lang].title,
    t('Put purpose into words.', 'Exprimer votre raison d’être.'),
    t('Tools built to fit.', 'Des outils sur mesure.'),
    t('Ready for day one.', 'Prêts dès le départ.'),
  ]
  const headline = headlines[slide]
  const heroText = headline.trim().split(/\s+/),
    finalWord = heroText.pop()

  return (
    <>
      <section className={'fr-cover fr-scene-' + slide} aria-label={t('Our studio', 'Le studio')}>
        <div className={'fr-art art-' + map[slide][2]} key={map[slide][2]}>
          <Pic name={map[slide][2]} priority alt="" />
        </div>
        <div className="fr-inner wrap">
          <div className="fr-lead" aria-live="polite" key={slide}>
            <p className="eyebrow">{map[slide][0]}</p>
            <h1>
              {heroText.join(' ')} <em>{finalWord}</em>
            </h1>
            <p className="fr-intro">{map[slide][1]}</p>
            <div className="fr-links">
              <a className="btn" href={slide ? brief(services[slide - 1]?.id) : root + 'contact/'}>
                {t('Start a project', 'Parler d’un projet')}
              </a>
              <a
                className="fr-explore"
                href={slide ? root + 'services/' + services[slide - 1]?.id + '/' : root + 'work/'}
              >
                {slide ? t('Explore service', 'Le service') : t('Explore our work', 'Nos projets')}
              </a>
            </div>
          </div>
          <div className="fr-controls">
            <div className="fr-pager">
              <span>{String(slide + 1).padStart(2, '0')}</span>
              {map.map(([label], i) => (
                <button
                  type="button"
                  key={label}
                  title={label}
                  aria-label={label}
                  aria-pressed={slide === i}
                  onClick={() => setSlide(i)}
                />
              ))}
              <span>{String(map.length).padStart(2, '0')}</span>
            </div>
            <div className="fr-switch">
              <span>
                <Glyph
                  name={
                    slide
                      ? services[slide - 1].published?.icon || serviceIcons[slide - 1]
                      : home.icon || 'home'
                  }
                  size={17}
                />
                {map[slide][3]}
              </span>
              <button
                aria-label={t('Previous view', 'Vue précédente')}
                onClick={() => setSlide((slide + map.length - 1) % map.length)}
              >
                <ChevronLeft size={19} />
              </button>
              <button
                aria-label={t('Next view', 'Vue suivante')}
                onClick={() => setSlide((slide + 1) % map.length)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
        </div>
      </section>
      <nav className="fr-band" aria-label={t('Service areas', 'Domaines')}>
        <div className="wrap">
          {services.map(({ id, published }, i) => (
            <a key={id} href={root + 'services/' + id + '/'}>
              <Glyph name={published!.icon || serviceIcons[i]} size={34} />
              <span>
                <strong>{published![lang].title}</strong>
                <small>{areas[i]}</small>
              </span>
              <ArrowUpRight size={18} className="fr-action" />
            </a>
          ))}
        </div>
      </nav>
      <section id="story" className="wrap fr-story fr-section">
        <div className="fr-statement">
          <p className="eyebrow">{story[lang].title}</p>
          <h2>{story[lang].summary}</h2>
          <div>
            {story[lang].body.split('\n\n').map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <a className="text-link" href={root + 'about/'}>
            {t('About Elcomware', 'À propos d’Elcomware')}
          </a>
        </div>
        <figure>
          <Pic
            name={story.image}
            alt={
              story.image === 'school'
                ? t('School admissions desk concept', 'Concept de bureau des admissions')
                : ''
            }
          />
          <figcaption>
            <Glyph name={story.icon || 'building'} size={22} />
            <div>
              <strong>{t('A school admissions desk', 'Le bureau des admissions')}</strong>
              <p>{home[lang].body}</p>
            </div>
          </figcaption>
        </figure>
      </section>
      <section className="fr-tint" id="services">
        <div className="wrap fr-section">
          <p className="eyebrow">{t('Our services', 'Nos services')}</p>
          <div className="fr-line">
            <h2>{t('How we work', 'Notre méthode')}</h2>
            <div className="fr-more">
              <a className="text-link" href={root + 'services/'}>
                {t('All services', 'Tous nos services')} <MoveRight size={18} />
              </a>
              <a className="text-link" href={root + 'pricing/'}>
                {t('Offers & pricing', 'Offres et tarifs')} <MoveRight size={18} />
              </a>
            </div>
          </div>
          <div className="fr-disciplines">
            {illustratedService?.published && (
              <figure>
                <Pic key={illustratedService.id} name={illustratedService.published.image} />
                <figcaption aria-live="polite" aria-atomic="true">
                  <Glyph name="building" size={22} />
                  <div>
                    <strong>
                      {t('A school opens admissions.', 'Une école ouvre ses inscriptions.')}
                    </strong>
                    <p>{examples[illustratedService.id]}</p>
                  </div>
                </figcaption>
              </figure>
            )}
            <div>
              {services.map(({ id, published: p }, i) => {
                const catalog = offers.filter((e) => e.published?.service === id)
                const expanded = selectedService?.id === id
                return (
                  <article key={id} className={expanded ? 'chosen' : ''}>
                    <h3>
                      <button
                        aria-expanded={expanded}
                        aria-controls={'fr-service-' + id}
                        onClick={() => setDiscipline(expanded ? -1 : i)}
                      >
                        <span className="fr-stage" aria-hidden="true">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <Glyph name={p!.icon || serviceIcons[i]} size={27} />
                        {p![lang].title}
                        {expanded ? <Minus /> : <Plus />}
                      </button>
                    </h3>
                    <div className="fr-explanation" id={'fr-service-' + id}>
                      <p>{p![lang].summary}</p>
                      <ul className="fr-catalog">
                        {catalog.map(({ id: offerId, published: offer }) => (
                          <li key={offerId}>
                            <a href={root + 'services/' + id + '/#' + offerId}>
                              <Glyph name={offer!.icon || 'panels'} size={19} />
                              {offer![lang].title}
                              <ArrowUpRight size={17} />
                            </a>
                          </li>
                        ))}
                      </ul>
                      <a className="text-link" href={root + 'services/' + id + '/'}>
                        {t('See scope and prices', 'Voir les prestations et tarifs')}{' '}
                        <MoveRight size={18} />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      <ToolShowcase lang={lang} />
      {!!notes.length && (
        <section id="journal">
          <div className="wrap fr-section">
            <p className="eyebrow">{t('Studio journal', 'Journal du studio')}</p>
            <div className="fr-line">
              <h2>{t('Try this with your team.', 'À essayer en équipe.')}</h2>
              <a href={root + 'insights/'} className="text-link">
                {t('All articles', 'Tous les articles')} <MoveRight size={18} />
              </a>
            </div>

            <div
              className="fr-journal"
              style={{ '--related': Math.max(1, notes.length - 1) } as React.CSSProperties}
            >
              {notes.map(({ id, published: p, updated }, i) => {
                const standard = entries.some((entry) => entry.kind === 'article' && entry.id === id)
                return (
                  <a
                    key={id}
                    className={i === 0 ? 'fr-article fr-feature' : 'fr-article fr-brief'}
                    href={standard ? root + 'insights/' + id + '/' : '#item-' + encodeURIComponent(id)}
                  >
                    <Pic name={p!.image} />
                    <div>
                      <span className="fr-meta">
                        <Glyph name={p!.icon || 'book'} size={17} />
                        {i === 0 && <strong>{t('Latest article', 'À la une')}</strong>}
                        {Number.isFinite(Date.parse(updated)) && (
                          <time dateTime={updated} data-date={updated}>
                            {updated.slice(0, 10)}
                          </time>
                        )}
                      </span>
                      <h3>{p![lang].title}</h3>
                      {i === 0 && <p>{p![lang].summary}</p>}
                    </div>
                    <ArrowUpRight size={21} />
                  </a>
                )
              })}
              <a href={root + 'resources/'} className="fr-resources">
                <Glyph name="folder" size={22} />
                {t('Free templates & guides', 'Modèles et guides gratuits')}
                <MoveRight size={20} />
              </a>
            </div>
          </div>
        </section>
      )}
      <dialog ref={dialog} onClose={close} className="fr-dialog" aria-labelledby="story-title">
        {opened?.published && (
          <>
            <button onClick={() => dialog.current?.close()} aria-label={t('Close', 'Fermer')}>
              <X />
            </button>
            <Pic name={opened.published.image} />
            <div>
              <p className="eyebrow">
                {opened.kind === 'article'
                  ? t('Studio journal', 'Journal du studio')
                  : opened.kind === 'work'
                    ? t('Illustrative concept', 'Concept fictif')
                    : 'Elcomware'}
              </p>
              <h2 id="story-title">{opened.published[lang].title}</h2>
              <p>
                <b>{opened.published[lang].summary}</b>
              </p>
              {opened.published[lang].body.split('\n\n').map((x, i) => (
                <p key={i}>{x}</p>
              ))}
              {!!opened.published.price && (
                <p>
                  {t('Example price', 'Tarif indicatif')} ·{' '}
                  <span data-money={opened.published.price}>{money(opened.published.price)}</span>
                </p>
              )}
              <div className="fr-more">
                <a className="btn" href={brief(opened.published.service)}>
                  {t('Discuss a project', 'Parler d’un projet')}
                </a>
                {opened.kind === 'article' && (
                  <a href={root + 'resources/'} className="text-link">
                    {t('Free templates & guides', 'Modèles et guides gratuits')}
                    <MoveRight size={18} />
                  </a>
                )}
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}

function Planner({ lang, content }: PageProps) {
  const t = (en: string, fr: string) => (lang === 'en' ? en : fr)
  const root = '/' + lang + '/'
  const brief = (service = 'unsure') => root + 'contact/?service=' + service
  const { services, offers } = catalogue(content)
  const [priceGroup, setPriceGroup] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const chosen = offers.filter((e) => selected.includes(e.id))
  const plan = chosen.reduce((n, e) => n + e.published!.price, 0)
  const menu = services
    .map(({ id, published }, i) => ({
      name: published![lang].title,
      icon: published!.icon || serviceIcons[i],
      id,
      items: offers.filter((item) => item.published?.service === id),
    }))
    .filter((group) => group.items.length)
  const additional = offers.filter(
    (item) => !services.some((service) => service.id === item.published?.service),
  )
  if (additional.length)
    menu.push({
      name: t('Other offers', 'Autres offres'),
      icon: 'grid',
      id: 'unsure',
      items: additional,
    })
  const activeGroup = menu.find((group) => group.id === priceGroup) ?? menu[0]
  const oneService = new Set(chosen.map((x) => x.published!.service)).size === 1
  // Share selected catalogue IDs across refresh and language changes. The brief stays private.
  function rememberSelection(ids: string[], group: string) {
    const url = new URL(location.href)
    url.hash = 'pricing'
    url.searchParams.set('service', group)
    if (ids.length) url.searchParams.set('offers', ids.join(','))
    else url.searchParams.delete('offers')
    history.replaceState(history.state, '', url)
  }
  function toggle(id: string) {
    const next = chosen.filter((x) => x.id !== id).map((x) => x.id)
    if (!selected.includes(id)) next.push(id)
    setSelected(next)
    rememberSelection(next, activeGroup.id)
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const ids = (params.get('offers') ?? '').split(',').filter((id) => /^[A-Za-z0-9_-]{1,100}$/.test(id))
    setSelected(ids)
    setPriceGroup(params.get('service') ?? '')
  }, [])
  if (!offers.length)
    return (
      <section id="pricing" className="wrap fr-section">
        <a className="btn" href={root + 'contact/'}>
          {t('Request a quote', 'Demander un devis')}
        </a>
      </section>
    )
  return (
    <section className="fr-tint" id="pricing">
      <div className="fr-section wrap">
        <div
          className="fr-pricing-nav"
          role="group"
          aria-label={t('Compare services', 'Comparer les services')}
        >
          {menu.map(({ id, name, icon, items }) => {
            const count = items.filter((o) => selected.includes(o.id)).length
            return (
              <button
                key={id}
                aria-pressed={activeGroup.id === id}
                aria-controls={'fr-pricing-' + id}
                onClick={() => {
                  setPriceGroup(id)
                  rememberSelection(
                    chosen.map((item) => item.id),
                    id,
                  )
                }}
              >
                <Glyph name={icon} size={21} />
                <span>{name}</span>
                {!!count && <b>{count}</b>}
              </button>
            )
          })}
        </div>
        <div className="fr-cards">
          {menu.map(({ id: groupId, items }) => (
            <div
              key={groupId}
              className={'fr-offers' + (activeGroup.id === groupId ? ' is-current' : '')}
              id={'fr-pricing-' + groupId}
            >
              {items.map(({ id, published: p }) => {
                const added = selected.includes(id)
                return (
                  <button key={id} type="button" aria-pressed={added} onClick={() => toggle(id)}>
                    <div className="fr-pick">
                      <Glyph name={p!.icon || 'panels'} size={31} />
                      <span>{added ? <Check size={20} /> : <Plus size={20} />}</span>
                    </div>
                    <strong>{p![lang].title}</strong>
                    <p>{p![lang].summary}</p>
                    <ul>
                      {p![lang].body
                        .split('\n')
                        .filter(Boolean)
                        .map((line, i) => (
                          <li key={i}>
                            <Check size={16} />
                            {line}
                          </li>
                        ))}
                    </ul>
                    <div className="fr-cost">
                      <small>{t('From', 'À partir de')}</small>
                      <b>
                        <span data-money={p!.price}>{money(p!.price)}</span>
                      </b>
                    </div>
                  </button>
                )
              })}
            </div>
          ))}
          <div className={'fr-summary' + (chosen.length ? ' has-selection' : '')}>
            {!!chosen.length && (
              <div className="fr-selection">
                {chosen.map(({ id, published: p }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggle(id)}
                    title={t('Remove', 'Retirer')}
                  >
                    <span className="sr-only">{t('Remove', 'Retirer')} </span>
                    {p![lang].title}
                    <X size={15} />
                  </button>
                ))}
              </div>
            )}
            <div className="fr-line fr-total">
              <div role="status">
                <ClipboardList size={24} />
                {chosen.length ? (
                  <div>
                    <span>{t('Indicative total', 'Total indicatif')}</span>
                    <strong>
                      <span data-money={plan}>{money(plan)}</span>
                    </strong>
                  </div>
                ) : (
                  t(
                    'Need a different scope? Tell us what has to change.',
                    'Un besoin différent ? Parlez-nous de vos priorités.',
                  )
                )}
              </div>
              <a
                className="btn"
                href={
                  chosen.length
                    ? brief(oneService ? chosen[0].published!.service : 'unsure') +
                      '&offers=' +
                      encodeURIComponent(chosen.map((x) => x.id).join(','))
                    : root + 'contact/'
                }
              >
                {chosen.length
                  ? t('Prepare my brief', 'Préparer ma demande')
                  : t('Request a quote', 'Demander un devis')}
                <MoveRight size={19} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
