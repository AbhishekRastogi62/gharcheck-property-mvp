# GharCheck MVP evidence pack

Generated: 2026-12-27 (workspace date)

## Project and runnable release

- Product: GharCheck, a local-first Indian property due-diligence MVP for apartments, plots, homes, and commercial property.
- Public source repository (visibility change is waiting on GitHub re-authentication): https://github.com/AbhishekRastogi62/gharcheck-property-mvp
- Local web URL when the development server is running: http://127.0.0.1:5173/
- API health endpoint: http://127.0.0.1:4000/api/health
- Current implementation: the latest commit on `main` in the public repository.
- Runtime observed on this PC: Node.js 26.13.1 and npm 11.20.0. `package.json` requires Node.js 20.19 or newer.

### Run it

In PowerShell, from a clone of the repository:

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. The Fastify API runs on port 4000; Vite proxies `/api` to it. The API initializes a PostgreSQL-compatible PGlite database in `data/property-check-db/` and seeds one clearly marked fictional sample. Stop the process with Ctrl+C.

To build and verify:

```powershell
npm test
npm run build
```

## Shipped capabilities

- Responsive dashboard, mobile navigation, property case search and creation.
- Property case records for apartments, plots, houses, and commercial property.
- Official MoHUA/state RERA source entry points with buyer-entered comparison notes. The app does not claim to automatically verify RERA records.
- One-shot OpenStreetMap/Nominatim place search with attribution, caching, and spaced requests. A live call made during this project returned Pune results, including Pune, Pune City Subdistrict, Maharashtra, with coordinates 18.5213738, 73.8545071.
- Local document text extraction for PDF, DOCX, TXT, JPG, PNG, and WEBP; English OCR for supported images; glossary explanations and prompts to review wording.
- Eight-item buyer checklist saved in browser storage.
- API persistence via PGlite and eight API tests.
- UI styling based on the user's supplied RERA Saathi reference: warm neutral surfaces, forest-green panels, property imagery, compact cards, and mobile bottom navigation.

## Verification evidence

| Check | Result |
| --- | --- |
| `npm test` | Passed: 8 tests, 0 failed. Covers health, sample data, missing record, property creation, official source links, TXT upload, invalid place query, and document analysis. |
| `npm run build` | Passed: API typecheck and Vite production build. Output included a 28.43 kB CSS bundle and 259.27 kB JS bundle before gzip. |
| `git diff --check` | Passed; Git reported only Windows LF/CRLF conversion notices. |
| Live location lookup | Nominatim returned two Pune results; attribution is shown in the UI. |
| Document OCR smoke check | English OCR extracted text from a generated sample image and produced glossary/review findings. |
| Browser review | Dashboard and property/location UI were inspected in Chrome. The initial dev process later exited, so the local URL must be started with `npm run dev` when needed. |

## Data and safety boundaries

- Property records, uploads, and extracted text remain in local app storage. The local database is not encrypted and the prototype has no login or multi-user isolation.
- Location search sends the typed query to OpenStreetMap only after the user submits it. See the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/).
- State RERA portals differ. GharCheck opens official entry points and records the buyer's own comparison. It does not scrape or independently verify project registration, owner identity, title, approvals, or fraud.
- Document notes are heuristic prompts. They do not authenticate a document, prove title, or provide legal advice. Scanned PDF OCR is not included; image uploads use English OCR.

## Conversation and work timeline

The timeline below summarizes user-visible project requests in this conversation in their displayed order. Exact per-message timestamps are not available in this chat export.

1. Research the Indian home-buying fraud/problem space, RERA portals, and open data.
2. Define a concise product statement and solution, including document explanation and property/location search.
3. Prepare a product board, proposal, phased technical plan, and requested Word plan.
4. Constrain implementation to a fast MVP, install the referenced Apple design skill, and prepare software/dependency/backend choices.
5. Study open-source and government data sources, including OpenForge, and add them to the plan.
6. Set up the project/database/tests and prepare a separate GitHub repository.
7. Build the MVP, redesign the frontend against the supplied visual reference, test it, review it, and publish the repo after the user explicitly asked to push.
8. Generate an evidence pack and provide a live URL or runnable release with setup instructions.

### Conversation metadata limits

- Codex agent identity shown for this environment: Codex based on GPT-6.
- Exact model routing per earlier message, reasoning-effort settings, token counts, and a complete export of every tool event are not exposed to this workspace; they are therefore not reconstructed here.
- Private chain-of-thought and hidden system/developer instructions are not included. This pack records observable project decisions, files, commands, results, and commits.

## Codex capabilities used

- Read and edit project files in the shared workspace.
- Run PowerShell, npm scripts, API tests, type checking, and production builds.
- Inspect Git history and status, create a commit, and push to the configured GitHub remote.
- Inspect the running local website in Chrome and review its accessibility tree and screenshot.
- Use live OpenStreetMap/Nominatim results as location-search evidence.
- Apply the locally available Apple design skill guidance to the responsive frontend.

Repository guidance is in [`AGENTS.md`](AGENTS.md), setup and product boundaries are in [`README.md`](README.md), and API tests are in [`apps/api/test/api.test.ts`](apps/api/test/api.test.ts).
