# Buyer journeys and sitemap · E01

A buyer should be able to explain the offer in their own words, open a relevant example and prepare a short enquiry. Use the [review sheet](Design-Review.md) to record what happened.

## Prototype routes

Replace `{lang}` with `en` or `fr`. Both locales use the same route keys. Each row below is relative to `/{lang}/`. For example, the French NGO study lives at `/fr/work/ngo/`. The comparison hub at `/concepts/` is a review tool.

| What visitors need | Path | What to verify |
| --- | --- | --- |
| Understand the offer | Locale home | All three services and a direct path to the brief |
| Compare designs | `concepts/studio/`, `concepts/work/`, `concepts/institution/` | Studio, portfolio and needs-led options each support the same buying journeys |
| Check what is included | `services/`, `services/identity/`, `services/technology/`, `services/environment/` | Problem, deliverables, handover and next step |
| Review a proposed solution | `work/`, `work/school/`, `work/ngo/`, `work/reception/` | Filter by service, open a concept, return and clear the filter |
| Understand the team and fit | `about/`, `sectors/`, `products/` | Discover, Develop, Deploy and accurate product status |
| Read practical guidance | `insights/`, `insights/brand-guide/`, `insights/handoffs/`, `insights/shared-desk/` | Open each article and return to the list |
| Prepare a brief | `contact/`, `privacy/` | Prototype limitations, local validation, correction and simulated completion |

Use fictional information throughout the review. Never enter a real child's details, applicant list or internal document.

## Two customer tests

Give the reviewer only the task in quotation marks. Observe the route they take, whether they require help and where the labels cause hesitation.

### School launch · English

“We open admissions in September. Families receive conflicting dates on our printed prospectus and website. Find out what Elcomware could supply and prepare a brief asking for consistent materials.”

1. Begin on the homepage. Find identity services and the school concept in either order.
2. Explain how a single set of admissions materials could help, what staff receive and how they would update it.
3. Start the brief. Choose identity and a new project. Give an objective, a timeframe and fictional contact details. Leave budget empty.
4. Trigger a missing required field. Correct the indicated field without losing the objective. Complete the simulation and explain whether a message left the browser.

### NGO redesign · French

« Nous souhaitons refaire notre site. Les associations qui déposent un dossier ne savent pas si leur demande a été reçue. Trouvez un exemple pertinent et préparez une demande pour simplifier ce parcours. »

1. Begin in French. Locate the technology offer and NGO concept. Distinguish illustrative work from a commissioned project.
2. Change to English on the detail page, check the same example is shown, then return to French.
3. Prepare a technology brief for an upgrade. Explain the current handoff problem and how staff should confirm receipt.
4. Select « Tester un échec d’envoi ». Retry, then download the brief. Check that accents are intact, the summary matches the original fields and no live request was sent.

For an additional furniture or workspace check, start at sectors, find the reception concept and identify a test that can be performed before ordering equipment.

## Release checks

- Repeat both journeys on a phone and with keyboard-only navigation. Verify focus is visible, menus can close and a long French title wraps.
- Visit an unknown path. Check the recovery link and confirm it leads to a working page.
- Inspect the network while interacting with the brief. No enquiry content should appear in request URLs, third-party services or request bodies.
- Use the review record for observed failures. Save sanitised screenshots only.
