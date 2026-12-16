import { editorial } from '../data/editorial.ts'
import type { Entry, Service, Copy, Content } from './model.ts'
export type PublicEntry = Pick<Entry, 'id' | 'kind' | 'published' | 'updated'>
export const entries: PublicEntry[] = []
function add(
  id: string,
  kind: Entry['kind'],
  en: Copy,
  fr: Copy,
  image: string,
  service: Service = 'unsure',
  price = 0,
) {
  const published: Content = { en, fr, image, service, price }
  entries.push({ id, kind, published, updated: '2026-12-16T10:00:00Z' })
}
add(
  'home',
  'home',
  {
    title: 'Work should fit people.',
    summary:
      'We design brand identities, digital tools and physical spaces around the people who use them.',
    body: 'From a school’s first admissions letter to the software and desk behind it, we design your identity, digital tools and physical spaces together.',
  },
  {
    title: 'Le travail à votre mesure.',
    summary:
      'Nous concevons des identités, des outils numériques et des espaces adaptés à celles et ceux qui les utilisent.',
    body: 'De la première lettre d’admission au logiciel et au bureau d’accueil, nous concevons ensemble votre identité, vos outils numériques et vos espaces.',
  },
  'atelier',
)
add(
  'story',
  'story',
  {
    title: 'Why Elcomware exists',
    summary: 'A new system can still leave a team doing the same work twice.',
    body: 'A family fills in an application online. At reception, someone types the same details into a spreadsheet, prints a form and walks across the room for a signature. Each tool works. The people using them carry the extra work.\n\nElcomware is a design and technology company based in Togo. We start where the work happens. We ask who uses each tool, how old they are, what feels uncomfortable and what the institution can afford to maintain.\n\nWhether you are opening a new institution or improving an existing one, we build around your people and the identity you want them to recognise.',
  },
  {
    title: 'La raison d’être d’Elcomware',
    summary: 'Un nouveau logiciel peut laisser une équipe faire deux fois le même travail.',
    body: 'Une famille remplit une demande en ligne. À l’accueil, une personne recopie les données dans un tableau, imprime un formulaire et traverse le bureau pour une signature. Chaque outil fonctionne. C’est l’équipe qui supporte la double saisie.\n\nElcomware est une entreprise de design et de technologie basée au Togo. Nous observons le travail sur place. Qui utilise chaque outil ? Quel âge ont les utilisateurs ? Qu’est-ce qui les gêne et quel budget pouvez-vous consacrer à l’entretien ?\n\nPour une nouvelle institution comme pour une structure existante, nous concevons les solutions autour de vos équipes et de votre identité.',
  },
  'studio',
)
for (const [i, s] of editorial.en.services.entries()) {
  const copy = (l: 'en' | 'fr') => {
    const x = editorial[l].services[i]
    return { title: x.title, summary: x.intro, body: x.problem + '\n\n' + x.handover }
  }
  add(s.id, 'service', copy('en'), copy('fr'), s.id, s.id)
}
add(
  'offer-identity',
  'offer',
  {
    title: 'Identity starter kit',
    summary: 'For a team opening its doors or refreshing its image.',
    body: 'Logo variations and colours\nLetterhead and presentation template\nPractical brand guide and handover',
  },
  {
    title: 'Kit d’identité',
    summary: 'Pour une équipe qui débute ou revoit son image.',
    body: 'Déclinaisons du logo et couleurs\nPapier à en-tête et présentation\nGuide pratique et prise en main',
  },
  'identity',
  'identity',
  350000,
)
add(
  'offer-technology',
  'offer',
  {
    title: 'Website & enquiry flow',
    summary: 'For a team moving requests out of scattered inboxes.',
    body: 'Five editable website pages\nEnquiry form and tracking board\nEditor training and handover',
  },
  {
    title: 'Site et suivi des demandes',
    summary: 'Pour centraliser les demandes de votre équipe.',
    body: 'Cinq pages modifiables\nFormulaire et suivi des demandes\nFormation et prise en main',
  },
  'technology',
  'technology',
  850000,
)
add(
  'offer-environment',
  'offer',
  {
    title: 'Workspace assessment',
    summary: 'For a shared office, reception or learning space.',
    body: 'One room assessment\nLayout and equipment shortlist\nInstallation plan, excluding purchases',
  },
  {
    title: 'Diagnostic des espaces',
    summary: 'Pour un bureau partagé, un accueil ou une salle de classe.',
    body: 'Étude d’une pièce\nPlan et sélection d’équipements\nPlan d’installation, hors achats',
  },
  'environment',
  'environment',
  150000,
)
for (const [i, w] of editorial.en.work.entries()) {
  const copy = (l: 'en' | 'fr') => {
    const x = editorial[l].work[i]
    return { title: x.title, summary: x.intro, body: [x.challenge, x.approach, x.test].join('\n\n') }
  }
  add(w.id, 'work', copy('en'), copy('fr'), w.id === 'school' ? 'school' : w.service, w.service)
}
for (const [i, w] of editorial.en.insights.entries()) {
  const copy = (l: 'en' | 'fr') => {
    const x = editorial[l].insights[i]
    return {
      title: x.title,
      summary: x.intro,
      body: x.sections.map((y) => y.heading + '\n' + y.body).join('\n\n'),
    }
  }
  const service = editorial.en.services[i].id
  add(w.id, 'article', copy('en'), copy('fr'), service, service)
}
