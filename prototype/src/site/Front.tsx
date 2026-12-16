import React, { useEffect, useRef, useState } from 'react'
import {
  PanelsTopLeft,
  Layers,
  ScanLine,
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
      t('Design & engineering studio', 'Design et ingénierie'),
      home[lang].summary,
      home.image,
      t('The studio', 'Le studio'),
    ],
    [
      t('Brand & identity', 'Identité visuelle'),
      t(
        'From a visitor’s first letter to the sign above the door, give your institution a voice people recognise.',
        'Du premier courrier à la signalétique, donnez à votre institution une identité reconnaissable.',
      ),
      'kit',
      t('Brand systems', 'Identités'),
    ],
    [
      t('Software & digital workflows', 'Logiciels et processus'),
      t(
        'Carry one request from the first message to the final approval, without asking people to enter the same details twice.',
        'Du premier message à la validation, chaque demande avance sans double saisie.',
      ),
      'console',
      t('Digital tools', 'Outils numériques'),
    ],
    [
      t('Ergonomic hardware & spaces', 'Équipements et espaces'),
      t(
        'Design the counter, seating and equipment around the different people who use them throughout the day.',
        'Adaptez le mobilier et les équipements aux différentes personnes qui les utilisent au quotidien.',
      ),
      'environment',
      t('Workspaces', 'Espaces'),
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
      setFocus(location.hash.startsWith('#item-') ? location.hash.slice(6) : '')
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
  const labels = [t('Brand systems', 'Identité'), t('Software', 'Logiciels'), t('Workspaces', 'Espaces')]
  const [discipline, setDiscipline] = useState(0)
  const selectedService = services[discipline] || services[0]
  const featureImage = (image: string) =>
    image === 'identity' ? 'kit' : image === 'technology' ? 'console' : image
  const headlines = [
    home[lang].title,
    t('An identity that belongs.', 'Une identité singulière.'),
    t('One connected workflow.', 'Un parcours fluide.'),
    t('Space for everyone.', 'Un espace accessible.'),
  ]
  const headline = headlines[slide]
  const heroText = headline.trim().split(/\s+/),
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
                href={slide ? root + 'services/' + services[slide - 1]?.id + '/' : '#work'}
              >
                {slide ? t('Explore service', 'Le service') : t('Explore our work', 'Nos projets')}
              </a>
            </div>
          </div>
          <div className="fr-controls">
            <div className="fr-pager">
              <span>0{slide + 1}</span>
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
              <span>04</span>
            </div>
            <div className="fr-switch">
              <span>{map[slide][3]}</span>
              <button
                aria-label={t('Previous view', 'Vue précédente')}
                onClick={() => setSlide((slide + 3) % 4)}
              >
                <ChevronLeft size={19} />
              </button>
              <button
                aria-label={t('Next view', 'Vue suivante')}
                onClick={() => setSlide((slide + 1) % 4)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          </div>
        </div>
      </section>
      <nav className="fr-band" aria-label={t('Service areas', 'Domaines')}>
        <div className="wrap">
          {services.map(({ id, published }, i) => {
            const Icon = [DraftingCompass, Laptop, Armchair][i] || PanelsTopLeft
            return (
              <a key={id} href={root + 'services/' + id + '/'}>
                <Icon strokeWidth={1.2} />
                <span>{published![lang].title}</span>
              </a>
            )
          })}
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
            name="school"
            alt={t('School admissions desk concept', 'Concept de bureau des admissions')}
          />
          <figcaption>
            <ScanLine size={19} />
            <div>
              <strong>{t('A school admissions desk', 'Le bureau des admissions')}</strong>
              <p>{home[lang].body}</p>
            </div>
          </figcaption>
        </figure>
      </section>
      <section className="fr-tint" id="services">
        <div className="wrap fr-section">
          <p className="eyebrow">{t('What we build', 'Nos savoir-faire')}</p>
          <div className="fr-line">
            <h2>{t('One brief. Three disciplines.', 'Un projet. Trois métiers.')}</h2>
            <a className="text-link" href={root + 'services/'}>
              {t('All services', 'Tous nos services')}
            </a>
          </div>
          <div className="fr-disciplines">
            {selectedService?.published && (
              <figure key={selectedService.id}>
                <Pic name={featureImage(selectedService.published.image)} />
              </figure>
            )}
            <div>
              {services.map(({ id, published: p }, i) => {
                const Icon = [Layers, PanelsTopLeft, Armchair][i] || Layers
                const offer = offers.find((e) => e.published?.service === id)?.published
                return (
                  <article key={id} className={selectedService?.id === id ? 'chosen' : ''}>
                    <h3>
                      <button
                        aria-expanded={selectedService?.id === id}
                        onClick={() => setDiscipline(i)}
                      >
                        <Icon strokeWidth={1.3} />
                        {p![lang].title}
                        {selectedService?.id === id ? <Minus /> : <Plus />}
                      </button>
                    </h3>
                    <div className="fr-explanation">
                      <p>{p![lang].summary}</p>
                      {offer && (
                        <p className="fr-cost">
                          {offer[lang].title} · {t('Example from ', 'Exemple dès ')}
                          {money(offer.price)}
                        </p>
                      )}
                      <a className="text-link" href={root + 'services/' + id + '/'}>
                        {t('Explore', 'Découvrir')} {labels[i].toLowerCase()}
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      {!!offers.length && (
        <section className="fr-section wrap" id="pricing">
          <p className="eyebrow">{t('Offers & pricing', 'Offres et tarifs')}</p>
          <h2>{t('Plan your project.', 'Préparez votre projet.')}</h2>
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
              <h2>{t('Projects in context.', 'Projets en contexte.')}</h2>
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
      {!!notes.length && (
        <section className="fr-tint" id="journal">
          <div className="wrap fr-section">
            <p className="eyebrow">{t('Studio journal', 'Journal du studio')}</p>
            <div className="fr-line">
              <h2>{t('From the studio.', 'Échos du studio.')}</h2>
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
