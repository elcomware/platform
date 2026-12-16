# Sprint 1–4 delivery record

**Review candidate · 16 December 2026**
[Source revision 1438cd9](https://github.com/elcomware/platform/commit/1438cd942967cacc895690992606c599f388eb19) · [Automated checks](https://github.com/elcomware/platform/actions/runs/49827223395) · [Screenshot gallery](review/README.md)

The prototype is ready for design and content review. Studio is the working homepage. The buyer tasks below were exercised by browser automation. A Product Owner decision and an unaided buyer walkthrough are still open.

## Story evidence

| Story | Implemented outcome | Evidence or decision still needed |
| --- | --- | --- |
| E01 | School admissions and NGO application journeys, sitemap and constraints | [Buyer tasks](Journeys.md) and the two end-to-end tests in `prototype/tests/paths.spec.ts` |
| E02 | EW logo variants, local fonts, contrast-aware colour tokens, focus and keyboard controls | [Asset register](Assets.md), light and dark captures |
| E03 | Studio hero with static first slide, user-controlled sequence, service links and enquiry action | Carousel and JavaScript-disabled tests |
| E04 | Three project-led entry points with concept labels and onward links to services | Work references and project detail pages |
| E05 | Launch and upgrade choices change the guidance and preselect the project type | Goal tests cover both languages and switching mid-choice |
| E06 | Three designs available at identical phone and desktop sizes | [Preliminary assessment](Design-Review.md). Owner choice and buyer feedback pending |
| E07 | Shared navigation, header, footer, hero and brief components | All generated pages checked for internal links |
| E08 | Context-preserving language links and paired content | English and French transitions on work details and institutional goals |
| E09 | Keyboard skip, responsive assets, mobile menu, reduced motion and no automatic slide changes | Keyboard, Escape, image failure and width tests |
| E10 | Light and dark views, browser-local preference and matching logo variants | Theme and reload test |
| E11 | Identity, software and spaces each cover the problem, approach, deliverables and handover | Six localised detail pages and preselected enquiry paths |
| E12 | Work filters, details, return state and concept disclosures | Three fictional studies, no client permission inferred |
| E13 | About page describes Discover, Develop and Deploy | Includes the client role and handover at each stage |
| E14 | Sectors and products | Studiora and BookSmith listed as in development. Reconfirm status before launch |
| E15 | Local brief, validation, optional budget, contact preference, error, retry and download | Browser tests inspect HTTP traffic and storage before and after submission |
| E16 | Bilingual pages, accented fields, privacy notice, footer, 404 and translation checks | Paired routes checked at build time. Human language review pending |
| E17 | Repeatable browser suite, low-bandwidth fallback, responsive screenshots and build checks | [Reproduction](../prototype/README.md) and [gallery](review/README.md) |
| E18 | Proposed CMS component and content mapping with reference captures | [WordPress handoff](WordPress.md). Final freeze requires owner approval |
| E19 | Guides, keyword search, empty state, reset and reading links | Three articles per language and recovery test |

## Verification scope

The clean local run passed 37 checks, including 26 routine browser tests and 11 optional capture tests that produced 26 images. GitHub Actions passed the clean install, formatting, type checks, static build, link check and routine browser suite for the source revision above.

- The static build produces 22 English pages, 22 French pages, five English entry aliases and one bilingual 404 page. It checks 2,471 local references, including anchors, alternate languages and responsive image candidates.
- Browser coverage includes 320, 360, 390, 768 and 1440 px layouts. The image-blocking test establishes that a visitor can still enter the brief. It does not measure cellular performance.
- Automated tests use synthetic names and example.org addresses. The retry checkbox deliberately simulates a delivery failure. The success state creates a local text download. No real message, CRM record or WhatsApp contact is created.
- Browser captures use headless Chromium on Linux. Physical Windows, mobile devices, assistive technology and cross-browser checks remain part of release testing. These checks do not establish production readiness.

## Moving into Sprint 5

Review the three options with an institutional buyer, record the selection and any French copy changes, and confirm ownership of examples and illustrations. Freeze the accepted revision and agree the scope of the first editable page. Use [the roadmap](Roadmap.md) to start the Laragon handoff. WordPress publishing, server-side enquiries, CRM, private workspaces and live integrations remain future work.
