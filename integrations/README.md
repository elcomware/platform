# Integration boundaries · planned

No connectors are active. The public prototype simulates enquiries locally. These are proposed handoffs for the [release roadmap](../docs/Roadmap.md).

| Stage | System | First test |
| --- | --- | --- |
| Sprint 7 | WordPress to the agreed CRM | Deliver a fictional enquiry once, retry the same event and verify one record with a follow-up owner |
| Sprint 10 | CRM to workspace | Turn one accepted opportunity into one project and reconcile a repeated handoff |
| Sprint 12 | Slack and GitHub | Send a permitted project alert and link a development issue without exposing internal notes |
| Sprint 12, optional | Asana or WhatsApp Business | Choose one workflow, then test a task mirror or a permitted client update and verify revocation |

For each connector, document its owner, allowed fields, source of truth, event identifier, retry limit and manual recovery route. Use separate test credentials held outside source control. Keep delivery records limited to identifiers and status. Check recipient permissions before sending or retrying. Disable a failing connector without blocking public publishing.
