# Delivery record

The current build connects the bilingual website to a working demo office. Review one school project from the [first public visit through handover](Prototype-Walkthrough.md). The earlier Sprint 1–4 static website is preserved as a design reference.

## What can be exercised

| Area | Demonstration | Production decision or work still needed |
| --- | --- | --- |
| Public site | Company purpose, school admissions example, three services, working method, showcase and Studio journal in English and French | Confirm the founding account, approved examples, image rights and final copy |
| Offers and pricing | Select one or several offers and calculate an illustrative FCFA total | Approve rates, inclusions, tax presentation and quote terms |
| Publishing | Edit both languages, save drafts, publish and restore earlier versions | Select a production CMS, map the schema to collections, add roles and editorial checks |
| Enquiry handling | Submit a brief into the demo CRM, create a conversation and record activity | Add production privacy controls, abuse prevention, monitored delivery and recovery |
| Sales | Assign owners, follow up, exchange demo messages, price a proposal and record a client decision | Agree the production CRM, data ownership and real communication channels |
| Delivery | Convert acceptance into a project, organise a sprint and review assigned work | Validate real staff access, history and project-level permissions |
| Client review | Share version links, comment, request changes, approve and close the preview | Provision independent client identities, secure files, enforce revocation and retain evidence |
| Integrations | Enable simulations, inspect sample payloads and record test events | Configure live providers, consent, retry, reconciliation and monitoring |
| Storage | Local Node API with SQLite and a separate owner-only hosted D1 preview | Establish environment isolation, backup, restoration and operating procedures |

The [system map](http://127.0.0.1:4328/office/#ecosystem) shows the proposed production architecture alongside links to the modules that can be exercised. The proposed stack uses Next.js with Payload for the website, Goravel, Gorazana and React for operations, PostgreSQL for business records and object storage for files. The portal will need independent authentication and server-enforced project authorisation. No migration has been performed.

Documents currently hold version links. Finance supports a demo invoice register, Marketing supports campaign planning, Team shows assignments and Reporting provides a project export. Client tickets and team replies persist in the same demo database. Accounting, payment processing, file hosting and campaign delivery remain external production responsibilities.

The demonstration uses sample data. A saved proposal decision records a simulated result inside this workspace. It does not establish a contract. Switching profiles demonstrates how screens change. It provides no independent authentication or proof of client isolation.

## Verification and review

Use [the developer guide](../prototype/README.md) to run the build, API and browser checks. Record the exact revision, environment and results with each review. Have a reviewer complete the [walkthrough](Prototype-Walkthrough.md) without coaching and note where the next action was unclear. Repeat the public journey in French and on a phone.

Review proposed prices and the company origin story with the business owner before any public launch. Keep client names, real enquiries and commercial approval records in restricted storage.

## Earlier design reference

The [Sprint 1–4 gallery](review/README.md) and [design review](Design-Review.md) describe the original static prototype. That version compared Studio, Work and Institution, and its brief ended in a browser-only simulation. Its screenshots and test counts belong to that revision. Use the current build to assess live publishing and the business workflow.

The [original Scrum plan](Scrum-Plan.md) separates WordPress publishing and operational delivery into later sprints. Prototyping those capabilities early helps validate the workflow. The [WordPress handoff](WordPress.md) and [original roadmap](Roadmap.md) are retained as earlier planning documents. Confirm the production architecture before implementing either CMS path.
