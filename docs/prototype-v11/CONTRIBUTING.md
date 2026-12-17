# Contributing to Elcomware

## Pick a story

Use the [ordered backlog](docs/Scrum-Plan.md) and open a Sprint story issue. Include its ID in the issue, branch and pull request. For example, use `E17` and `feature/E17-language-tests`. Describe one observable outcome, agree its owner and record blockers before moving to Ready.

## Verify the prototype

Use Node 24 and run these commands from the repository root. Install Chromium once per Playwright version.

```sh
cd prototype
npm ci
npm run verify
npx playwright install chromium
npm run test:e2e
```

Run `npm run dev` from the same directory for local editing. Change source files under `prototype/src/` or reviewed assets under `prototype/public/`. Leave generated output out of commits. Include the lockfile when changing dependencies.

Walk the affected [buyer journeys](docs/Journeys.md). For layout changes, check both languages and themes at 360, 768 and 1440 px. Check keyboard navigation and long French labels. For enquiry changes, use fictional details and verify that the prototype sends no enquiry data.

## Request review

Link the issue, give reproducible checks and state what remains untested. For documentation changes, verify paths and links. Report risks, rollback steps and any outstanding owner decisions. Merge and release are separate decisions. Record design approval in the [review sheet](docs/Design-Review.md).

Treat issues, pull requests and attachments as public. Keep credentials, client details, private logs, backups and unlicensed media out of the repository. Report sensitive findings privately to the repository owner.
