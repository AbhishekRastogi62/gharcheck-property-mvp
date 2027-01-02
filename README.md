# GharCheck

[Open GharCheck](https://gharcheck-india-property.netlify.app/) · [Evidence pack](EVIDENCE_PACK.md)

GharCheck lets an Indian homebuyer find an authority-listed project, compare a seller's claims and save questions for a lawyer. The public search only returns records derived from RERA sources. It does not list self-submitted projects. Historical registrations may have lapsed or changed.

## Try it

1. Search for `UPRERAPRJ918` or select Karnataka and search for `Sunflower Springs`.
2. Type two characters for live suggestions. Choose a suggestion to open **Project details** or choose **Save & review**. Open the linked authority list and confirm the exact phase, registration status and relevant dates.
3. Enter the seller's project name, registration number and promoter where available. Save the comparison. A score of 67% means two of three strings matched. Each available field has equal weight. Differences in case and extra spaces are ignored. There is no score until all available fields are entered.
4. Add review notes, link a redacted document, tick the property checklist and download the text report. Save a second record for side-by-side comparison.

The percentage measures agreement between text fields. It cannot establish project legitimacy, valid title, a seller's identity, current approval or investment safety. A missing search result has no legal meaning. Review original records with a qualified local professional.

## Reading a project profile

Search updates after a short pause. Typed terms go to the GharCheck backend. With Maharashtra selected, typed terms also go to the authority. Enter only public project information. The other state searches use the dated index. Open a matching result from search again to update its saved profile.

**Evidence coverage** awards 20 points each for an indexed registration, other records with the same promoter name in the same state, a published project date, a status record and a registration-linked complaint or order count. Coverage can reach 100 even with adverse records. Treat the flags separately. This score never estimates legitimacy or developer quality. Seller agreement is a separate comparison.

- All results include a record profile. At import, 20,009 of 27,149 indexed records had at least one additional status, date, document link or complaint signal. Available sources and dates appear beside the evidence. A name match across projects does not independently establish company identity. Historical and conflicting entries remain visible.
- [Karnataka completion applications](https://rera.karnataka.gov.in/viewAllCompletedProjects) are distinct from completion certificates. [Karnataka filings](https://rera.karnataka.gov.in/viewAllComplaintDetails) joined on a unique project and promoter name are marked possible and excluded from scoring. [Chhattisgarh final orders](https://rera.cgstate.gov.in/ComplaintDocs_final_order_section_all.aspx) are grouped by registration and distinct complaint number. Latest refers to the newest matched date in the available report. A filing or order does not establish misconduct.
- [Maharashtra](https://www.maharera.maharashtra.gov.in/project-complaint-report) complaint data and [UP](https://www.up-rera.in/) completion records cover only the first available page. UP returned maintenance on pagination. Haryana registration dates and document links do not establish delivery. Missing sources are unknown. No personal complainant names, raw submissions or case files are included.
- Run `node scripts/up-completions.mjs` separately for the optional UP completion pages. If the authority is unavailable, inspect the partial results and dates. `node scripts/evidence.mjs` compiles only matching fields from cached public tables. See `scripts/reports.mjs` for the source list.

## Run locally

Use Node.js 22.13+ (24 recommended) and npm 10+.

```sh
npm ci
npm run dev:web
```

Open http://127.0.0.1:5173. The Vite middleware runs the same registry search module as the Netlify function. The checked-in index works without a database or API key. Use a current Chrome or Chromium browser. A static file server alone cannot run the registry backend.

```sh
npm test
npm run build
npm run test:e2e
```

Local browser tests use installed Chrome. On Linux without Chrome, install Playwright Chromium with `npx playwright install --with-deps chromium` and set `CI=true` for the tests. Set `SITE_URL` to check a deployed instance. The tests use disposable browser contexts. GitHub Actions runs the test and build sequence on pushes and pull requests.

## Coverage on 2 January 2027

All 36 state and UT selections have an authority or [ministry directory](https://www.mohua.gov.in/documents/acts-and-policies/rera-YDM4EzMtQWa) link. **Project-level coverage is partial.** Each indexed group stores its source URL and retrieval date. The index contains 27,149 distinct state and registration pairs.

| Authority | Saved records | Scope |
| --- | ---: | --- |
| [Karnataka](https://rera.karnataka.gov.in/viewAllProjects) | 9,144 | Project list with PRM identifiers |
| [Tamil Nadu](https://rera.tn.gov.in/building/list-project) | 8,885 | Named projects from historical building and layout lists. Promoter contact blocks excluded |
| [Uttar Pradesh](https://www.up-rera.in/frm_allprojectdistrictwise.aspx?districtname=LUCKNOW) | 4,366 | Public project tables for the 75 districts in the authority selector |
| [Chhattisgarh](https://rera.cgstate.gov.in/Approved_project_List.aspx) | 1,842 | Approved project table |
| [Haryana](https://haryanarera.gov.in/) | 1,732 | Gurugram and Panchkula authority tables |
| [Assam](https://rera.assam.gov.in/admincontrol/registered_projects/1) | 1,161 | Registered project table |
| [Maharashtra](https://www.maharera.maharashtra.gov.in/projects-search-result) | 10 | First-page fallback. Select Maharashtra to query the official search by name or ID with pagination |
| [Bihar](https://rera.bihar.gov.in/RegisteredPP.aspx) | 9 | First-page subset only |

All-state results use the saved index. A separate live MahaRERA search sends the query to the authority and may be unavailable. No CAPTCHA bypass, private records or third-party property listings are used. The importer filters some explicit adverse statuses and malformed records. It cannot confirm that the remaining records are active.

## Architecture and maintenance

- Netlify builds the repository root using `netlify.toml`. The public GET endpoint `/.netlify/functions/registry?q=ATS&state=Uttar%20Pradesh&page=1` returns up to ten results, source dates, counts and pagination. Only the Maharashtra filter with `live=1` calls an external registry. No private notes, files or seller comparisons belong in a search query.
- To refresh, review the public sources and applicable terms, then run `npm run registry:refresh` from the root. This paced process may take several minutes. Raw responses stay in ignored `work/`. Review counts, field mappings, source URLs and failures before committing the new index. A source can change markup or omit records. Check the source date for every group. No unattended publishing of refreshed data.
- The browser stores extracted text, file metadata, checklist progress and saved cases in local storage. This is per browser profile, unencrypted and subject to quota. Erasing site data removes it. Older shared checklist progress remains in General. Legacy personal cases stay separate from the official search. Optional location lookup in legacy editing sends the entered locality to OpenStreetMap.
- PDF.js reads selectable text up to 150 pages. Mammoth reads DOCX. Tesseract runs English OCR on JPG, PNG and WebP with locally served worker and language assets. Use page images for scanned PDFs. Limits are 12 MB per file and 500,000 extracted characters, subject to available storage. Use redacted inputs on a trusted device. Glossary matches are rules and may be wrong or incomplete.
- `npm run dev` also starts the separate local Fastify/PGlite prototype on 127.0.0.1:4000. Its legacy API, local uploads and seeded test fixture are independent of the published registry and browser workspace. Do not expose this local service publicly.
