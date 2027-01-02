# GharCheck · Codex evidence pack

**Release review · 2 January 2027**

[Production site](https://gharcheck-india-property.netlify.app/) · [Public repository](https://github.com/AbhishekRastogi62/gharcheck-property-mvp) · [Setup and source coverage](README.md) · [Repository instructions](AGENTS.md) · [GitHub Actions run](https://github.com/AbhishekRastogi62/gharcheck-property-mvp/actions/runs/53276154146)

## What changed

A buyer can start from a RERA record, compare seller details, record questions, review document wording and export a personal report. The earlier browser demo allowed free-form entries and only read TXT. The redesigned public directory lists authority-sourced projects only. Older personal records remain private to that browser.

## Eight stages

| Stage | Work and evidence |
| --- | --- |
| Understand | Reviewed the existing site, December evidence and [browser implementation](https://github.com/AbhishekRastogi62/gharcheck-property-mvp/tree/4a93b98). Identified missing state routing, inactive glossary analysis and one global checklist. The owner requested a new interface and RERA-only results across India. |
| Plan | Separate the public index from the buyer’s private workspace. Preserve previous records. Keep OCR local. Show source dates and distinguish unavailable coverage from an empty search. Compare explicit fields rather than predicting legal safety. |
| Build | [Implementation a62eacf](https://github.com/AbhishekRastogi62/gharcheck-property-mvp/commit/a62eacf) added the searchable registry, Netlify function, state selectors, responsive React interface, source-linked records, comparison, independent checklists, local readers and TXT reports. See [registry](registry), [import scripts](scripts) and [web source](apps/web/src). |
| Test | Nine API tests and five registry tests passed. TypeScript and Vite production build passed. Eight Playwright tests passed locally and against the deployed release. Test code lives in [API tests](apps/api/test), [registry tests](registry/test.mjs) and [browser tests](e2e/workspace.spec.ts). |
| Review | The first search briefly tried to format an undefined count. Reproduced in Chrome, fixed loading order and reran the suite. Excluded 13 more records bearing status warnings. Reviewed desktop, tablet and phone views. Verified source attribution, migration and project isolation. Compressed the header illustration for first load. |
| Document | Updated the README, coverage table, source and score limitations, setup, testing, data refresh instructions, repository guidance and this pack. |
| Ship | Pushed the implementation and [workflow ce7014b](https://github.com/AbhishekRastogi62/gharcheck-property-mvp/commit/ce7014b) to main. Verified the connected Netlify site and production registry responses. |
| Automate | [Verification workflow](.github/workflows/checks.yml) uses Node 24 on Ubuntu to install pinned dependencies, run tests, build both apps and run headless Chromium. [Run 53276154146](https://github.com/AbhishekRastogi62/gharcheck-property-mvp/actions/runs/53276154146) passed. Registry refresh remains operator-triggered so format changes and failed sources can be reviewed. |

## Reproduce the checks

Use Node 22.13+ and npm 10+ with Chrome installed. From the repository root run the following commands.

```powershell
npm ci
npm test
npm run build
npm run test:e2e
npm run dev:web
```

Visit http://127.0.0.1:5173. To run the same tests against the deployment, set the environment variable `SITE_URL` to the production URL before running the browser command.

- [UP lookup](https://gharcheck-india-property.netlify.app/.netlify/functions/registry?q=UPRERAPRJ918) returned ATS ALLURE. The browser test compares two matching values and one different promoter, saves 67%, reloads the review and verifies the report.
- [Karnataka lookup](https://gharcheck-india-property.netlify.app/.netlify/functions/registry?q=Sunflower%20Springs) returned Prestige Sunflower Springs.
- [MahaRERA lookup](https://gharcheck-india-property.netlify.app/.netlify/functions/registry?state=Maharashtra&live=1&q=lodha) returned 132 matches during verification. Results may change.
- Generated fictional PDF, DOCX and PNG fixtures produced a mortgage glossary match without third-party file requests. TXT rejection, review, reassignment and deletion passed. The browser reported a blocked inline script in Netlify’s injected toolbar iframe. The application tests passed with the existing policy.
- The checked-in index has 27,149 unique state and registration pairs across eight states. [Coverage and source URLs](README.md) detail first-page, historical and live sources. Other states and UTs use portal or directory links. The national directory is not a project-level data feed. No nationwide completeness or active-status claim is made.

## Project profiles and typeahead

The follow-up release adds a profile to every search result. Buyers can open it directly from suggestions. A separate coverage score measures which fields are available. It never evaluates the likelihood of fraud. See [score definitions and limitations](README.md) and [source mappings](scripts/reports.mjs). The score test iterates all 27,149 records. Matches on secondary tables supplied additional evidence for 20,009 records. Other cases show unknowns. UP completion page two returned maintenance. Karnataka name-only complaint candidates are labelled and excluded from the score.

The expanded local suite comprises nine API tests, seven registry tests and ten browser tests, including mobile typeahead, conflicting status reports and the distinction between possible and confirmed matches.

## Tools and boundaries

Codex based on GPT-6 inspected the repository, developed the application, wrote tests, ran PowerShell and npm commands, reviewed official portals, generated an original header illustration with the image generation tool, checked screenshots, pushed Git commits and verified deployment. No AI model processes buyer documents in the app. OCR uses Tesseract’s English model. The glossary is rule-based. The exact image model and earlier chat-by-chat model routing were not available.

The record comparison percentage measures matching fields only. No score establishes legitimacy, title or investment safety. Personal notes and extracted text stay in local browser storage. Typed queries reach the backend. Selecting Maharashtra also sends typed terms to MahaRERA. The repository excludes raw fetched HTML, private workspaces, uploads, credentials and generated browser profiles.

The first repository commit is dated 27 December 2026. This pack records observed work and test outcomes. Challenge eligibility, originality and the participant’s exact one-month window have not been independently certified.
