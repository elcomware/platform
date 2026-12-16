export type ServiceId = 'identity' | 'technology' | 'environment'

export interface Service {
  id: ServiceId
  title: string
  intro: string
  problem: string
  deliverables: [string, string, string]
  handover: string
}

export interface Work {
  id: 'school' | 'ngo' | 'reception'
  service: ServiceId
  title: string
  sector: string
  intro: string
  challenge: string
  approach: string
  details: [string, string, string]
  test: string
}

export interface Insight {
  id: 'brand-guide' | 'handoffs' | 'shared-desk'
  title: string
  intro: string
  sections: { heading: string; body: string }[]
}

interface Collection {
  services: Service[]
  work: Work[]
  insights: Insight[]
}

export const editorial = {
  en: {
    services: [
      {
        id: 'identity',
        title: 'Brand & identity systems',
        intro:
          'Give every team a consistent way to represent your institution, from the first email to the annual report.',
        problem:
          'When staff start each publication from an old file, logos drift, dates linger and even a routine update needs a designer. We start with the documents your team uses most.',
        deliverables: [
          'A visual identity with logo variations for print, screens and small spaces',
          'Editable templates for letters, presentations and publications',
          'A practical guide to typography, colour, imagery and layout',
        ],
        handover:
          'Your team creates a real document with us, then takes away the templates, source files and a guide to keeping them current.',
      },
      {
        id: 'technology',
        title: 'Software & digital workflows',
        intro:
          'Connect what visitors do on your website with the decisions your team makes behind the scenes.',
        problem:
          'An enquiry may pass through an inbox, a spreadsheet and a colleague’s phone before someone can act. We follow one request from start to finish and identify where the work stalls.',
        deliverables: [
          'A website or application shaped around the tasks people need to complete',
          'Forms, review queues and permissions for each role',
          'Connections to the tools your team already uses',
        ],
        handover:
          'Staff run through everyday tasks and exceptions in a test environment. Administrators receive the code, setup notes and a maintenance plan.',
      },
      {
        id: 'environment',
        title: 'Ergonomic hardware & spaces',
        intro:
          'Choose furniture, equipment and layouts around the people who share a space and the tasks they perform.',
        problem:
          'A counter that works well for one person may leave the next reaching for the printer or turning away from visitors. We observe the work across shifts before drawing a layout.',
        deliverables: [
          'A measured layout showing movement, access and sightlines',
          'Equipment and furniture options matched to users and budget',
          'An installation plan covering power, cabling and setup',
        ],
        handover:
          'We check the installation with the people who use it and leave a short guide to adjustments, equipment care and support.',
      },
    ],
    work: [
      {
        id: 'school',
        service: 'identity',
        title: 'A school admissions kit',
        sector: 'Education',
        intro:
          'A bilingual concept that gives families the same clear next step on a phone, in a printed pack or at the school office.',
        challenge:
          'The admissions team needs to update dates and document requirements each term. Families may receive a forwarded screenshot long after the original letter was sent.',
        approach:
          'Use a common heading for the school year and entry level. Put the deadline, documents and admissions contact in the same order across every format.',
        details: [
          'An English and French checklist that fits on one printed page',
          'A mobile invitation with the school year and deadline visible together',
          'An editable letter with a dedicated field for the next appointment',
        ],
        test: 'Ask a parent to identify the deadline and the documents to bring, then ask a staff member to prepare the next term’s pack without design help.',
      },
      {
        id: 'ngo',
        service: 'technology',
        title: 'From application to review',
        sector: 'Nonprofits',
        intro:
          'A proposed application portal for an NGO that runs calls for grants in English and French.',
        challenge:
          'Applicants need to know their files arrived. A small programme team needs to see which submissions still require a reviewer, without circulating attachments by email.',
        approach:
          'Give each application a reference and a clear status. Separate completeness checks from assessment so reviewers only see submissions assigned to them.',
        details: [
          'A short eligibility check before applicants prepare supporting files',
          'A submission receipt with a reference and the next expected update',
          'A staff queue for incomplete, unassigned and reviewed applications',
        ],
        test: 'Use fictional applications to test a missing file, an interrupted upload and a reviewer reassignment. Check that the former reviewer loses access.',
      },
      {
        id: 'reception',
        service: 'environment',
        title: 'One counter, two shifts',
        sector: 'Visitor services',
        intro:
          'A reception desk concept for a shared team that needs to greet visitors, check appointments and handle documents.',
        challenge:
          'Staff change shifts at the same desk. A wide monitor can block eye contact, and the next visitor in line may see a private document on the counter.',
        approach:
          'Mark out the counter at full scale. Separate the visitor writing surface from the staff work area and test the position of each device before purchase.',
        details: [
          'A visitor writing surface with a clear approach for seated users',
          'An adjustable screen positioned away from the queue',
          'A shared printer and document tray within reach of both shifts',
        ],
        test: 'Invite staff from each shift and a seated visitor to rehearse a check-in. Observe where people reach, turn or lose sight of each other.',
      },
    ],
    insights: [
      {
        id: 'brand-guide',
        title: 'Can your team use the brand guide?',
        intro:
          'A routine letter can tell you whether the identity system works on an ordinary working day.',
        sections: [
          {
            heading: 'Start with the last letter sent',
            body: 'Find a notice that went to families, donors or partners. Ask the author where they found the template and how they knew it was current. The answer tells you where to put the master file.',
          },
          {
            heading: 'Change the difficult parts',
            body: 'Try a longer recipient name, a French subject line and a second page. Watch the spacing around the logo and signature. Build a second layout into the template if staff regularly have to shrink the text.',
          },
          {
            heading: 'Hand it to a colleague',
            body: 'Ask someone outside communications to prepare a fresh notice and export a PDF. Write down the first question they ask. Add that answer beside the template, then repeat the exercise.',
          },
        ],
      },
      {
        id: 'handoffs',
        title: 'Where does an enquiry get stuck?',
        intro: 'Follow a single request through your team before choosing what to automate.',
        sections: [
          {
            heading: 'Trace the route',
            body: 'Pick a recent enquiry and remove identifying details. On one sheet, record when it arrived, who saw it, where they entered the details and when the sender received a useful reply.',
          },
          {
            heading: 'Look for waiting time',
            body: 'Circle the points where the request sat untouched. If a shared inbox leaves everyone assuming a colleague has replied, give each enquiry a named owner and a next action.',
          },
          {
            heading: 'Test a day of absence',
            body: 'Imagine the owner is away tomorrow. Can a colleague find the last message and see what was promised? Try a handover with a sample request before automating reminders.',
          },
        ],
      },
      {
        id: 'shared-desk',
        title: 'Try the desk before you buy it',
        intro:
          'Masking tape, a spare table and a few minutes with each shift can reveal problems a floor plan misses.',
        sections: [
          {
            heading: 'Mark out the footprint',
            body: 'Use tape to mark the proposed furniture on the floor. Include the space taken by an open drawer, a chair pulled back and a visitor waiting with a bag.',
          },
          {
            heading: 'Rehearse a real task',
            body: 'Place the screen, keyboard and a box the size of the printer on the table. Ask each person to greet a visitor, check a booking and pass over a document. Note every awkward turn.',
          },
          {
            heading: 'Change one thing and repeat',
            body: 'Move the printer or change the screen position and run the same task again. Record the preferred arrangement and the adjustments each shift needs. Use those notes when comparing supplier quotes.',
          },
        ],
      },
    ],
  },
  fr: {
    services: [
      {
        id: 'identity',
        title: 'Marque et identité visuelle',
        intro:
          'Donnez à vos équipes des repères communs pour représenter votre institution, du premier courriel au rapport annuel.',
        problem:
          'Quand chaque publication repart d’un ancien fichier, les logos changent de place et les dates périmées passent inaperçues. Nous commençons par les documents que vos équipes utilisent le plus.',
        deliverables: [
          'Une identité visuelle et des déclinaisons du logo pour le papier, les écrans et les petits formats',
          'Des modèles modifiables de courriers, de présentations et de publications',
          'Un guide pratique des polices, des couleurs, des images et de la mise en page',
        ],
        handover:
          'Votre équipe réalise un document avec nous. Elle repart avec les modèles, les fichiers sources et un guide de mise à jour.',
      },
      {
        id: 'technology',
        title: 'Logiciels et processus numériques',
        intro:
          'Reliez les démarches de vos visiteurs sur le site aux décisions que prennent vos équipes en interne.',
        problem:
          'Une demande passe parfois par une messagerie, un tableur et le téléphone d’un collègue avant d’être traitée. Nous suivons son parcours pour repérer les étapes où elle reste en attente.',
        deliverables: [
          'Un site ou une application conçu autour des tâches à accomplir',
          'Des formulaires, des listes de dossiers et des droits d’accès adaptés à chaque rôle',
          'Des connexions aux outils que votre équipe utilise déjà',
        ],
        handover:
          'Le personnel s’exerce sur des cas courants et des situations inhabituelles dans un environnement de test. Les administrateurs reçoivent le code, les consignes de configuration et un plan de maintenance.',
      },
      {
        id: 'environment',
        title: 'Équipements et espaces ergonomiques',
        intro:
          'Choisissez le mobilier, les équipements et l’aménagement en fonction des personnes qui partagent les lieux et de leurs activités.',
        problem:
          'Un comptoir adapté à une personne peut obliger sa collègue à se pencher vers l’imprimante ou à tourner le dos aux visiteurs. Nous observons les équipes à différents moments de la journée avant de dessiner le plan.',
        deliverables: [
          'Un plan coté précisant les circulations, les accès et les champs de vision',
          'Une sélection de matériel et de mobilier adaptée aux utilisateurs et au budget',
          'Un plan d’installation couvrant l’alimentation électrique, le câblage et les réglages',
        ],
        handover:
          'Nous vérifions l’installation avec les utilisateurs et leur remettons un guide des réglages, de l’entretien et des contacts utiles.',
      },
    ],
    work: [
      {
        id: 'school',
        service: 'identity',
        title: 'Un dossier d’admission scolaire',
        sector: 'Éducation',
        intro:
          'Un projet de supports bilingues pour guider les familles sur téléphone, sur papier et au secrétariat de l’école.',
        challenge:
          'Le service des admissions actualise régulièrement les dates et les pièces à fournir. Une capture d’écran peut encore circuler entre parents des semaines après l’envoi du courrier.',
        approach:
          'Faire figurer l’année scolaire et la classe demandée dans un en-tête commun. Présenter la date limite, les pièces à fournir et le contact dans le même ordre sur chaque support.',
        details: [
          'Une liste des pièces à fournir en français et en anglais, sur une page par langue',
          'Une invitation lisible sur téléphone qui présente ensemble l’année scolaire et la date limite',
          'Un courrier modifiable avec un emplacement pour le prochain rendez-vous',
        ],
        test: 'Demander à un parent de retrouver la date limite et les pièces à apporter, puis à un membre du personnel de préparer le prochain dossier sans aide graphique.',
      },
      {
        id: 'ngo',
        service: 'technology',
        title: 'Du dépôt à l’évaluation',
        sector: 'ONG',
        intro:
          'Un projet de portail pour une ONG qui lance des appels à projets en français et en anglais.',
        challenge:
          'Les candidats veulent savoir si leurs fichiers sont arrivés. L’équipe doit repérer les dossiers en attente d’attribution tout en évitant de faire circuler les pièces jointes par courriel.',
        approach:
          'Attribuer une référence et un statut à chaque dossier. Distinguer la vérification des pièces de l’évaluation et limiter l’accès de chaque évaluateur aux dossiers qui lui sont confiés.',
        details: [
          'Une vérification rapide des critères d’éligibilité avant la préparation des pièces',
          'Un accusé de réception indiquant la référence et la date prévue des prochaines nouvelles',
          'Une vue des dossiers incomplets, à attribuer ou déjà évalués',
        ],
        test: 'Simuler une pièce manquante, un envoi interrompu et un changement d’évaluateur avec des dossiers fictifs. Vérifier que le premier évaluateur perd son accès.',
      },
      {
        id: 'reception',
        service: 'environment',
        title: 'Un comptoir pour deux équipes',
        sector: 'Accueil du public',
        intro:
          'Un projet de poste d’accueil partagé pour recevoir les visiteurs, vérifier les rendez-vous et échanger des documents.',
        challenge:
          'Deux équipes se relaient au même poste. Un grand écran peut masquer le visage du visiteur et les personnes dans la file risquent de voir un document confidentiel posé sur le comptoir.',
        approach:
          'Reproduire le comptoir à taille réelle. Séparer la surface où le visiteur écrit du plan de travail du personnel et tester la place de chaque appareil avant l’achat.',
        details: [
          'Une tablette où une personne assise peut s’installer pour écrire',
          'Un écran réglable orienté à l’abri des regards dans la file',
          'Une imprimante et un bac à documents à portée de main pour les deux équipes',
        ],
        test: 'Simuler un accueil avec les deux équipes et une personne assise. Observer les gestes qui obligent à se pencher, à se tourner ou à perdre le contact visuel.',
      },
    ],
    insights: [
      {
        id: 'brand-guide',
        title: 'Votre charte graphique sert-elle au quotidien ?',
        intro:
          'Un simple courrier permet de vérifier si vos équipes peuvent appliquer la charte dans leur travail courant.',
        sections: [
          {
            heading: 'Reprenez le dernier courrier envoyé',
            body: 'Choisissez une note destinée aux familles, aux donateurs ou aux partenaires. Demandez à la personne qui l’a rédigée où elle a trouvé le modèle et comment elle a vérifié sa version. Sa réponse vous aidera à choisir où ranger le fichier de référence.',
          },
          {
            heading: 'Testez les cas difficiles',
            body: 'Essayez un nom plus long, un objet sur deux lignes et une deuxième page. Observez les espaces autour du logo et de la signature. Si le personnel réduit souvent la taille du texte, prévoyez une seconde mise en page.',
          },
          {
            heading: 'Confiez le modèle à un collègue',
            body: 'Demandez à une personne extérieure au service communication de créer une note et de l’exporter en PDF. Relevez sa première question. Placez la réponse à côté du modèle et recommencez le test.',
          },
        ],
      },
      {
        id: 'handoffs',
        title: 'Où les demandes restent-elles en attente ?',
        intro:
          'Avant de choisir les tâches à automatiser, suivez le parcours d’une demande au sein de votre équipe.',
        sections: [
          {
            heading: 'Retracez le parcours',
            body: 'Choisissez une demande récente et retirez les renseignements personnels. Sur une feuille, notez l’heure d’arrivée, le premier destinataire, l’endroit où il a saisi les informations et le moment où l’expéditeur a reçu une réponse utile.',
          },
          {
            heading: 'Repérez les temps morts',
            body: 'Entourez les étapes où personne n’a traité la demande. Si chacun pense qu’un collègue a déjà répondu dans la boîte partagée, attribuez chaque demande à une personne et précisez la prochaine action.',
          },
          {
            heading: 'Simulez une absence',
            body: 'Imaginez que la personne responsable soit absente demain. Un collègue peut-il retrouver le dernier message et les engagements pris ? Faites un essai de passation avec une demande fictive avant d’automatiser les rappels.',
          },
        ],
      },
      {
        id: 'shared-desk',
        title: 'Essayez le bureau avant de l’acheter',
        intro:
          'Un rouleau de ruban adhésif, une table et quelques minutes avec chaque équipe peuvent révéler ce qui échappe au plan.',
        sections: [
          {
            heading: 'Délimitez l’espace au sol',
            body: 'Marquez l’emplacement du futur mobilier avec du ruban adhésif. Prévoyez la place que prennent un tiroir ouvert, une chaise reculée et une personne qui attend avec un sac.',
          },
          {
            heading: 'Reproduisez une tâche courante',
            body: 'Posez sur la table un écran, un clavier et une boîte de la taille de l’imprimante. Demandez à chacun d’accueillir une personne, de vérifier un rendez-vous et de remettre un document. Relevez les mouvements gênants.',
          },
          {
            heading: 'Modifiez un élément à la fois',
            body: 'Déplacez l’imprimante ou réorientez l’écran, puis répétez la même tâche. Notez la disposition retenue et les réglages nécessaires à chaque équipe. Appuyez-vous sur ces observations pour comparer les devis.',
          },
        ],
      },
    ],
  },
} satisfies Record<'en' | 'fr', Collection>
