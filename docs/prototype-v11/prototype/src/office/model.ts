export type Lang = 'en' | 'fr'
export type Service = 'identity' | 'technology' | 'environment' | 'unsure'
export type Member = { id: string; name: string; role: string }
export type View =
  | 'account'
  | 'overview'
  | 'control'
  | 'careers'
  | 'people'
  | 'payroll'
  | 'reviews'
  | 'strategy'
  | 'studio'
  | 'units'
  | 'ecosystem'
  | 'portal'
  | 'team'
  | 'finance'
  | 'support'
  | 'documents'
  | 'marketing'
  | 'reports'
  | 'crm'
  | 'contacts'
  | 'proposals'
  | 'projects'
  | 'board'
  | 'mine'
  | 'client'
  | 'cms'
  | 'pages'
  | 'menus'
  | 'locales'
  | 'offers'
  | 'inbox'
  | 'integrations'
  | 'settings'
export type Activity = { id: string; at: string; body: string; author: string }
export type Lead = {
  requestedOffers?: { id: string; label: string; price: number }[]
  id: string
  name: string
  organisation: string
  contact: string
  preferred: string
  service: Service
  objective: string
  budget: string
  timeframe: string
  goal: string
  source: string
  created: string
  stage: 'New' | 'Discovery' | 'Proposal' | 'Won' | 'Lost'
  owner: string
  nextAction: string
  followUp: string
  activities: Activity[]
}
export type Quote = {
  id: string
  leadId: string
  title: string
  created: string
  validUntil: string
  notes: string
  status: 'Draft' | 'Shared' | 'Accepted' | 'Declined'
  items: { label: string; qty: number; price: number }[]
}
export type Version = {
  id: string
  title: string
  url: string
  description: string
  created: string
  shared: boolean
  status: 'Pending' | 'Changes requested' | 'Approved'
  comments: Activity[]
}
export type Project = {
  id: string
  leadId: string
  name: string
  client: string
  owner: string
  due: string
  description: string
  stage: 'Discover' | 'Develop' | 'Deploy' | 'Complete'
  sprint: string
  sprintGoal: string
  clientAccess: boolean
  versions: Version[]
}
export type Task = {
  id: string
  projectId: string
  title: string
  description: string
  assignee: string
  due: string
  sprint: string
  status: 'Backlog' | 'To do' | 'In progress' | 'Review' | 'Done'
  points: number
  priority: 'Low' | 'Medium' | 'High'
  blocked: string
}
export type EntryKind = 'home' | 'story' | 'service' | 'offer' | 'work' | 'article'
export type Copy = {
  title: string
  summary: string
  body: string
  before?: string
  deliverables?: string
  after?: string
}
export type HeroStyle = 'film' | 'cover' | 'gallery' | 'split'
export type Content = {
  heroStyle?: HeroStyle
  heroShade?: number
  icon?: string
  category?: 'identity' | 'website' | 'technology' | 'environment'
  en: Copy
  fr: Copy
  image: string
  price: number
  service: Service
}
export type Entry = {
  id: string
  kind: EntryKind
  draft: Content
  published: Content | null
  publishedAt?: string
  history: { at: string; content: Content }[]
  updated: string
}
export type Message = {
  id: string
  leadId: string
  at: string
  body: string
  from: 'client' | 'team'
  read: boolean
}
export type Invoice = {
  issuedOn?: string
  balance?: number
  payments?: { id: string; amount: number; date: string; reference: string; author: string }[]
  id: string
  projectId: string
  amount: number
  due: string
  status: 'Draft' | 'Issued' | 'Paid'
  title: string
}
export type Ticket = {
  id: string
  projectId: string
  title: string
  body: string
  status: 'Open' | 'In progress' | 'Resolved'
  at: string
  owner: string
  replies?: Activity[]
}
export type Campaign = {
  id: string
  name: string
  articleId: string
  channel: string
  status: 'Planned' | 'Ready' | 'Complete'
  due: string
}
type Publication<T> = { draft: T; published: T }
export type State = {
  people?: import('./People').PeopleState
  payroll?: import('./People').PayrollState
  reviews?: import('./Reviews').ReviewState
  strategy?: import('./Strategy').StrategyState
  strategyMetrics?: import('./Strategy').StrategyMetrics
  studio?: import('./DocumentStudio').StudioState
  controls?: import('./ProjectControl').ControlState
  unitWork?: import('./Units').UnitWork[]
  documentContact?: Partial<
    Pick<import('../site/menus').PublicContact, 'organisation' | 'phone' | 'email' | 'address'>
  >
  pages?: Publication<import('../site/pages').PageConfig>
  menus?: Publication<import('../site/menus').MenuConfig>
  locales?: Publication<import('../site/localeConfig').LocaleConfig[]>
  invoices?: Invoice[]
  finance?: import('./FinanceDesk').FinanceState
  tickets?: Ticket[]
  campaigns?: Campaign[]
  entries: Entry[]
  members: Member[]
  leads: Lead[]
  quotes: Quote[]
  projects: Project[]
  tasks: Task[]
  messages: Message[]
  events: Activity[]
  integrations: Record<string, boolean>
}
export interface PanelProps {
  state: State
  update: (change: (draft: State) => void, message: string) => Promise<boolean>
  go: (view: View, id?: string) => void
  view: View
  id: string
  member: string
}
export const uid = () => crypto.randomUUID()
export const today = () => new Date().toISOString().slice(0, 10)
export const now = () => new Date().toISOString()
export const money = (n: number) =>
  new Intl.NumberFormat(
    typeof document === 'undefined' ? 'fr-FR' : document.documentElement.dataset.region || 'fr-FR',
  ).format(n) + ' FCFA'
export const serviceNames: Record<Service, string> = {
  identity: 'Brand & identity',
  technology: 'Websites, software & spaces',
  environment: 'Installation & training',
  unsure: 'Combined brief',
}
