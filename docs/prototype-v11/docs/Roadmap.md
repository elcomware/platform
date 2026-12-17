# Release roadmap · Sprints 5–12

[Scrum-Plan.md](Scrum-Plan.md) contains the ordered stories. This handoff records responsibilities, dependencies and observable exit conditions. The roles below are proposed. Assign named owners privately at planning.

| Sprint | Accountable lead | Entry condition | Evidence for review |
| --- | --- | --- | --- |
| 5 · E20–E23 | WordPress developer | Design decision, routes, reference captures and a clean Laragon instance | Reinstall from a clean database, switch themes without losing records and restore one page revision |
| 6 · E24–E27 | Content lead | Working theme and plugin | EN/FR editorial walkthrough, permission matrix, paired URLs and approved public media |
| 7 · E28–E31 | Sales lead | Approved fields, inbox owner and test destination | Valid, invalid and duplicate submissions, failed delivery, retry and a tracked follow-up |
| 8 · E32–E35 | Release lead | Staging accepted and hosting ready | Restore rehearsal, regression results, deployment approval and a verified test enquiry |
| 9 · E36–E38 | Technical lead | Signed ownership map and fictional test organisations | Role matrix, working authentication pilot, isolation tests and reviewed workspace screens |
| 10 · E39–E41 | Delivery lead | Restricted pilot and approved sales handoff | One accepted opportunity creates one project even after retry. Run a sprint and inspect My Work |
| 11 · E42–E44 | Client service lead | Reliable project permissions | Invite, revoke, review, approve and retrieve a version. Confirm internal notes remain private |
| 12 · E45–E47 | Operations lead | Pilot feedback and integration owners | Recovery drill, access retest, Slack alerts, GitHub links, integration retry test and recorded rollout decision |

## Release 1 · WordPress

Keep local, staging and production independent. Place WordPress core in Laragon's web root on Windows. Version the theme and plugin as described in the [content map](WordPress.md). Restrict staging access, send messages only to a test destination and exclude staging from indexing. Use separate credentials for each environment.

Before collecting data, agree on the fields, purpose, retention, access and deletion procedure. Verify the notice against the actual delivery path. Keep enquiry text out of analytics and public logs. Record delivery failures with an identifier, owner and retry status. If CRM integration is delayed, demonstrate a monitored inbox and manual follow-up procedure and leave E29 open.

Before deployment, record the previous release, back up the database and media, restore to staging and repeat both [buyer journeys](Journeys.md). Confirm HTTPS, search indexing, redirects, email delivery and ownership of post-launch support. The Product Owner makes the go-live decision.

If a critical journey breaks, pause affected submissions, restore the last working versions of theme and plugin, and reconcile any new enquiries before database recovery. Confirm receipt with a permitted test. For suspected data exposure, restrict access, preserve the incident record privately and involve the responsible owner. Review logs and unresolved failures after 24 hours and seven days.

## Release 2 · private operations pilot

| System | Owns | Boundary |
| --- | --- | --- |
| WordPress | Public pages, publishing roles and permitted public examples | No client workspace credentials or private files |
| CRM, provisionally HubSpot | Contacts, organisations, opportunities and commercial follow-up | On acceptance, send only the approved project fields and a stable source reference |
| Operations workspace | Projects, sprint work, assignments, internal notes and audit history | Enforce access on each record. Use a separate deployment, storage and identity boundary |
| Client portal | Client-facing views of approved project materials and decisions | Check membership on every view and download, including revoked accounts |
| Integration workers | Provider identifiers, retries and reconciliation | Keep credentials private. Prefer links over forwarding customer content |

For Sprint 12, test Slack alerts and GitHub links using restricted accounts. If demand supports E46, pick a single additional workflow. An Asana pilot can mirror one assigned task while the workspace remains authoritative. A WhatsApp Business pilot can send a permitted update linked to a project. Check recipient preferences and opt-out handling first. A preferred contact selection in a demo authorises no messages.

At Sprint 9, stage the pilot with two fictional clients. Test the same resource as a project lead, contributor, invited client, unrelated client and revoked user. Repeat for attachments, comments and approval history. At Sprint 12, disable an integration, replay the same event and recover a backup. Verify no duplicate project is created and public publishing remains available.

## Handoff record for each release

Capture the revision, environment, release owner, acceptance evidence, open defects and mitigations, recovery point, rollback owner, communication owner, decision and next review. Publish only sanitised evidence. Keep credentials, customer details and deployment access instructions in restricted storage.
