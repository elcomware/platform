# Website prototype

Use Node 24. Start with `npm ci`, then `npm run dev`. The dev server listens locally. Use `npm run verify` for TypeScript and Astro diagnostics, the static build and a link check. Use `npm run preview` to inspect that build. The site assumes a domain root, such as `http://localhost:4321/`.

## Editing map

| Change | File or directory |
| --- | --- |
| Add a route, set a document title or pair languages | [Page generation](src/pages/%5B...path%5D.astro) and [404](src/pages/404.astro) |
| Shared navigation, footer, language and colour controls | [Site shell](src/layouts/Site.astro) |
| Compare designs and edit alternate homepages | [Homepage options](src/components/Home.astro) |
| Studio opening and manual slides | [Studio](src/components/Studio.astro) |
| English and French records | [Editorial data](src/data/editorial.ts) |
| Listing, detail, company and privacy templates | [Interior](src/components/Interior.astro) |
| Project brief and browser-only simulation | [Brief](src/components/Brief.astro) |
| Brand variables, typography and shared utilities | [Styles](src/styles/) |
| Local photos, fonts, logo variants and notices | [Public files](public/) and [asset register](../docs/Assets.md) |

Add new records to both locales with identical IDs. The build verifier rejects a missing translation. Unknown URLs use the bilingual 404 page. Keep locale pairing by ID when WordPress introduces translated slugs. The language switch carries only recognised service and goal query parameters. It discards typed form values when navigating to the paired page.

## Test and review

Run `npx playwright install chromium` once per browser version, then `npm run test:e2e`. Playwright rebuilds and serves the output on loopback port 4328. Run `npm run format:check` to check formatting or `npm run format` to apply it. The review suite is opt-in so regular runs leave screenshots unchanged.

For new screenshots in Windows Command Prompt, run the following from this directory. Check the diff and distinguish proposed references from accepted revisions.

```bat
set REVIEW_SHOTS=1
npm run test:e2e
set REVIEW_SHOTS=
```

On Linux or macOS use `REVIEW_SHOTS=1 npm run test:e2e`. Screenshots use sample data and go in `docs/review`. Never attach personal data or Playwright traces to public issues.
