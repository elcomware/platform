# Elcomware platform

**Building customised solutions that help people work better.**

A school family enters an application online. At reception, a staff member retypes the same details, prints a form and crosses the room to get it signed. Elcomware looks at the whole experience, from the letter a family reads to the software and counter the team uses. Discover, Develop and Deploy connect identity, digital workflows and physical spaces.

This repository contains a working prototype of the public website and the team workspace. A visitor can explore an example, combine offers and submit a brief. The team can follow up, price the work, open a project and share a version for client review. Editors can publish page layouts, menus, articles and offers. The visitor language selector includes English, French and right-to-left Arabic.

[Try the complete workflow](docs/Prototype-Walkthrough.md) · [Review the scope](docs/Delivery.md) · [Read the 12-sprint plan](docs/Scrum-Plan.md)

## Explore the connected system

The public menu groups nine offers by the work a visitor needs. An organisation can request training on its existing equipment, commission software from its own brief or start by clarifying its identity. Open an offer for preparation, handover, follow-up and indicative pricing. The service planner lets visitors compare options and request an estimate. Selected offers carry through to the brief, CRM and draft proposal. Use **Workspace** for the client portal or team sign-in screen. Choose a demonstration role to enter the team workspace. Sign out to try another role. This is a prototype permission exercise and provides no real account security.

## Explore the updated prototype

- [Home](http://127.0.0.1:4328/en/) keeps the opening actions, story, service choices, free tools, recent journal articles and a project invitation before the footer. The [portfolio](http://127.0.0.1:4328/en/work/) and [planner](http://127.0.0.1:4328/en/pricing/) have their own pages. Older bookmarks still work.
- [Studio journal](http://127.0.0.1:4328/en/insights/) is the dated article feed. [Resources](http://127.0.0.1:4328/en/resources/) holds a two-page PDF guide, two fillable PDF worksheets and two editable Word files with English, French and Arabic editions. Add another publication through the Page builder using an included file or a public HTTPS link.
- Use the [letterhead designer](http://127.0.0.1:4328/en/letterhead/) to preview a layout locally and print to PDF. Try [identity discovery](http://127.0.0.1:4328/en/discover/) for a proposed plan. Use the [workflow planner](http://127.0.0.1:4328/en/develop/) to find a bottleneck or [check launch readiness](http://127.0.0.1:4328/en/deploy/). Download the result, print it or take the plan and selected offers into the project form. Only a submitted enquiry is sent to the demonstration CRM. There is no outgoing mail service.
- Choose **Executive Director** in [Team workspace](http://127.0.0.1:4328/office/). [Settings](http://127.0.0.1:4328/office/#settings) and [Menu builder](http://127.0.0.1:4328/office/#menus) share the same public contact details. Replace bracketed placeholders and the sample phone and email, or clear fields to hide them. Check draft changes and publish to update the site. Business documents use the published details.


On the dashboard, select **Ecosystem** to explore the [system map](http://127.0.0.1:4328/office/#ecosystem) and [interactive client journey](http://127.0.0.1:4328/office/#ecosystem/journey). Select an enquiry to see its actual linked records. Start with Cedar Bridge Academy for a project with an open review. The [client portal](http://127.0.0.1:4328/office/#portal) lets you test the review and support experience.

The map presents a production proposal for Next.js and Payload, a secure client portal, a Goravel / Gorazana / React platform, PostgreSQL and object storage. The running prototype uses Astro, React and a demo API. Provider connections, staff identities, client access, invoice decisions and campaign delivery are simulated. See the [delivery record](docs/Delivery.md) for scope.

## Review the new editing tools

Open **Publishing** in the sidebar. Use **Website CMS** for shared entries and their images and icons, **Page builder** for section layouts, **Menu builder** for header and footer links, and **Locale builder** for regional settings, translations and preview. Each tool separates private drafts from published changes. Languages added by an editor use English or French as the source until translated.

To exercise role permissions, use the staff selector and follow the [seven-role walkthrough](docs/Delivery.md). The API enforces the selected profile’s record and write permissions in this private demo. The selector is for testing. Production must establish the member from a trusted login.

## Run on Windows

Use Node.js 24, npm, Git and VS Code. In Command Prompt, start from a development directory. If you already have the source, open the repository root and begin at `cd prototype`.

```bat
git clone https://github.com/elcomware/platform.git elcomware-platform
cd elcomware-platform
code .
cd prototype
npm ci
npm run build
npm start
```

Open [English](http://127.0.0.1:4328/en/) or [French](http://127.0.0.1:4328/fr/) and keep the [team workspace](http://127.0.0.1:4328/office/#overview) open in a second tab. Both tabs use the same local SQLite database. Use fictional details throughout.

After building, you can also start the same server with `Start-Preview.cmd` at the repository root. Run only one instance. Press Ctrl+C to stop it. Rebuild after editing source files. Use `npm run dev` for layout changes only. The connected demo needs `npm start`. Laragon is optional for this preview. The original WordPress plan is retained for reference.

## What to try first

1. In [Offers](http://127.0.0.1:4328/office/#offers), publish a revised sample price. Select the same offer in the [service planner](http://127.0.0.1:4328/en/pricing/), click **Show estimate** and use the offer to prepare a brief.
2. Find the enquiry in [CRM](http://127.0.0.1:4328/office/#crm). Assign the next action and reply from the [inbox](http://127.0.0.1:4328/office/#inbox).
3. Create a proposal, share it and accept it in the client preview. Open the resulting [project](http://127.0.0.1:4328/office/#projects).
4. Plan a sprint, assign a task and share a deliverable. Switch to the client preview to request changes or approve a version.

## Data and access

The local demo saves changes in `prototype/.local/studio.sqlite`. A separately hosted owner-only preview uses its own D1 database. Changes stay in the environment where you make them. Neither environment sends real email, posts to external services or creates client logins. The team member selector and client preview simulate different viewpoints within one workspace.

Keep this prototype private when running it. The source is public. Never commit databases, credentials, customer data or confidential material. Example prices in FCFA are planning figures. Project examples and generated scenes are illustrative. Founder details and final commercial terms await confirmation.

## Repository map

| Location | Purpose |
| --- | --- |
| [prototype](prototype/) | Astro pages, React interfaces, shared data model, API, local SQLite server and tests |
| [docs](docs/) | Walkthrough, current scope, original design evidence, asset register and Scrum plan |
| [wordpress](wordpress/) | Earlier WordPress option retained as a planning reference |
| [workspace](workspace/) | Production project management, permissions and client isolation requirements |
| [integrations](integrations/) | Planned provider connections and system responsibilities |
| [.github](.github/) | Contribution templates and automated checks |

The [original Sprints 1–4 gallery](docs/review/README.md) preserves the earlier static designs. Follow the [current walkthrough](docs/Prototype-Walkthrough.md) to evaluate the connected prototype. See [developer instructions](prototype/README.md) for setup and checks.
