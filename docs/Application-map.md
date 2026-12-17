# Where the application lives

[Setup](Setup.md) · [Working Media walkthrough](Media-walkthrough.md) · [Delivery sequence](Architecture.md) · [Data dictionary](database/README.md)

Elcomware runs one Laravel application. The public site, staff workspace and client portal are three ways into it. A project has one owner in the codebase, Delivery. The portal requests a projection that exposes the deliverables the signed-in client can review. Internal forecasts, pay and CRM notes stay outside that projection.

**Implemented today** — The shared Laravel shell handles accounts, verified sessions, profile settings, dashboard and a private notebook. Media is the first independent business module. It handles the owner’s libraries and nested folders. The other modules in this map are the development plan. The old prototype remains in [docs/prototype-v11](prototype-v11/README.md).

## 1. Entry points and dependencies

~~~mermaid
flowchart TD
    Public["Public site"] --> Routes["Laravel web routes"]
    Staff["Team workspace"] --> Routes
    Client["Client portal"] --> Routes
    Routes --> HTTP["Middleware, requests and controllers"]
    HTTP --> Reads["Queries"]
    HTTP --> Writes["Actions"]
    Reads --> Auth["Policies and scope"]
    Writes --> Auth
    Writes --> Rules["Domain rules"]
    Reads --> Data["Eloquent and PostgreSQL"]
    Writes --> Data
    Data --> Outbox["Committed events"]
    Outbox --> Jobs["Queues and integrations"]
    Reads --> Props["Inertia page props"]
    Props --> UI["React pages"]
~~~

The diagram includes future modules. Every state-changing request must pass its authorization checks before a write. Jobs repeat authorization where access can expire. Only public pages may use public response caches.

| Area | Route convention | Boundary and output |
|---|---|---|
| Public | `/` is live. Plan `/{locale}/…` with explicit public route names | Published versions, valid locale, approved public renditions. Rate-limit enquiries and applications |
| Account | `/login`, `/settings/*`, `/dashboard`, `/notes` | Fortify, signed-in user, verified email where required. Personal records follow the account |
| Team | `/media` is live. Plan `/work/{organization:slug}/{module}` | Verify active membership in the requested organisation, then check the ability and record. Existing Media resolves the organisation through the owned library |
| Client | Plan `/portal/{organization:slug}/projects/{project}` | Require portal access to this account and project. Separate client views, downloads and decisions from internal editing |
| Machine | Plan `/webhooks/{provider}` plus queue and schedule handlers | Verify signatures before parsing, deduplicate delivery IDs and process scoped records. Internal module calls stay in PHP |

## 2. Repository layout

| Location from the root | Owner and purpose |
|---|---|
| [bootstrap/app.php](../bootstrap/app.php) and [bootstrap/providers.php](../bootstrap/providers.php) | Register global web middleware, core routes and the explicit provider list. Add one provider per module |
| [app/Models/User.php](../app/Models/User.php), [app/Actions/Fortify](../app/Actions/Fortify), [app/Providers](../app/Providers) | Shared identity, login flows, time and security defaults |
| [routes](../routes) and [app/Http](../app/Http) | Existing welcome page, dashboard, settings, middleware and account controllers |
| [database/migrations](../database/migrations) | Core users, organisations, memberships, notes and framework tables. Keep shared tables under one owner |
| [app/Modules/Media](../app/Modules/Media) | Reference module. Each future module gets its own sibling folder and namespace `App\Modules\Name` |
| [resources/js/app.tsx](../resources/js/app.tsx), [layouts](../resources/js/layouts) and [components](../resources/js/components) | Inertia shell, navigation and shared controls. The default layout is the staff shell. Select a public or portal layout explicitly for future surfaces |
| [resources/js/pages/media](../resources/js/pages/media) and [resources/js/modules/media](../resources/js/modules/media) | Inertia entry screens and reusable feature-specific React components. Keep generated Wayfinder routes out of Git |
| [resources/css/app.css](../resources/css/app.css) and [public](../public) | Shared tokens, light and dark appearance, public brand assets. Private media belongs on a protected disk |
| [config](../config), [compose.yaml](../compose.yaml), [.github/workflows](../.github/workflows) | Environment bindings, local infrastructure and CI. Credentials stay outside source control |
| [tests/Unit/Media](../tests/Unit/Media) and [tests/Feature/Workspace/Media](../tests/Feature/Workspace/Media) | Domain tests and end-to-end HTTP tests. Add tests beside the correct audience and configure database resets in [Pest.php](../tests/Pest.php) |
| [docs/database](database/README.md) | Table, column, relationship and constraint contracts. Promote reviewed SQL into migrations incrementally |

## 3. The pattern inside each module

Use `app/Modules/<Name>/` as the base. Add directories when their first use case is implemented. Laravel already loads classes under `App` through Composer. There is no runtime search for installed modules.

| Relative path | What belongs here | Example |
|---|---|---|
| `<Name>ServiceProvider.php` | Register policies, migrations, routes, commands and future interface bindings | [MediaServiceProvider](../app/Modules/Media/MediaServiceProvider.php) |
| `Routes/web.php` | URL, route name, middleware and throttling | [Media routes](../app/Modules/Media/Routes/web.php) |
| `Http/Requests` | Input shape and first permission check | [StoreFolderRequest](../app/Modules/Media/Http/Requests/StoreFolderRequest.php) |
| `Http/Controllers` | Convert HTTP input to an action or query and return props, validation feedback or redirect | [LibraryController](../app/Modules/Media/Http/Controllers/LibraryController.php) |
| `Domain` | Rules, value objects and named business errors independent of Laravel | [FolderName](../app/Modules/Media/Domain/FolderName.php) |
| `Policies` | What the authenticated actor can do with a specific resource | [MediaLibraryPolicy](../app/Modules/Media/Policies/MediaLibraryPolicy.php) |
| `Application/Queries` | Scope and project data for a particular read | [BrowseFolders](../app/Modules/Media/Application/Queries/BrowseFolders.php) |
| `Application/Actions` | Perform one business operation, check rights and own the transaction | [CreateFolder](../app/Modules/Media/Application/Actions/CreateFolder.php) |
| `Infrastructure/Models` | Eloquent storage mapping and relations | [MediaFolder](../app/Modules/Media/Infrastructure/Models/MediaFolder.php) |
| `Infrastructure/Database/Migrations` | Dated reversible schema changes, foreign keys, indexes and checks | [Media schema](../app/Modules/Media/Infrastructure/Database/Migrations) |
| `Console` | Artisan entry points | [Local practice setup](../app/Modules/Media/Console/CreateDemoLibrary.php) |
| `Contracts`, `Events`, `Jobs` and `Infrastructure/Adapters` | Future public interfaces, immutable event data, workers and external systems | Introduce on first consumer, for example image scanning or a CRM handoff |

This is a pragmatic split. The application actions and queries can use their own Eloquent models. Keep calculations and rules that have value outside HTTP in Domain. Keep foreign modules behind explicit operations. Do not duplicate every model with a repository class if it adds no business behavior.

## 4. Planned ownership by module

The folder names are relative to `app/Modules`. Each row links to its schema. A table has one write owner even when several screens display its records.

| Folder | Data owned | Main connection |
|---|---|---|
| [Access](database/01-access-and-governance.md) | Units, teams, locations, roles, invitations, member profiles, approval steps and audit history | Own the active membership lookup over the core tables. Supply checks for all workspaces |
| [Media](database/10-shared-media-library.md) | Libraries, folders, all media tables and the [assets registry](database/01-access-and-governance.md#assets) | Supply a picker, access checks, pinned versions and usage queries for every consumer |
| [Publishing](database/02-publishing-and-service-catalogue.md) | Sites, locales, pages, routes, versions, blocks, menus, resources, questionnaires and questions | Render approved public content. Send completed briefs to Sales |
| [Catalogue](database/02-publishing-and-service-catalogue.md#service_groups) | Service groups, independent offers, prices and outputs | Give Publishing public descriptions, Sales a price snapshot and Strategy offer identities |
| [Sales](database/03-sales-and-relationships.md) | Accounts, contacts, enquiries, answers, pipelines, follow-ups, opportunities, proposals and contracts | Request project initiation on acceptance. Keep the original brief linked |
| [Marketing](database/03-sales-and-relationships.md#campaigns) | Campaigns and attribution | Associate campaign identifiers with enquiries and approved publications |
| [Delivery](database/04-delivery-and-client-portal.md) | Projects, members, estimates, controls, risks, forecasts, boards, tasks, time, change requests and deliverable versions | Accept a contract once. Ask Portal for a decision and Finance for posted costs |
| [Portal](database/04-delivery-and-client-portal.md#portal_access) | Project access grants and client decisions | Obtain an authorised project summary from Delivery. Record decisions against a specific version |
| [Support](database/04-delivery-and-client-portal.md#threads) | Threads, messages and tickets | Expose the same conversation to authorised staff and clients, with audience controls |
| [Documents](database/05-documents-and-communication.md) | Brand profiles, templates, documents and versions | Resolve protected media, render a frozen letter or report and request dispatch |
| [Communications](database/05-documents-and-communication.md#mail_queue) | Mail queue and notifications | Handle delivery attempts and user-visible inbox updates |
| [People](database/06-people-and-recruitment.md) | Positions through onboarding, contracts, employees and leave | Publish vacancies, transfer accepted candidates and assign onboarding owners |
| [Payroll](database/06-people-and-recruitment.md#pay_components) | Pay components, rules, benefits, runs, payslips and lines | Read approved employment terms. Send reviewed totals for Finance posting |
| [Strategy](database/07-strategy-and-performance.md) | Plans, objectives, indicators, measurements, stakeholders, initiatives and offer results | Measure People, Process and Purpose across units. Finance supplies approved financial measures |
| [Performance](database/07-strategy-and-performance.md#review_cycles) | Review cycles, rating bands, appraisals, goals, evidence, evaluations, scores and decisions | Link employee objectives with Strategy and final letters with Documents |
| [Finance](database/08-finance-and-operations.md) | Periods, accounts, balanced entries, invoices, receipts, allocations, vouchers, fixed assets, depreciation and bank data | Own posting, reconciliation, liquidity and statements. Expose scoped summaries |
| [Operations](database/08-finance-and-operations.md#purchase_orders) | Purchase orders and operational coordination | Relate procurement to approved projects and request financial authorisation |
| [Integrations](database/09-technology-and-reporting.md) | Provider settings, sync receipts, task mappings and outbox delivery | Handle Slack, Asana, GitHub, HubSpot and WhatsApp through replaceable adapters |
| [Reporting](database/09-technology-and-reporting.md#reports) | Report definitions and runs | Request permission-filtered projections and export through Documents and Media |

## 5. How modules will communicate

Use a direct PHP call when a user needs the answer before proceeding. Bind the consuming interface in a provider when a second module needs it. Use an event when multiple consumers can act later. For durable delivery, save the outbox row in the business transaction, publish after commit and keep consumer idempotency keys. Never make external requests while holding a database lock.

| Planned interaction | Information crossing the boundary | Failure handling |
|---|---|---|
| Publishing → Media | Actor, organisation, page version, collection and selected media version | Verify destination, rights and scan state at insertion and publication. If rights lapse keep the draft private |
| Sales → Delivery | Accepted contract ID, organisation, authorised actor and agreed output IDs | Enforce one project per originating contract when that business rule applies. Retry retrieves the existing project |
| Portal → Delivery | Actor, project, pinned deliverable version, decision and comment | Reject expired access and stale versions. Preserve the former decision in history |
| Payroll → Finance | Approved run ID, currency and balanced posting lines | Apply one posting per run. An error leaves a retryable pending posting. Protect individual compensation |
| Strategy → Reporting | Plan, period, audience, dimension and source measure | Apply the reader’s scope and record missing measures separately from zero |

**Current exceptions.** The example reads memberships directly through `OwnedLibraries`. The practice command creates isolated test memberships. Replace these two entry points with Access services when those are built. No integration adapter, public file release or organisation-wide grant system is enabled yet.

## 6. Adding the next module

1. Choose one workflow and name the person, permission, inputs, output and failure case. Confirm ownership in the table above.
2. Add a service provider in `app/Modules/<Name>` and register it once in `bootstrap/providers.php`. Load routes with `web` middleware and use unique route names. Do not register the same routes again in `routes/web.php`.
3. Timestamp migrations after their dependencies. Move the relevant DDL out of `docs/database/proposed.sql` and update the dictionary, status, tests and counts together. Never rewrite an already deployed migration.
4. Implement the policy and scoped query first. Test denial with an unrelated organisation, a suspended member and a forged parent ID. Then implement one action and its rules.
5. Add the Form Request, controller, React page and navigation. Use named Wayfinder routes. Render only capabilities returned for the signed-in person.
6. Test domain rules without a database, then exercise HTTP, rollback and PostgreSQL constraints. Run `npm run build:ssr` and `composer ci:check`. Review [the Media example](Media-walkthrough.md) before starting a second module.
