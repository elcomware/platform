import { offerScope } from '../site/offerScope.ts'
import { editorial } from '../data/editorial.ts'
import type { Entry, Service, Copy, Content } from './model.ts'
export type PublicEntry = Pick<Entry, 'id' | 'kind' | 'published' | 'updated'>
export const entries: PublicEntry[] = []
const entryIcons: Record<string, string> = {
  home: 'home',
  story: 'people',
  identity: 'compass',
  technology: 'layers',
  environment: 'rocket',
  'offer-purpose': 'target',
  'offer-voice': 'messages',
  'offer-identity': 'palette',
  'offer-technology': 'monitor',
  'offer-software': 'code',
  'offer-spaces': 'armchair',
  'offer-launch': 'cloud',
  'offer-environment': 'wrench',
  'offer-training': 'graduation',
  school: 'palette',
  library: 'monitor',
  ngo: 'code',
  reception: 'armchair',
  'brand-guide': 'book',
  handoffs: 'messages',
  'shared-desk': 'armchair',
}
function add(
  id: string,
  kind: Entry['kind'],
  en: Copy,
  fr: Copy,
  image: string,
  service: Service = 'unsure',
  price = 0,
) {
  const published: Content = { en, fr, image, service, price, icon: entryIcons[id] }
  if (kind === 'offer' && Object.hasOwn(offerScope, id)) {
    const scope = offerScope[id]
    for (const [index, lang] of (['en', 'fr'] as const).entries()) {
      published[lang] = {
        ...published[lang],
        before: scope.before[index],
        deliverables: scope.deliverables[index],
        after: scope.after[index],
      }
    }
  }
  if (kind === 'work' && service !== 'unsure')
    published.category = id === 'library' ? 'website' : service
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
  'school',
)
for (const [i, s] of editorial.en.services.entries()) {
  const copy = (l: 'en' | 'fr') => {
    const x = editorial[l].services[i]
    return {
      title: x.title,
      summary: x.intro,
      body: [x.problem, x.deliverables.map((line) => '- ' + line).join('\n'), x.handover].join('\n\n'),
    }
  }
  add(s.id, 'service', copy('en'), copy('fr'), ['kit', 'console', 'environment'][i], s.id)
}
add(
  'offer-purpose',
  'offer',
  {
    title: 'Purpose & positioning',
    summary: 'Bring your leadership and frontline teams together around a clear reason for the work.',
    body: 'One facilitated discovery workshop\nA map of the people you serve and their needs\nA one-page purpose and positioning statement',
  },
  {
    title: 'Mission et positionnement',
    summary: 'Réunissez la direction et les équipes de terrain autour d’une mission commune.',
    body: 'Un atelier de découverte animé\nUne cartographie des publics et de leurs besoins\nUne page sur votre raison d’être et votre positionnement',
  },
  'studio',
  'identity',
  180000,
)
add(
  'offer-voice',
  'offer',
  {
    title: 'Naming & messaging',
    summary: 'Find the words to introduce your organisation and explain what each service does.',
    body: 'Review of your current names and messages\nA short introduction and three service descriptions\nTone of voice guide with examples',
  },
  {
    title: 'Nom et messages',
    summary: 'Trouvez les mots pour présenter votre organisation et expliquer chaque service.',
    body: 'Revue de vos noms et messages actuels\nUne présentation courte et trois fiches de service\nUn guide de ton avec exemples',
  },
  'identity',
  'identity',
  225000,
)
add(
  'offer-identity',
  'offer',
  {
    title: 'Visual identity',
    summary: 'Make your organisation recognisable in print, on screen and in everyday correspondence.',
    body: 'Logo variations and a colour palette\nType, photography and layout guidelines\nEditable letterhead and presentation templates',
  },
  {
    title: 'Identité visuelle',
    summary: 'Rendez votre organisation reconnaissable sur papier, à l’écran et dans vos courriers.',
    body: 'Déclinaisons du logo et palette de couleurs\nGuide des polices, photos et mises en page\nModèles de courrier et de présentation modifiables',
  },
  'kit',
  'identity',
  350000,
)
add(
  'offer-technology',
  'offer',
  {
    title: 'Websites',
    summary: 'Help people find what they need, make an enquiry and reach the right colleague.',
    body: 'Five responsive pages with an editor\nEnquiry form and tracking board\nTesting on mobile and desktop',
  },
  {
    title: 'Sites web',
    summary: 'Aidez vos visiteurs à trouver la bonne information et à joindre la bonne personne.',
    body: 'Cinq pages adaptatives avec éditeur\nFormulaire de demande et tableau de suivi\nTests sur téléphone et ordinateur',
  },
  'technology',
  'technology',
  850000,
)
add(
  'offer-software',
  'offer',
  {
    title: 'Software & workflows',
    summary: 'Turn a repeated manual process into a shared application with clear responsibilities.',
    body: 'One workflow from intake to approval\nRole-based views and a progress dashboard\nA working pilot with test records',
  },
  {
    title: 'Logiciels et processus',
    summary:
      'Transformez une tâche manuelle récurrente en application partagée aux responsabilités claires.',
    body: 'Un circuit du dépôt à la validation\nVues par rôle et tableau de suivi\nUn pilote fonctionnel avec des dossiers fictifs',
  },
  'console',
  'technology',
  1250000,
)
add(
  'offer-spaces',
  'offer',
  {
    title: 'Ergonomic spaces',
    summary: 'Design a reception desk, classroom or office around the people who share it.',
    body: 'One room assessment and measured layout\nFurniture and equipment shortlist\nFull-scale layout trial, excluding purchases',
  },
  {
    title: 'Espaces ergonomiques',
    summary: 'Concevez un accueil, une salle de classe ou un bureau adapté à ses utilisateurs.',
    body: 'Diagnostic et plan coté d’une pièce\nSélection de mobilier et de matériel\nEssai à taille réelle, hors achats',
  },
  'environment',
  'technology',
  250000,
)
add(
  'offer-launch',
  'offer',
  {
    title: 'Launch & migration',
    summary:
      'Move an existing site or application into service without losing track of important records.',
    body: 'Backup and test migration for one site\nLaunch checklist and rollback procedure\nAccess and data checks after launch',
  },
  {
    title: 'Mise en ligne et migration',
    summary: 'Mettez un site ou une application en service en gardant la trace de vos dossiers.',
    body: 'Sauvegarde et migration test d’un site\nListe de contrôle et procédure de retour arrière\nVérification des accès et données après lancement',
  },
  'technology',
  'environment',
  300000,
)
add(
  'offer-environment',
  'offer',
  {
    title: 'Installation & fit-out',
    summary: 'Set up an approved room layout and check it with each person who works there.',
    body: 'Installation of one workstation with client-supplied equipment\nCable management and personal adjustments\nOn-site checks and a signed equipment record',
  },
  {
    title: 'Installation et aménagement',
    summary: 'Réalisez un aménagement validé et vérifiez-le avec chaque personne qui y travaille.',
    body: 'Installation d’un poste avec le matériel fourni par le client\nGestion des câbles et réglages personnalisés\nContrôles sur place et inventaire signé',
  },
  'environment',
  'environment',
  150000,
)
add(
  'offer-training',
  'offer',
  {
    title: 'Training & support',
    summary: 'Give colleagues a chance to practise the work and get help after handover.',
    body: 'One practical team training session\nAn illustrated guide to routine tasks\nTwo weeks of follow-up support',
  },
  {
    title: 'Formation et assistance',
    summary: 'Permettez à chacun de s’exercer et de poser ses questions après la passation.',
    body: 'Une séance pratique en équipe\nUn guide illustré des tâches courantes\nDeux semaines d’assistance après la formation',
  },
  'school',
  'environment',
  120000,
)
for (const [i, w] of editorial.en.work.entries()) {
  const copy = (l: 'en' | 'fr') => {
    const x = editorial[l].work[i]
    return {
      title: x.title,
      summary: x.intro,
      body: [x.challenge, x.approach, x.details.map((line) => '- ' + line).join('\n'), x.test].join(
        '\n\n',
      ),
    }
  }
  add(
    w.id,
    'work',
    copy('en'),
    copy('fr'),
    ({ school: 'school', library: 'identity', ngo: 'console', reception: 'environment' } as const)[w.id],
    w.service,
  )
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
