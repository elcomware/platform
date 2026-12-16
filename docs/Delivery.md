# Delivery record

The current build connects the multilingual website to a working demo office. Review one school project from the [first public visit through handover](Prototype-Walkthrough.md). The earlier Sprint 1–4 static website is preserved as a design reference.

## What can be exercised

| Area | Demonstration | Production decision or work still needed |
| --- | --- | --- |
| Public site | Three independent service groups, nine offers, a portfolio by type of work, four free tools, five downloadable resources per language and the Studio journal | Confirm the founding account, approved examples, image rights and final copy |
| Offers and pricing | Open specific offers to review deliverables and indicative rates, or select services and request an estimate | Approve rates, inclusions, tax presentation and quote terms |
| Publishing | Edit content, menus, page sections and locale profiles. Save drafts and publish. Restore previous editorial entries | Map records to the production CMS, define editorial review and approve each translation |
| Staff permissions | Switch between seven roles, assign a team role and test restricted records and actions | Bind identities to authenticated sessions and enforce organisation and project boundaries |
| Enquiry handling | Submit a brief into the demo CRM, create a conversation and record activity | Add production privacy controls, abuse prevention, monitored delivery and recovery |
| Sales | Assign owners, follow up, exchange demo messages, price a proposal and record a client decision | Agree the production CRM, data ownership and real communication channels |
| Delivery | Convert acceptance into a project, organise a sprint and review assigned work | Validate real staff access, history and project-level permissions |
| Client review | Share version links, comment, request changes, approve and close the preview | Provision independent client identities, secure files, enforce revocation and retain evidence |
| Integrations | Enable simulations, inspect sample payloads and record test events | Configure live providers, consent, retry, reconciliation and monitoring |
| Storage | Local Node API with SQLite and a separate owner-only hosted D1 preview | Establish environment isolation, backup, restoration and operating procedures |

The [system map](http://127.0.0.1:4328/office/#ecosystem) shows the proposed production architecture alongside links to the modules that can be exercised. The proposed stack uses Next.js with Payload for the website, Goravel, Gorazana and React for operations, PostgreSQL for business records and object storage for files. The portal will need independent authentication and server-enforced project authorisation. No migration has been performed.

Documents currently hold version links. Finance supports a demo invoice register, Marketing supports campaign planning, Team shows assignments and Reporting provides a project export. Client tickets and team replies persist in the same demo database. Accounting, payment processing, file hosting and campaign delivery remain external production responsibilities.

## Website publishing

Start on [the website](http://127.0.0.1:4328/en/). Open **Our services** and choose a service by task. Check that browsing the categories shows no amounts. Open a specific offer and review what happens before work, what arrives at handover and what support follows. **Explore our work** groups illustrative projects by brand identity, websites, software and workspaces. Studiora and BookSmith appear under products in development.

Open [the office](http://127.0.0.1:4328/office/). The director can try every step. To review the separation between publishing and pricing, choose **Marketing Officer** for steps 1–4 and **Revenue Officer** for step 5.

1. Open [Website CMS](http://127.0.0.1:4328/office/#cms). Revise an entry, choose an icon where available and review the English and French wording. Save a draft. Check the public version before and after publishing.
2. In [Page builder](http://127.0.0.1:4328/office/#pages), select a page or create a draft. Reorder sections, hide a section or add one. Choose its content, background and icon. Preview the desktop and mobile layouts. Publish a new page before linking it from a menu.
3. In [Menu builder](http://127.0.0.1:4328/office/#menus), select Header or Footer. Edit a label, choose an icon, reorder a link or add a column. Preview and publish. Reload the website to check the destination and both menu layouts.
4. In [Locale builder](http://127.0.0.1:4328/office/#locales), inspect English, French and Arabic. Check text direction, digit grouping, decimal and percentage precision, currency display, calendar, week start and time zone. For another locale, select English or French as its fallback, supply translated text, preview the examples and publish. Review Arabic on a phone with right-to-left text. Currency estimates use a manually supplied conversion rate. Base prices remain in XOF.
5. Open [Offers & pricing](http://127.0.0.1:4328/office/#offers), edit an offer, save it and publish. Open the corresponding offer to confirm the updated value. Check the selected brief as well. The header should still contain no prices.

The homepage and resource library each have a Free tools section. Staff can reorder or hide it in Page builder. The contact details are in the footer. The invitation just above it uses the shared call to action in Menu builder.

The page builder works with predefined sections and supported block types. Site code still controls the templates and application behaviour. English and French are the base editorial languages. Locales use a translation dictionary and a fallback for missing strings. Review each language before release, especially newly added or edited material.

## Staff access and safety

Open **Team workspace**, select a demo role, then choose **Sign in to demo**. A direct link to a team page also asks for a role. The selection lasts in the current tab until sign-out. The client preview has a separate endpoint that returns only records shared with that preview. Use the name and role in the workspace header to change profiles. On a phone, tap the initials. [Settings](http://127.0.0.1:4328/office/#settings) lets the director inspect role permissions and assign a role to another member. Each member can update the status of assigned work and record blockers.

| Role | Example member | What to try |
| --- | --- | --- |
| Executive Director | Amavi Lawson | Review the full dashboard, assign roles and manage all modules |
| Marketing Officer | Inès Kossi | Plan a campaign and publish content, pages, menus and locales |
| Technology Officer | Koffi Mensah | Manage delivery, support and documents, then test simulated integrations |
| Operations Officer | Elom Agbéko | Plan sprints, allocate work, manage reviews and respond to support requests |
| Revenue Officer | Abla Amouzou | Set prices, manage sales and invoices, review progress and export reports |
| Sales Officer | Afi Johnson | Manage contacts and proposals, open a project on acceptance and read progress |
| Volunteer | Sena Dovi | Update only assigned tasks and blockers |

To check restrictions, select **Volunteer**, search for Finance and then open [the finance route](http://127.0.0.1:4328/office/#finance) directly. The search should return no matching module and the route should show an access restriction. Return to the dashboard and update a blocker. Switch to Operations Officer to verify the change in delivery.

The API uses the selected demo member to look up the stored role. It returns permitted records and checks proposed changes against the current workspace before merging them. Staff requests require the `X-Demo-Member` header. The owner can select any profile, so this mechanism cannot verify a person's identity. Keep the demo private and use fictional data. Production requires authenticated staff and client accounts, server-managed identities, project checks and auditable permissions. A saved proposal decision is a simulation and creates no contract.

## Verification and review

Use [the developer guide](../prototype/README.md) to run the build, API and browser checks. Record the exact revision, environment and results with each review. Have a reviewer complete the [walkthrough](Prototype-Walkthrough.md) without coaching and note where the next action was unclear. Repeat the public journey in French and Arabic and on a phone.

Review proposed prices and the company origin story with the business owner before any public launch. Keep client names, real enquiries and commercial approval records in restricted storage.

## Earlier design reference

The [Sprint 1–4 gallery](review/README.md) and [design review](Design-Review.md) describe the original static prototype. That version compared Studio, Work and Institution, and its brief ended in a browser-only simulation. Its screenshots and test counts belong to that revision. Use the current build to assess live publishing and the business workflow.

The [original Scrum plan](Scrum-Plan.md) separates WordPress publishing and operational delivery into later sprints. Prototyping those capabilities early helps validate the workflow. The [WordPress handoff](WordPress.md) and [original roadmap](Roadmap.md) are retained as earlier planning documents. Confirm the production architecture before implementing either CMS path.
