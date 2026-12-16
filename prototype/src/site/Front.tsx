import React, { useEffect, useRef, useState } from 'react'
import {
  PanelsTopLeft,
  Laptop,
  Armchair,
  Check,
  Plus,
  Minus,
  X,
  ChevronLeft,
  ChevronRight,
  DraftingCompass,
} from 'lucide-react'
import { entries, type PublicEntry } from '../office/content'
import { money, type Lang } from '../office/model'

const images = ['studio', 'school', 'environment', 'technology', 'identity']
function Pic({ name, alt = '', priority = false }: { name: string; alt?: string; priority?: boolean }) {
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
export function Front({ lang }: { lang: Lang }) {
  const t = (en: string, fr: string) => (lang === 'en' ? en : fr)
  const root = '/' + lang + '/'
  const [content, setContent] = useState(entries)
  const [slide, setSlide] = useState(0)
  const [phase, setPhase] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [focus, setFocus] = useState('')
  const [offline, setOffline] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const get = (id: string) =>
    content.find((e) => e.id === id)?.published ?? entries.find((e) => e.id === id)!.published!
  const group = (kind: PublicEntry['kind']) => content.filter((e) => e.kind === kind && e.published)
  const home = get('home'),
    story = get('story'),
    services = group('service'),
    work = group('work'),
    offers = group('offer'),
    notes = group('article')
  const opened = content.find((e) => e.id === focus)
  const chosen = offers.filter((e) => selected.includes(e.id))
  const plan = chosen.reduce((n, e) => n + e.published!.price, 0)
  const brief = (service = 'unsure') => root + 'contact/?service=' + service
  const map = [
    [
      t('The admissions desk', 'Le bureau des admissions'),
      t('One school, three connected solutions.', 'Une école, trois solutions complémentaires.'),
      home.image,
    ],
    [
      t('Identity', 'Identité'),
      t(
        'A letter and a sign families recognise at a glance.',
        'Un courrier et une signalétique immédiatement reconnaissables.',
      ),
      'identity',
    ],
    [
      t('Digital workflow', 'Outils numériques'),
      t(
        'One application follows the family from first visit to enrolment.',
        'Un dossier unique, de la première visite à l’inscription.',
      ),
      'technology',
    ],
    [
      t('Workspace', 'Espaces'),
      t(
        'A counter where staff and visitors can see one another.',
        'Un comptoir où le personnel et les visiteurs se voient.',
      ),
      'environment',
    ],
  ]
  const stages = [
    [
      t('Discover', 'Découvrir'),
      t('Identity and purpose', 'Identité et vocation'),
      t(
        'We listen to your team and follow one task from beginning to end. We agree what should change, what to preserve and what you can spend.',
        'Nous écoutons votre équipe et suivons une tâche du début à la fin. Nous définissons les changements, les acquis à préserver et le budget.',
      ),
      t(
        'A project brief, priorities and success criteria.',
        'Un cahier des charges, des priorités et des critères de réussite.',
      ),
      'studio',
    ],
    [
      t('Develop', 'Développer'),
      t('Custom craftsmanship', 'Conception sur mesure'),
      t(
        'We make a first version that staff can try. That can be a printed form, a working screen or a full-size desk layout. We refine it with the people who will use it.',
        'Nous réalisons une première version à tester, du formulaire papier à l’interface ou au plan grandeur nature. Les utilisateurs nous aident à l’affiner.',
      ),
      t(
        'A tested prototype, costed proposal and delivery schedule.',
        'Un prototype testé, un devis et un calendrier de réalisation.',
      ),
      'identity',
    ],
    [
      t('Deploy', 'Déployer'),
      t('Installation and handover', 'Installation et prise en main'),
      t(
        'We install the solution, train the team and walk through a real working day. We stay until the people responsible can use and maintain what we have built.',
        'Nous installons la solution, formons les équipes et reproduisons une journée de travail jusqu’à ce que les responsables soient autonomes.',
      ),
      t(
        'A working installation, editable files and a support plan.',
        'Une installation opérationnelle, les fichiers modifiables et un plan de suivi.',
      ),
      'environment',
    ],
  ]
  useEffect(() => {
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
    function hash() {
      setFocus(location.hash.startsWith('#item-') ? decodeURIComponent(location.hash.slice(6)) : '')
    }
    hash()
    refresh()
    window.addEventListener('hashchange', hash)
    window.addEventListener('focus', refresh)
    const interval = window.setInterval(refresh, 6000)
    return () => {
      stop = true
      window.clearInterval(interval)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('hashchange', hash)
    }
  }, [])
  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) dialog.current.showModal()
    if (!opened) dialog.current?.close()
  }, [opened])
  function open(id: string) {
    location.hash = 'item-' + encodeURIComponent(id)
  }
  function close() {
    if (location.hash.startsWith('#item-'))
      history.replaceState(null, '', location.pathname + location.search)
    setFocus('')
  }
  const labels = [t('Identity', 'Identité'), t('Software', 'Logiciels'), t('Spaces', 'Espaces')]
  const heroText = home[lang].title.split(' '),
    finalWord = heroText.pop()
  return (
    <div className="front">
      {offline && (
        <div className="fr-offline">
          {t(
            'Showing the saved preview. Live updates will resume when connected.',
            'Aperçu enregistré. Mise à jour à la reconnexion.',
          )}
        </div>
      )}
      <section className="fr-cover">
        <div className="fr-lead">
          <p className="eyebrow">{t('Elcomware · Lomé, Togo', 'Elcomware · Lomé, Togo')}</p>
          <h1>
            {heroText.join(' ')} <em>{finalWord}</em>
          </h1>
          <p className="fr-intro">{home[lang].summary}</p>
          <p className="fr-context">{home[lang].body}</p>
          <div className="fr-links">
            <a className="btn" href={root + 'contact/'}>
              {t('Start a project', 'Parler d’un projet')}
            </a>
            <a className="text-link" href="#pricing">
              {t('Explore pricing', 'Voir les tarifs')}
            </a>
          </div>
        </div>
        <div className="fr-figure">
          <Pic
            name={map[slide][2]}
            alt={t(
              'Concept for an integrated admissions service',
              'Concept pour un service des admissions intégré',
            )}
            priority
          />
          <div className="fr-controls">
            <div aria-live="polite">
              <span>
                {t('Concept', 'Concept')} · {map[slide][0]}
              </span>
              <strong>{map[slide][1]}</strong>
            </div>
            <div>
              <button
                aria-label={t('Previous view', 'Vue précédente')}
                onClick={() => setSlide((slide + 3) % 4)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label={t('Next view', 'Vue suivante')}
                onClick={() => setSlide((slide + 1) % 4)}
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="fr-band">
        <div className="wrap">
          {services.map(({ id, published }, i) => {
            const Icon = [DraftingCompass, Laptop, Armchair][i] || PanelsTopLeft
            return (
              <a href={root + 'services/' + id + '/'} key={id}>
                <Icon strokeWidth={1.4} />
                {published![lang].title}
              </a>
            )
          })}
        </div>
      </section>
      <section id="story" className="wrap fr-section fr-story">
        <div>
          <p className="eyebrow">{story[lang].title}</p>
          <h2>{story[lang].summary}</h2>
        </div>
        <div>
          {story[lang].body.split('\n\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <a className="text-link" href={root + 'about/'}>
            {t('About Elcomware', 'À propos d’Elcomware')}
          </a>
        </div>
      </section>
      <section className="fr-tint" id="services">
        <div className="wrap fr-section">
          <p className="eyebrow">{t('What we build', 'Nos savoir-faire')}</p>
          <h2>{t('Three ways to improve a working day.', 'Trois façons de faciliter le quotidien.')}</h2>
          <div className="fr-grid">
            {services.map(({ id, published: p }, i) => (
              <article key={id}>
                <Pic name={p!.image} />
                <h3>{p![lang].title}</h3>
                <p>{p![lang].summary}</p>
                <a className="text-link" href={root + 'services/' + id + '/'}>
                  {t('Explore', 'Découvrir')} {labels[i].toLowerCase()}
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section id="process" className="wrap fr-section fr-process">
        <div>
          <p className="eyebrow">{t('How we work', 'Notre méthode')}</p>
          <h2>{t('From listening to handover.', 'De l’écoute à la prise en main.')}</h2>
          {stages.map(([name, heading, info, outcome], i) => (
            <div className="fr-step" key={name}>
              <button onClick={() => setPhase(i)} aria-expanded={i === phase}>
                <span>{name}</span>
                {i === phase ? <Minus /> : <Plus />}
              </button>
              {i === phase && (
                <div>
                  <strong>{heading}</strong>
                  <p>{info}</p>
                  <p>
                    <b>{t('What you receive', 'Livrables')}</b> · {outcome}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
        <Pic name={stages[phase][4]} />
      </section>
      {!!work.length && (
        <section className="fr-night" id="work">
          <div className="wrap fr-section">
            <p className="eyebrow">{t('Selected concepts', 'Sélection de concepts')}</p>
            <div className="fr-line">
              <h2>{t('See how the pieces fit.', 'Des solutions qui se complètent.')}</h2>
              <a href={root + 'work/'} className="text-link">
                {t('View all work', 'Tous les projets')}
              </a>
            </div>
            <div className="fr-grid">
              {work.map(({ id, published: p }) => (
                <article key={id}>
                  <button onClick={() => open(id)}>
                    <Pic name={p!.image} />
                    <span>{p![lang].title}</span>
                  </button>
                  <p>{p![lang].summary}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
      {!!offers.length && (
        <section className="fr-section wrap" id="pricing">
          <p className="eyebrow">{t('Offers & pricing', 'Offres et tarifs')}</p>
          <h2>{t('What does your team need?', 'Quels sont vos besoins ?')}</h2>
          <p className="fr-note">
            {t(
              'Choose a starting point or combine services. These example prices in FCFA are for planning. A written quote follows discovery.',
              'Sélectionnez une ou plusieurs offres. Ces tarifs en FCFA sont des exemples pour le prototype. Le devis écrit suit la découverte.',
            )}
          </p>
          <div className="fr-offers">
            {offers.map(({ id, published: p }) => (
              <button
                key={id}
                aria-pressed={selected.includes(id)}
                onClick={() =>
                  setSelected((prev) =>
                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                  )
                }
              >
                <div>
                  <strong>{p![lang].title}</strong>
                  <p>{p![lang].summary}</p>
                </div>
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
                <div>
                  <small>{t('From', 'À partir de')}</small>
                  <b>{money(p!.price)}</b>
                </div>
                <span>{selected.includes(id) ? <Check /> : <Plus />}</span>
              </button>
            ))}
          </div>
          <div className="fr-line fr-total">
            <div role="status">
              {chosen.length ? (
                <>
                  <span>{t('Indicative total', 'Total indicatif')} · </span>
                  <strong>{money(plan)}</strong>
                </>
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
                  ? brief(chosen.length === 1 ? chosen[0].published!.service : 'unsure') +
                    '&offers=' +
                    encodeURIComponent(chosen.map((x) => x.id).join(','))
                  : root + 'contact/'
              }
            >
              {chosen.length
                ? t('Prepare my brief', 'Préparer ma demande')
                : t('Request a quote', 'Demander un devis')}
            </a>
          </div>
        </section>
      )}
      {!!notes.length && (
        <section className="fr-tint" id="journal">
          <div className="wrap fr-section">
            <p className="eyebrow">{t('Studio journal', 'Journal du studio')}</p>
            <div className="fr-line">
              <h2>{t('Ideas for your next project.', 'Pour votre prochain projet.')}</h2>
              <a href={root + 'insights/'} className="text-link">
                {t('All articles', 'Tous les articles')}
              </a>
            </div>
            {notes.map(({ id, published: p }) => (
              <button key={id} className="fr-article" onClick={() => open(id)}>
                <Pic name={p!.image} />
                <strong>{p![lang].title}</strong>
                <p>{p![lang].summary}</p>
                <Plus />
              </button>
            ))}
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
                  {t('Example price', 'Tarif indicatif')} · {money(opened.published.price)}
                </p>
              )}
              <a className="btn" href={brief(opened.published.service)}>
                {t('Discuss a project', 'Parler d’un projet')}
              </a>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}
