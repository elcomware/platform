# Elcomware • Product plan and ordered Scrum backlog

**16 December 2026** · [Sprint 1–4 delivery](Delivery.md) · [Design review](Design-Review.md) · [Next release steps](Roadmap.md)

A tick below means the implementation and automated or visual checks are recorded. E06, E16 and E18 remain open for owner selection, language review and acceptance of the WordPress references. No production release has been authorised.

## Product goal

An institutional decision-maker can understand Elcomware’s offer in English or French, assess credible work and request a discovery conversation. A staff member can publish content, follow the enquiry and eventually hand a signed project to the delivery team without losing context.

Release 1 delivers the public WordPress site and reliable enquiry handling. Release 2 pilots the private operations workspace. Keep public publishing available as the business system evolves. Reassess CMS migration separately if a specific need emerges.

## Working agreement

The Product Owner decides value, scope, public claims and release. Nominate one Scrum Master to facilitate and remove blockers. Developers collectively own design, content, engineering, testing and delivery. Suggested reviewers include communications for copy, a French speaker for localisation, a security reviewer for private data and an institutional buyer for usability. Confirm availability before forecasting. For a solo build, use the same board, a short daily log and external reviews at decision points.

Start with two-week sprints and one goal per sprint. Proposed scope assumes a small team. The 12 sprint slots below are a planning scenario. Reforecast after the first two reviews using actual completed work and availability. Points indicate relative effort and uncertainty. Never convert them directly to hours. M means required for that milestone, S means negotiable. Drop optional items first. Split oversized work into testable outcomes during refinement.

- Planning on day 1, 60–90 min. Agree on the goal, select ready items and identify dependencies.
- Daily Scrum, 15 min. Inspect progress against the goal, adjust the plan and assign next actions on blockers.
- Mid-sprint refinement, 45 min. Clarify content, split stories and size upcoming work.
- Review on day 10, 45 min. Demonstrate working outcomes and record decisions, questions and changes with owners.
- Retrospective after review, 30 min. Select one improvement and check it next sprint.

Board columns run from Backlog to Ready, In progress, Review, QA and Done. Flag blockers with an owner and next check date. Limit active implementation to one story per contributor. Put unfinished work back into the ordered backlog at sprint end. Use the IDs below in issues, branches and pull requests.

A ready item has a named user, reason, acceptance test, estimate, dependencies and necessary copy or sample data. Each issue records owner, priority, sprint, points, test evidence, links and remaining risks.

## Preparation • before Sprint 1

Follow README.md. Verify a clean install, live edit, build, preview and Git checkpoint. Gather the EW masters, approved service wording, two languages, authorised work samples and preferred enquiry destination. Identify any missing approvals. Use clearly labelled concept material during design. Do not publish private client details.

## Release 1 • prototype and WordPress

### Sprint 1 — Choose a homepage direction
A visitor can identify the three services and start a project enquiry in any concept.
- [x] E01 M 3 • Define the principal visitor journeys and page map. Test a school enquiry and an NGO redesign request from the home page to a short brief.
- [x] E02 M 3 • Build shared typography, colour variables, logo variants and visible focus states. Demonstrate both backgrounds, mobile menu and long French labels.
- [x] E03 M 3 • Create /concepts/studio/ with a cinematic studio image, service navigation and a direct enquiry action. Provide a static fallback.
- [x] E04 M 3 • Create /concepts/work/ with a portfolio-led layout. Open an example and reach the relevant service.
- [x] E05 M 3 • Create /concepts/institution/ with a needs-led layout. A buyer can choose launch or upgrade and see a relevant path.
- [ ] E06 M 2 • Present all three with the same core content at 390 and 1440 px. Score each 1–5 on clarity, trust, brand fit, mobile usability and enquiry ease. Record the Product Owner’s selection and reasons.

Suggested order for days 1–2 is E01–02, days 3–7 E03–05, days 8–9 testing and day 10 review. If no direction is accepted, refine the leading option before expanding templates.

### Sprint 2 — Make the selected design reusable
Depends on the homepage decision. A visitor can navigate the selected design across devices.
- [x] E07 M 5 • Turn the chosen design into shared header, footer, navigation, hero and enquiry components. Every navigation target opens an implemented page or working prototype section.
- [x] E08 M 3 • Add EN/FR routes and a language switch that preserves page context. Localise menus and calls to action.
- [x] E09 M 3 • Add keyboard navigation, skip link, reduced motion and responsive images. Confirm no horizontal scrolling from 320 to 1440 px.
- [x] E10 S 3 • Offer light and dark themes. Preserve the choice across navigation and check logo contrast.

### Sprint 3 — Explain the work and show proof
Depends on shared layouts. Buyers can connect each offer with a credible example.
- [x] E11 M 5 • Deliver Identity, Technology and Environment pages. Each describes a problem, deliverables, approach and next action.
- [x] E12 M 5 • Build work index and detail templates. Filter by service, open a case and return. Record permission status. Label all concepts clearly.
- [x] E13 M 3 • Explain the company and Discover → Develop → Deploy. Show the client's responsibilities and handover at each step.
- [x] E14 S 3 • Add product and sector pages where usable content exists. Confirm release status and avoid unsupported client claims.

### Sprint 4 — Validate the complete enquiry journey
Depends on services and work pages. A buyer can complete a bilingual prototype brief.
- [x] E15 M 5 • Prototype contact and project briefs with service, objective, timeframe, optional budget and preferred contact. Show accessible errors, retry and simulated success. Transmit no real data.
- [ ] E16 M 3 • Complete EN/FR copy review, privacy information, footer links, 404 and missing-translation behaviour. Check long names and accented text.
- [x] E17 M 3 • Record Playwright checks for language switching, navigation and forms. Review 360, 768 and 1440 px screenshots, keyboard use and low-bandwidth behaviour.
- [ ] E18 M 3 • Map every approved component to a WordPress template, block, pattern or field. Freeze reference screenshots and record owner approval.
- [x] E19 S 3 • Add insights list and article template with empty state and reading navigation.

Prototype review gate — a reviewer completes both test journeys unaided. Address blocking issues before converting layouts. Archive approved visual references in Git.

### Sprint 5 — Give editors a working WordPress foundation
Depends on E18 and a clean Laragon site. An editor can publish a homepage without developer assistance.
- [ ] E20 M 3 • Record local PHP/database versions, HTTPS, permalinks, backup and fresh installation steps. Repeat setup from a clean database.
- [ ] E21 M 5 • Implement native block theme, theme.json, typography, templates, header and footer. Compare the front end with approved references.
- [ ] E22 M 5 • Create companion plugin for services and project records. On theme switch the data remains available. Check capabilities and sanitise input.
- [ ] E23 M 3 • Provide curated block patterns and design restrictions. An editor can change copy and imagery, preview, publish and restore a revision.

### Sprint 6 — Complete bilingual publishing
Depends on theme and plugin. Staff can maintain core content independently.
- [ ] E24 M 5 • Build service, project and company templates and migrate approved content. Verify taxonomy filters and image credits.
- [ ] E25 M 5 • Select a multilingual approach after checking cost, exportability and editorial workflow. Pair EN/FR pages, menus, slugs, metadata and alternate links.
- [ ] E26 M 3 • Configure editor and administrator permissions. Demonstrate draft, review, publish and revision recovery. An editor cannot change site administration.
- [ ] E27 S 3 • Add insights, products or careers only where approved content exists. Hide empty sections.

### Sprint 7 — Deliver real enquiries reliably
Depends on approved contact destination, mailbox and CRM access. Sales can trace an enquiry to its source and owner.
- [ ] E28 M 5 • Implement server validation, spam controls, privacy notice, acknowledgement and delivery. Test valid, invalid and duplicate submissions with test data.
- [ ] E29 M 5 • Connect the agreed CRM, provisionally HubSpot. Save source, contact, company, service, owner and follow-up. Test retry without duplicate records and a visible failed-delivery queue.
- [ ] E30 M 3 • Add LinkedIn campaign attribution and a verified WhatsApp link when supplied. Confirm the form still works if third-party tracking is disabled.
- [ ] E31 M 3 • Walk through enquiry, qualification, discovery and proposal stages. If CRM access is delayed, use a monitored mailbox and documented manual register, then keep E29 open until tested.

### Sprint 8 — Launch and transfer ownership
Depends on approved public content and a tested enquiry path. The team can deploy, monitor and recover the site.
- [ ] E32 M 3 • Set page titles, social previews, canonical URLs, sitemap, redirects and indexing rules. Staging stays private. Production pages intended for search are indexable.
- [ ] E33 M 5 • Check forms, keyboard focus, contrast, zoom, localisation, links and responsive layouts in Chrome, Edge and a mobile browser. Record performance baselines on representative pages.
- [ ] E34 M 5 • Restore a backup to staging, rehearse rollback and document DNS, HTTPS, updates, monitoring, access and responsible operators.
- [ ] E35 M 3 • Obtain go-live approval, deploy, run a live enquiry test with permission, confirm receipt and train the editor. Review logs after 24 hours and 7 days.

Launch gate — no unresolved critical or high-impact defects, approved copy and media, verified enquiry owner, working backup and rollback, editor handover, confirmed domain and hosting. Roll back for broken forms, inaccessible key pages or exposure of private data. Delay optional modules if necessary.

## Release 2 • private operations pilot

### Sprint 9 — Define responsibilities and access
- [ ] E36 M 3 • Map sales to delivery to support. Agree which system owns each record. Start with CRM-owned contacts and deals, workspace-owned projects.
- [ ] E37 M 5 • Prototype My Work, project view and client view. Review with one contributor and one project lead using fictional data.
- [ ] E38 M 5 • Validate Go/Goravel and React choices, authentication, MFA, roles, audit trail and project-level isolation. Test denied access between two client organisations.

### Sprint 10 — Run one internal project
- [ ] E39 M 5 • Convert an accepted opportunity into one project with milestones, assigned team and scope. Repeating the handoff creates no duplicate.
- [ ] E40 M 5 • Build backlog, sprint goal, task assignment, status, priority and blockers. My Work shows assigned tasks and deadlines.
- [ ] E41 M 3 • Run planning and review on the pilot board. Check task history, permissions and completed work reporting.

### Sprint 11 — Enable controlled client review
- [ ] E42 M 5 • Invite and revoke client access. Confirm a client sees only their approved milestones and shared documents.
- [ ] E43 M 5 • Upload versions and capture comments, approval or requested changes with actor and timestamp. Internal notes remain private.
- [ ] E44 M 3 • Record deployment, training, handover and support requests. Check that the client can find the latest approved version.

### Sprint 12 — Pilot integrations and recovery
- [ ] E45 M 3 • Send selected Slack alerts and link GitHub work. Verify access and prevent confidential data from entering messages.
- [ ] E46 S 5 • Pilot one Asana or WhatsApp Business workflow based on actual demand. Test duplicate events, offline recovery and revoked credentials.
- [ ] E47 M 5 • Restore a pilot backup, inspect audit events, verify cross-client isolation and sign off on limited rollout. Keep public WordPress publishing independent.

Later backlog, ordered by verified business demand — resource planning, maintenance renewals, proposal and invoice integration, marketing dashboards, further integrations, native CRM assessment, and CMS migration assessment. Each requires a measurable benefit before scheduling.

## Definition of Done and measurement

Applicable acceptance tests pass. Review changes in Git. Record test evidence, accessibility checks, responsive screenshots and content approval where relevant. Include error states, permissions, deployment notes and rollback for operational changes. Keep private data out of demos. Demonstrate usable work on the agreed review environment. A release decision is separate from completing a story.

Measure completed journeys, enquiries by source, qualified leads and time to first response. During the first month establish a baseline. Review weekly with sales. For delivery track blocked work, cycle time, sprint goal attainment and defects reported after release.

| Risk | Owner | Response |
|---|---|---|
| Missing portfolio permission | Product Owner | Obtain permission or publish explicitly labelled concepts |
| Design drifts during CMS conversion | Developer | Compare agreed screenshots and editable states |
| Translation backlog | Content lead | Approve paired content before publishing |
| CRM service unavailable | Sales lead | Review failed deliveries and maintain manual follow-up |
| Scope expands before launch | Product Owner | Protect the enquiry journey and defer optional pages |
| Access leakage | Technical lead | Block rollout until isolation tests pass |

Reference for Scrum events, commitments and accountabilities — https://scrumguides.org/scrum-guide.html
