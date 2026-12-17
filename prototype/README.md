# Connected Elcomware prototype

Use Node.js 24. Run commands from the `prototype` directory.

```sh
npm ci
npm run build
npm start
```

The build creates a static presentation layer and generates the initial demo records. The Node server at [127.0.0.1:4328](http://127.0.0.1:4328/en/) serves the pages and handles the workspace API. Open [the office](http://127.0.0.1:4328/office/#overview) in another tab and follow [the walkthrough](../docs/Prototype-Walkthrough.md).

The Windows shortcut `Start-Preview.cmd` at the repository root starts the same server after a build. Stop the current instance with Ctrl+C first. Run `npm run dev` for Astro layout work and hot reload. Neither the layout server nor a static file host provides the workspace database or enquiry handling.

## Editing map

| Area | Source |
| --- | --- |
| Routes, language pairing and recovery | [Pages](src/pages/) and [site shell](src/layouts/Site.astro) |
| Homepage and published records | [Public interface](src/site/Front.tsx), [Astro wrapper](src/components/PublicHome.astro), [initial content](src/office/content.ts) |
| English and French service, concept and article copy | [Editorial records](src/data/editorial.ts) |
| Detail pages and project brief | [Interior](src/components/Interior.astro) and [brief](src/components/Brief.astro) |
| Workspace records and navigation types | [Shared model](src/office/model.ts) |
| Drafts, offers and publishing | [CMS](src/office/CMS.tsx) |
| Main and footer navigation | [Builder](src/office/Menus.tsx), [configuration](src/site/menus.ts), [rendering](src/site/Directory.tsx) |
| Built-in and new page layouts | [Builder](src/office/Pages.tsx), [templates](src/site/pages.ts), [runtime](src/site/pageRuntime.ts) |
| Regional settings and translations | [Builder](src/office/Locales.tsx), [formatting](src/site/localeConfig.ts), [runtime](src/site/locale.ts), [Arabic phrases](src/site/arabic.ts) |
| Guided identity plan and handoff | [Questions](src/components/Discover.astro), [plan](src/site/discovery.ts), [one-time transfer](src/site/discoveryBrief.ts) |
| Workflow and launch plans | [Forms](src/components/StageTool.astro), [logic and estimates](src/site/stages.ts), [localised strings](src/site/arabicStages.ts) |
| Priorities and sprint planning | [Daily view](src/office/DayPlan.tsx), [delivery and assignment](src/office/Delivery.tsx) |
| Resources and document design | [Library](src/components/Resources.astro), [downloads](public/downloads/), [designer](src/components/Letterhead.astro) |
| Organisation contact settings | [Shared editor](src/office/ContactFields.tsx), [validation](scripts/contact.mjs), [public details](src/site/Contact.tsx) |
| Team and client entry points | [Demo sign-in](src/office/SignIn.tsx), [client projection](scripts/portal.mjs) |
| Role permissions | [Staff profiles, record filtering and update rules](scripts/roles.mjs) |
| Contacts, opportunities and proposals | [Sales](src/office/Sales.tsx) |
| Team inbox and simulated integrations | [Communications](src/office/Communications.tsx) |
| Projects, sprints, tasks and version reviews | [Delivery](src/office/Delivery.tsx) |
| API, initial state and local storage | [API](scripts/api.mjs), [seed generator](scripts/seed.mjs), [server](scripts/test-server.mjs) |
| Identity and local assets | [Styles](src/styles/), [public assets](public/) and [asset register](../docs/Assets.md) |

## State and publishing

The local server uses `.local/studio.sqlite` and initialises an empty database from the build seed. Rebuilding updates the seed. Existing edits remain in the database. Use the workspace editor for routine content changes. Resetting the demo replaces its saved records with seed data, including the sample pipeline and projects. Save anything needed for review first.

The hosted owner-only preview uses a separate D1 store. The demo has one workspace. Its role and client views illustrate the experience within that workspace. Production authorisation, tenant boundaries, independent backups and real integrations remain release work.

| Route | Behaviour |
| --- | --- |
| `GET /api/public` | Returns the published fields used on the site, omitting drafts and office records |
| `POST /api/brief` | Validates the brief and creates the enquiry, initial conversation and activity. Retrying with the same brief identifier reuses the enquiry |
| `GET /api/accounts?scope=staff` | Lists demo accounts for sign-in. Use `scope=client` for project accounts |
| `POST /api/login` | Checks demo details and opens a scoped session |
| `POST /api/logout` | Ends the session |
| `GET /api/state` | Returns the office state and current revision |
| `PUT /api/state` | Validates a workspace update against its expected revision |
| `POST /api/reset` | Replaces the current demo state with the initial records |

Staff requests use the `X-Workspace-Session` header. The server checks the session and filters records and changes by role. Anyone with demo access can select an example account. Replace demo sign-in with trusted identity verification before any external release.

CMS source copy is English and French. Arabic and additional locales use phrase dictionaries with source-text fallback. Changing source phrases requires a translation review. Public layouts, language selection and custom navigation load published changes from the API after JavaScript starts. The static fallback retains the built-in content. The legacy concept comparison pages are kept out of public navigation and the layout editor.

A stale workspace write returns HTTP 409. Preserve any unsaved text, reload the current records and reapply the change. Keep the local server on loopback. The API relies on the environment limiting access to this demo. Never expose the office endpoints directly to the internet.

## Check a change

Stop the interactive server first so the browser tests can use the same port. Install Chromium once per Playwright version.

```sh
npm run verify
npm run test:api
npx playwright install chromium
npm run test:e2e
```

Use `npm run format:check` to check formatting and `npm run format` to apply it. Review changed public copy in both languages. Exercise a complete brief, proposal, project and version decision before proposing a release. Keep test records fictional and traces out of public issues.

The [archived gallery](../docs/review/README.md) belongs to the static Sprints 1–4 revision. Keep new review evidence separate from those historical files.
