// Canonical sections use stable IDs. DOM selectors are always local to the template,
// never read from a published record or an editor-controlled link.
export type Translation = { en: string; fr: string }
export type PageCopy = { marker: string; title: string; text: string; action: string; alt: string }
export type PageBlock = {
  id: string
  kind: 'built-in' | 'text' | 'feature' | 'callout' | 'download'
  visible: boolean
  en: PageCopy
  fr: PageCopy
  icon: string
  image: string
  href: string
  pattern: 'none' | 'grid' | 'lines' | 'dots'
  tone: 'paper' | 'ink' | 'soft' | 'gold'
  flipped: boolean
}
export type Layout = {
  id: string
  title: Translation
  slug: string
  blocks: PageBlock[]
}
export type PageConfig = { items: Layout[] }
export type TemplateSection = {
  id: string
  name: string
  selector: string
  title?: string
  text?: string
  marker?: string
  edit?: string
}
type Template = Translation & {
  id: string
  path: string
  container: string
  parts: TemplateSection[]
}

const intro: TemplateSection = {
  id: 'intro',
  name: 'Introduction',
  selector: '.overview',
  title: 'h1',
  marker: '.eyebrow',
  text: '.summary',
}
const stage = (id: string, name: string, index: number): TemplateSection => ({
  id,
  name,
  selector: '.stage:nth-child(' + (index + 4) + ')',
  title: 'h2',
  text: 'div:last-child > p',
})
const row = (id: string, name: string, index: number): TemplateSection => ({
  id,
  name,
  selector: '.row:nth-child(' + (index + 2) + ')',
  title: 'h2',
  text: 'p',
})
const homeSection = (id: string, name: string, edit?: string): TemplateSection => ({
  id,
  name,
  selector: '#' + id,
  title: 'h2',
  marker: '.eyebrow',
  edit,
})
const detail = (
  group: 'work' | 'services' | 'insights',
  id: string,
  en: string,
  fr: string,
): Template => {
  const service = group === 'services'
  const work = group === 'work'
  const parts: TemplateSection[] = [
    { id: 'intro', name: 'Introduction', selector: 'header.paired', edit: id },
  ]
  if (service)
    parts.push({ id: 'offers', name: 'Packages and prices', selector: '#package', edit: 'offers' })
  if (work) parts.push({ id: 'notice', name: 'Example project notice', selector: 'p.notice' })
  if (group === 'insights') parts.push({ id: 'article', name: 'Article', selector: '.story', edit: id })
  else {
    parts.push({
      id: 'context',
      name: service ? 'Where we start' : 'The challenge',
      selector: '[data-block="context"]',
      title: 'h2',
      edit: id,
    })
    if (work)
      parts.push({
        id: 'approach',
        name: 'Our approach',
        selector: '[data-block="approach"]',
        title: 'h2',
        edit: id,
      })
    parts.push({
      id: 'scope',
      name: service ? 'Deliverables' : 'The proposal',
      selector: '[data-block="scope"]',
      title: 'h2',
      edit: id,
    })
    parts.push({
      id: 'hand-off',
      name: service ? 'Handover' : 'Testing',
      selector: '[data-block="hand-off"]',
      title: 'h2',
      edit: id,
    })
  }
  if (group === 'insights')
    parts.push({
      id: 'resources',
      name: 'Related resources',
      selector: '.related-resources',
      title: 'h2',
      text: '.description',
    })
  parts.push({ id: 'related', name: 'Related pages', selector: '.related' })
  return { id: group + '-' + id, path: group + '/' + id, en, fr, container: '[data-detail]', parts }
}
const template = (
  path: string,
  en: string,
  fr: string,
  parts: TemplateSection[],
  container = '.inside',
): Template => ({ id: path || 'home', path, en, fr, container, parts })

export const templates: Template[] = [
  template(
    '',
    'Homepage',
    'Accueil',
    [
      { id: 'hero', name: 'Opening carousel', selector: '.fr-cover', edit: 'home' },
      { id: 'band', name: 'Service shortcuts', selector: '.fr-band', edit: 'cms' },
      { id: 'story', name: 'Our story', selector: '#story', edit: 'story' },
      homeSection('services', 'Our services', 'cms'),
      homeSection('tools', 'Free tools'),
      homeSection('journal', 'Latest articles', 'cms'),
    ],
    '#front .front',
  ),
  template(
    'pricing',
    'Service planner',
    'Sélection de services',
    [intro, { id: 'pricing', name: 'Offer planner', selector: '#front', edit: 'offers' }],
    '.fr-planner',
  ),
  template(
    'resources',
    'Resource library',
    'Bibliothèque de ressources',
    [
      intro,
      {
        id: 'tools',
        name: 'Interactive tools',
        selector: '#tools',
        title: 'h2',
        marker: '.eyebrow',
        text: '.stage-summary',
      },
      {
        id: 'publication',
        name: 'Publication',
        selector: '#publications',
        marker: '.eyebrow',
        title: 'h2',
        text: '.description',
      },
      {
        id: 'letterhead',
        name: 'Letterhead',
        selector: '#letterhead',
        title: 'h2',
        text: '.description',
      },
      {
        id: 'profile',
        name: 'Identity profile',
        selector: '#identity-profile',
        title: 'h2',
        text: '.description',
      },
      {
        id: 'workflow',
        name: 'Workflow map',
        selector: '#workflow-plan',
        title: 'h2',
        text: '.description',
      },
      {
        id: 'launch',
        name: 'Launch checklist',
        selector: '#launch-check',
        title: 'h2',
        text: '.description',
      },
      {
        id: 'journal',
        name: 'Journal link',
        selector: '.library-journal',
        title: 'h2',
        text: '.description',
      },
    ],
    '.resource-library',
  ),
  template(
    'discover',
    'Identity discovery',
    'Diagnostic d’identité',
    [
      {
        ...intro,
        id: 'wizard',
        name: 'Identity questionnaire',
        selector: '.discovery',
        title: '#discover-title',
      },
    ],
    '#main',
  ),
  ...[
    ['develop', 'Workflow planner', 'Planificateur de processus'],
    ['deploy', 'Launch readiness check', 'Vérification avant lancement'],
  ].map(([path, en, fr]) =>
    template(
      path,
      en,
      fr,
      [
        intro,
        {
          id: 'tool',
          name: 'Interactive planner',
          selector: '.st-workspace',
          title: '.st-title',
          text: '.st-instructions',
        },
      ],
      '.stage-tool',
    ),
  ),
  template(
    'letterhead',
    'Letterhead designer',
    'Créateur de papier à en-tête',
    [
      intro,
      { id: 'editor', name: 'Designer', selector: '.lh-editor', title: 'h2' },
      { id: 'next', name: 'Next steps', selector: '.lh-next', title: 'h2', text: 'p' },
    ],
    '.letterhead',
  ),
  template('services', 'Services', 'Services', [
    intro,
    { id: 'services', name: 'Service catalogue', selector: '[data-list="service"]', edit: 'cms' },
    { id: 'next', name: 'Next steps', selector: '.service-index-next' },
  ]),
  detail('services', 'identity', 'Brand & identity', 'Marque et identité'),
  detail('services', 'technology', 'Websites, software & spaces', 'Sites, logiciels et espaces'),
  detail('services', 'environment', 'Installation & training', 'Installation et formation'),
  template('work', 'Our work', 'Nos projets', [
    intro,
    { id: 'gallery', name: 'Project gallery', selector: '[data-work-index]', edit: 'cms' },
  ]),
  detail('work', 'school', 'Visual identity', 'Identité visuelle'),
  detail('work', 'library', 'Website', 'Site internet'),
  detail('work', 'ngo', 'Software', 'Logiciel'),
  detail('work', 'reception', 'Workspace', 'Espace de travail'),
  template('products', 'Products', 'Produits', [
    intro,
    {
      id: 'studiora',
      name: 'Studiora',
      selector: '#studiora',
      marker: '.eyebrow',
      title: 'h2',
      text: 'div:last-child > p',
    },
    {
      id: 'booksmith',
      name: 'BookSmith',
      selector: '#booksmith',
      marker: '.eyebrow',
      title: 'h2',
      text: 'div:last-child > p',
    },
  ]),
  template('about', 'About us', 'À propos', [
    intro,
    { id: 'story', name: 'Our story', selector: '[data-story]', edit: 'story' },
    { id: 'method', name: 'Our method', selector: '.method', title: 'h2', marker: '.eyebrow' },
    stage('discover', 'Discover', 0),
    stage('develop', 'Develop', 1),
    stage('deploy', 'Deploy', 2),
  ]),
  template(
    'careers',
    'Careers',
    'Carrières',
    [
      intro,
      { id: 'roles', name: 'Open positions and applications', selector: '#open-positions' },
      { id: 'joining', name: 'Joining the team', selector: '.career-welcome', title: 'h2', text: 'p' },
    ],
    '.career-page',
  ),
  template('insights', 'Journal', 'Journal', [
    intro,
    { id: 'articles', name: 'Article list', selector: '[data-insights]', edit: 'cms' },
  ]),
  detail('insights', 'brand-guide', 'Brand guide', 'Charte graphique'),
  detail('insights', 'handoffs', 'Handoffs', 'Transmissions'),
  detail('insights', 'shared-desk', 'Shared desk', 'Bureau partagé'),
  template(
    'contact',
    'Project brief',
    'Cahier des charges',
    [
      {
        id: 'form',
        name: 'Project form',
        selector: '.enquiry',
        title: '#brief-title',
        marker: '.short-hero .eyebrow',
        text: '.short-hero .summary',
      },
    ],
    '#main',
  ),
  template('privacy', 'Privacy', 'Confidentialité', [
    intro,
    row('submission', 'Test briefs', 0),
    row('access', 'Access', 1),
    row('download', 'Downloads', 2),
    row('settings', 'Browser settings', 3),
    { id: 'back', name: 'Return to the form', selector: '.btn' },
  ]),
]
export function pageURL(item: Layout, language: 'en' | 'fr' = 'en') {
  const route = templates.find((t) => t.id === item.id)
  return (
    '/' +
    language +
    '/' +
    (route ? (route.path ? route.path + '/' : '') : 'page/?slug=' + encodeURIComponent(item.slug))
  )
}
export function pageLinks(config?: PageConfig) {
  return layouts(config).map((item) => ({
    en: item.title.en,
    fr: item.title.fr || item.title.en,
    href: pageURL(item),
  }))
}
export const images: Record<string, string> = {
  atelier: 'Studio desk',
  kit: 'Brand kit',
  console: 'Software',
  school: 'Reception',
  identity: 'Stationery',
  environment: 'Shared space',
  technology: 'Digital tools',
  studio: 'Studio',
}
export function imageURL(key: string, small = false) {
  if (!Object.hasOwn(images, key)) return ''
  const size = ['atelier', 'kit', 'console'].includes(key) ? '' : small ? '-640' : '-1024'
  return '/images/' + key + size + '.webp'
}
export const emptyCopy = (): PageCopy => ({ marker: '', title: '', text: '', action: '', alt: '' })
export function block(kind: PageBlock['kind'], id = crypto.randomUUID() as string): PageBlock {
  return {
    id,
    kind,
    visible: true,
    en: emptyCopy(),
    fr: emptyCopy(),
    icon: kind === 'callout' ? 'messages' : '',
    image: kind === 'feature' ? 'atelier' : '',
    href: '',
    pattern: kind === 'callout' ? 'lines' : 'none',
    tone: kind === 'feature' ? 'soft' : kind === 'callout' ? 'ink' : 'paper',
    flipped: false,
  }
}
export function layouts(config?: PageConfig): Layout[] {
  const builtIn: Layout[] = templates.map((t) => ({
    id: t.id,
    slug: '',
    title: { en: t.en, fr: t.fr },
    blocks: t.parts.map((p) => block('built-in', p.id)),
  }))
  for (const layout of config?.items ?? []) {
    const i = builtIn.findIndex((p) => p.id === layout.id)
    if (i !== -1) {
      // Keep published edits and their order when a template gains or retires sections.
      const current = builtIn[i].blocks
      const keep = layout.blocks.filter(
        (b) => b.kind !== 'built-in' || current.some((c) => c.id === b.id),
      )
      for (const [index, entry] of current.entries()) {
        if (!keep.some((b) => b.id === entry.id)) keep.splice(index, 0, entry)
      }
      builtIn[i] = { ...layout, blocks: keep }
    } else if (layout.slug) builtIn.push(layout)
  }
  return builtIn
}
export function pageHref(raw: string, language: 'en' | 'fr') {
  const url = raw.trim()
  if (!url || /[\u0000-\u0020\\]/.test(url)) return ''
  if (url.startsWith('/') && !url.startsWith('//')) {
    if (new URL(url, 'https://elcomware.invalid').pathname !== url.split(/[?#]/)[0]) return ''
    return url.replace(/^\/(?:en|fr)\//, '/' + language + '/')
  }
  if (/^#[\w-]+$/.test(url)) return url
  if (!/^https:\/\//i.test(url)) return ''
  try {
    const link = new URL(url)
    if (link.protocol === 'https:' && !link.username && !link.password) return link.href
  } catch {}
  return ''
}
