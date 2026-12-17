import { useState } from 'react'
import {
  Activity,
  BadgeCheck,
  BarChart3,
  BriefcaseBusiness,
  CircleDollarSign,
  CodeXml,
  Database,
  FileText,
  FolderOpen,
  Globe2,
  Handshake,
  Headphones,
  Kanban,
  Megaphone,
  Network,
  PackageOpen,
  Plug,
  Route,
  Server,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { money, type PanelProps, type View } from './model'
import './ecosystem.css'

type Link = [string, string]
const modules: [View, string, LucideIcon][] = [
  ['crm', 'CRM', Handshake],
  ['projects', 'Projects', BriefcaseBusiness],
  ['board', 'Scrum', Kanban],
  ['documents', 'Documents', FolderOpen],
  ['finance', 'Finance', CircleDollarSign],
  ['support', 'Support', Headphones],
  ['marketing', 'Marketing', Megaphone],
  ['team', 'Team', UsersRound],
  ['reports', 'Reporting', BarChart3],
]
const providers = ['HubSpot', 'Slack', 'Asana', 'WhatsApp', 'GitHub']

function Connections({ split = false }: { split?: boolean }) {
  return (
    <div className={'eco-pipe' + (split ? ' eco-split' : '')} aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  )
}

function Architecture({ state }: PanelProps) {
  const active = state.projects.filter((p) => p.clientAccess)
  const content = state.entries.filter((e) => e.published).length
  return (
    <div className="eco-map" aria-label="Proposed production architecture" role="group">
      <div className="eco-pair">
        <section className="eco-panel">
          <div className="eco-title">
            <Globe2 />
            <h3>Public website</h3>
            <span>Next.js + Payload</span>
          </div>
          <p>Services, portfolio, articles and enquiries in multiple languages.</p>
          <div className="eco-links">
            <a href="/en/">English site</a>
            <a href="/fr/" lang="fr">
              Site français
            </a>
            <a href="#cms">CMS · {content} published</a>
          </div>
        </section>
        <section className="eco-panel">
          <div className="eco-title">
            <ShieldCheck />
            <h3>Client portal</h3>
            <span>Secure external access planned</span>
          </div>
          <p>Project progress, messages, approvals, deliverables and support.</p>
          <div className="eco-links">
            <a href="#portal">Portal preview</a>
            <a href="#projects">
              {active.length} {active.length === 1 ? 'shared project' : 'shared projects'}
            </a>
            <a href="#inbox">Inbox</a>
          </div>
        </section>
      </div>
      <Connections />
      <section className="eco-panel eco-core">
        <div className="eco-title">
          <img src="/brand/mark.svg" alt="" />
          <h3>Business operations platform</h3>
          <span>Goravel / Gorazana / React</span>
        </div>
        <div className="eco-modules">
          {modules.map(([key, name, Icon]) => (
            <a href={'#' + key} key={key}>
              <Icon />
              {name}
            </a>
          ))}
        </div>
      </section>
      <Connections split />
      <div className="eco-pair">
        <section className="eco-panel">
          <div className="eco-title">
            <Server />
            <h3>Data &amp; files</h3>
            <span>Planned storage</span>
          </div>
          <div className="eco-storage">
            <div>
              <Database />
              PostgreSQL<small>Business records</small>
            </div>
            <div>
              <PackageOpen />
              Object storage<small>Files &amp; versions</small>
            </div>
          </div>
        </section>
        <section className="eco-panel">
          <div className="eco-title">
            <Plug />
            <h3>Integration layer</h3>
            <span>Simulated</span>
          </div>
          <div className="eco-providers">
            {providers.map((name) => {
              const key = name.toLowerCase()
              const enabled = state.integrations[key]
              return (
                <a href={'#integrations/' + key} key={key} title={'Open ' + name + ' simulation'}>
                  {name}
                  <small className={enabled ? 'eco-live' : ''}>{enabled ? 'Test on' : 'Off'}</small>
                </a>
              )
            })}
          </div>
        </section>
      </div>
      <div className="eco-caption">
        <CodeXml />
        <div>
          <strong>Proposed architecture</strong> · Open a module to try its prototype. This demo runs on
          Astro and React with D1 in the private preview or SQLite locally. Client access and provider
          connections are simulated.
        </div>
      </div>
    </div>
  )
}

type Stage = {
  name: string
  icon: LucideIcon
  status: string
  title: string
  body: string
  facts: Link[]
  links: Link[]
}
function Journey({ state }: PanelProps) {
  const { projects, leads, quotes, messages, tasks, members, invoices = [], tickets = [] } = state
  // Keep the selected stage when the user follows a record and comes back.
  const [choice, setChoice] = useState(() => {
    try {
      return sessionStorage.getItem('ew-journey-lead') || ''
    } catch {
      return ''
    }
  })
  const [index, setIndex] = useState(() => {
    try {
      const step = Number(sessionStorage.getItem('ew-journey-stage'))
      return Number.isInteger(step) && step >= 0 && step < 7 ? step : 0
    } catch {
      return 0
    }
  })
  const firstProject = projects.find((p) => p.clientAccess) ?? projects[0]
  const lead = leads.find((l) => l.id === (choice || firstProject?.leadId)) || leads[0]
  if (!lead)
    return (
      <div className="eco-panel">
        <h3>No enquiries yet</h3>
        <div className="eco-links">
          <a href="/en/contact/">Submit a test brief</a>
          <a href="#crm">Open CRM</a>
        </div>
      </div>
    )
  const project = projects.find((p) => p.leadId === lead.id)
  const quote =
    quotes.find((q) => q.leadId === lead.id && q.status === 'Accepted') ??
    quotes.find((q) => q.leadId === lead.id)
  const work = tasks.filter((t) => t.projectId === project?.id)
  const done = work.filter((t) => t.status === 'Done').length
  const versions =
    project?.versions.filter((v) => v.shared).sort((a, b) => b.created.localeCompare(a.created)) ?? []
  const approved = versions.filter((v) => v.status === 'Approved')
  const billing = invoices.filter((i) => i.projectId === project?.id)
  const support = tickets
    .filter((t) => t.projectId === project?.id)
    .sort((a, b) => b.at.localeCompare(a.at))
  const owner = (id?: string) => members.find((m) => m.id === id)?.name ?? 'Unassigned'
  const sum = (items: typeof billing) => money(items.reduce((n, i) => n + i.amount, 0))
  const crm: Link = ['#crm/' + lead.id, 'Open CRM record']
  const job: Link = project ? ['#projects/' + project.id, 'Open project'] : crm
  const next: Link = quote ? ['#proposals/' + quote.id, 'View proposal'] : crm
  const projectLink: Link = project ? job : next
  const stages: Stage[] = [
    {
      name: 'Enquiry',
      icon: Globe2,
      status: lead.source,
      title: lead.organisation || lead.name,
      body: lead.objective,
      facts: [
        ['Contact', lead.name],
        ['Source', lead.source],
        [
          'Timeframe',
          (
            {
              quarter: '1–3 months',
              soon: 'Within a month',
              later: 'Over 3 months',
              flexible: 'Flexible',
            } as Record<string, string>
          )[lead.timeframe] ||
            lead.timeframe ||
            'To confirm',
        ],
      ],
      links: [crm, ['/en/contact/', 'Try a new brief']],
    },
    {
      name: 'Discovery',
      icon: Handshake,
      status: lead.stage,
      title:
        lead.stage === 'Won'
          ? 'Brief won'
          : lead.stage === 'Lost'
            ? 'Closed enquiry'
            : 'Qualify the brief',
      body:
        lead.nextAction ||
        'Assign an owner, clarify priorities and set a date for the next conversation.',
      facts: [
        ['Owner', owner(lead.owner)],
        ['Messages', String(messages.filter((m) => m.leadId === lead.id).length)],
        ['Budget', lead.budget || 'To confirm'],
      ],
      links: [['#inbox/' + lead.id, 'Open conversation'], crm],
    },
    {
      name: 'Proposal',
      icon: FileText,
      status: quote?.status || (project ? 'No record' : 'Pending'),
      title: quote?.title || 'Scope and price',
      body:
        quote?.items.map((i) => i.label).join(' · ') ||
        (project
          ? 'This project has no saved proposal. Its brief is available in the CRM.'
          : 'Create a proposal from the enquiry. Acceptance creates a project with its first delivery tasks.'),
      facts: quote
        ? [
            ['Status', quote.status],
            ['Amount', money(quote.items.reduce((n, i) => n + i.qty * i.price, 0))],
            ['Valid until', quote.validUntil || 'Open'],
          ]
        : [
            ['Opportunity', lead.stage],
            ['Owner', owner(lead.owner)],
          ],
      links: quote ? [next, project ? job : crm] : [crm, ['#proposals', 'All proposals']],
    },
    {
      name: 'Delivery',
      icon: Kanban,
      status: project?.stage || 'Awaiting project',
      title: project?.name || 'Plan delivery',
      body:
        project?.sprintGoal ||
        project?.description ||
        'An accepted proposal creates the project. Plan a sprint, assign work and track it through review.',
      facts: project
        ? [
            ['Project lead', owner(project.owner)],
            ['Sprint', project.sprint || 'Backlog'],
            ['Tasks done', done + ' / ' + work.length],
          ]
        : [],
      links: project ? [['#board/' + project.id, 'Open sprint board'], job] : [next],
    },
    {
      name: 'Review',
      icon: BadgeCheck,
      status: project?.clientAccess ? 'Portal open' : 'Private',
      title: versions[0]?.title || 'Share a deliverable',
      body: !project?.clientAccess
        ? 'Enable client access on the project to share selected versions for comments and approval.'
        : versions[0]?.description || 'Add a version to the project and share it for client review.',
      facts: [
        ['Shared versions', String(versions.length)],
        ['Approved', String(approved.length)],
        ['Changes requested', String(versions.filter((v) => v.status === 'Changes requested').length)],
      ],
      links: project?.clientAccess
        ? [['#portal/' + project.id, 'Preview client portal'], job]
        : [projectLink],
    },
    {
      name: 'Finance',
      icon: CircleDollarSign,
      status: billing.length ? String(billing.length) + ' on file' : 'No invoices',
      title: 'Invoices and payments',
      body: 'Issue an invoice for agreed work. The client can see issued invoices and the team can record payment in Finance.',
      facts: [
        ['Draft', sum(billing.filter((i) => i.status === 'Draft'))],
        ['Outstanding', sum(billing.filter((i) => i.status === 'Issued'))],
        ['Paid', sum(billing.filter((i) => i.status === 'Paid'))],
      ],
      links: [['#finance', 'Open finance'], projectLink],
    },
    {
      name: 'Support',
      icon: Headphones,
      status: support.length
        ? String(support.filter((t) => t.status !== 'Resolved').length) + ' open'
        : 'No requests',
      title: support[0]?.title || 'After handover',
      body:
        support[0]?.body ||
        'Clients can send support requests from the portal. Assign each ticket, respond and mark it resolved in the team queue.',
      facts: [
        ['Tickets', String(support.length)],
        ['Resolved', String(support.filter((t) => t.status === 'Resolved').length)],
        ['Latest owner', support.length ? owner(support[0].owner) : '—'],
      ],
      links: [
        [
          support.length ? '#support/' + support[0].id : '#support',
          support.length ? 'View ticket' : 'Open support',
        ],
        project?.clientAccess ? ['#portal/' + project.id, 'Preview client portal'] : projectLink,
      ],
    },
  ]
  function showStep(step: number, leadId = lead.id) {
    setChoice(leadId)
    setIndex(step)
    try {
      sessionStorage.setItem('ew-journey-lead', leadId)
      sessionStorage.setItem('ew-journey-stage', String(step))
    } catch {
      /* In-memory navigation still works with storage disabled. */
    }
  }
  const item = stages[index]
  return (
    <div className="eco-journey eco-panel">
      <div className="eco-title">
        <Route />
        <h3>Follow an enquiry</h3>
        <select
          aria-label="Choose an enquiry"
          value={lead.id}
          onChange={(e) => {
            showStep(0, e.target.value)
          }}
        >
          {leads.map((l) => (
            <option key={l.id} value={l.id}>
              {l.organisation || l.name} · {l.stage}
            </option>
          ))}
        </select>
      </div>
      <div className="eco-path">
        <nav aria-label="Journey stages">
          {stages.map(({ name, icon: Icon, status }, i) => (
            <button
              key={name}
              aria-current={index === i ? 'step' : undefined}
              onClick={() => showStep(i)}
            >
              <Icon />
              <span>{name}</span>
              <small>{status}</small>
            </button>
          ))}
        </nav>
        <div className="eco-focus" aria-live="polite">
          <span className="eco-kicker">
            {lead.organisation || lead.name} · {item.name}
          </span>
          <h3>{item.title}</h3>
          <p>{item.body}</p>
          {item.facts.length > 0 && (
            <dl>
              {item.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="eco-links">
            {item.links.map(([href, name]) => (
              <a key={href} href={href}>
                {name}
              </a>
            ))}
          </div>
          <div className="eco-advance">
            <button disabled={!index} onClick={() => showStep(index - 1)}>
              Previous
            </button>
            <span>
              {index + 1} / {stages.length}
            </span>
            <button onClick={() => showStep((index + 1) % stages.length)}>
              {index + 1 === stages.length ? 'Start again' : 'Next stage'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
export function Ecosystem(props: PanelProps) {
  const journey = props.id === 'journey'
  return (
    <div className="eco">
      <header>
        <h2>One connected business ecosystem</h2>
        <nav aria-label="Ecosystem views">
          <a aria-current={!journey ? 'page' : undefined} href="#ecosystem">
            <Network />
            System map
          </a>
          <a aria-current={journey ? 'page' : undefined} href="#ecosystem/journey">
            <Activity />
            Client journey
          </a>
        </nav>
      </header>
      {journey ? <Journey {...props} /> : <Architecture {...props} />}
    </div>
  )
}
