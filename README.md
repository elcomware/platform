# Elcomware platform

Building customised solutions that help people work better.

Elcomware designs identities, software and workspaces for institutions. This repository contains the English and French website prototype, its design assets, and the [ordered 12-sprint backlog](docs/Scrum-Plan.md). Studio is the working homepage. The other two directions remain available for review.

[Browse the three designs](docs/review/README.md) · [Read the delivery record](docs/Delivery.md) · [Plan the WordPress handoff](docs/WordPress.md)

![Studio homepage proposal](docs/review/studio-1440.jpg)

## Run on Windows with VS Code

The separately prepared review ZIP includes a built copy. Extract it, run `Start-Preview.cmd` with Node.js 24 installed, then open [the local comparison](http://127.0.0.1:4328/concepts/). The launcher serves the static build on this computer. Press Ctrl+C before running tests. Rebuild with `npm run build` after changing source files. A Git checkout contains the source and requires the installation steps below.

Use Node.js 24, npm and Git. Run the following in Command Prompt from your development directory. If you already extracted the source ZIP, open its folder and begin at `cd prototype`.

```bat
git clone https://github.com/elcomware/platform.git elcomware-platform
cd elcomware-platform
code .
cd prototype
npm ci
npm run dev
```

Open [the homepage](http://localhost:4321/), [compare three designs](http://localhost:4321/concepts/) or [switch to French](http://localhost:4321/fr/). Use the port printed by Astro if 4321 is taken. Save a copy change in `prototype/src/data/editorial.ts` to see live reload. Press Ctrl+C to stop the server. Laragon is needed for the later WordPress build.

The [brief](http://localhost:4321/en/contact/) is a simulation. Use fictional data. Validation, retry and text download happen in the browser. There is no inbox, CRM delivery, live chat or client login in this release.

## Repository map

| Directory | Purpose |
| --- | --- |
| [prototype](prototype/) | Sprints 1–4. Static Astro site with shared components, English and French content, local assets and browser tests |
| [docs](docs/) | User journeys, acceptance evidence, review decisions, brand assets and ordered Scrum plan |
| [wordpress](wordpress/) | Sprints 5–8. Theme and companion plugin handoff, bilingual publishing and live enquiry plan |
| [workspace](workspace/) | Sprints 9–12. Planned private project management and client review boundaries |
| [integrations](integrations/) | Future CRM, Slack, GitHub, Asana and WhatsApp responsibilities |
| [.github](.github/) | Sprint story, bug and pull request templates |

Use [the contribution guide](CONTRIBUTING.md) to run tests and prepare a change. All published work examples are fictional concepts. Review the [asset register](docs/Assets.md) and [design decision](docs/Design-Review.md) before proposing a production launch. Never commit personal data or live credentials.
