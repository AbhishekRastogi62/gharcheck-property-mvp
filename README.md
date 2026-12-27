# GharCheck · local property due diligence MVP

GharCheck helps an Indian homebuyer organize property details, compare those details with official records, and read common legal wording in documents. It is a local single-user prototype.

## Start

- Node.js 20.19 or newer (tested on Node 26.13.1)
- npm 10 or newer

```powershell
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The Fastify API listens at `127.0.0.1:4000` and the web server proxies `/api` calls to it.

## What works

- Save property cases for apartments, plots, houses, and commercial property.
- Search saved cases by project, promoter, city, address, RERA number, or survey number.
- Submit one deliberate place search to OpenStreetMap and use the result to fill an address. This is not autocomplete. The app caches results for 24 hours and spaces public Nominatim calls by at least one second.
- Open the MoHUA national RERA portal and supported state authority entry points. Where a state-specific address is not configured, the app opens the national portal and directory.
- Record a buyer-entered comparison note for registration, promoter, and land checks. “Matches” means the buyer recorded a match; GharCheck did not independently verify it.
- Upload PDF, DOCX, TXT, JPG, PNG, or WEBP. The app extracts text locally; images use English OCR. A small rule based glossary explains common terms and surfaces phrases to review.
- Use an eight-step buyer checklist. Its completion is saved in this browser.

## Data and privacy boundaries

Property cases, uploaded files, and extracted text are stored on this laptop in `data/property-check-db/` and `data/documents/`. Documents are not sent to an AI service. The local data folders are not encrypted by this app and there is no login or multi-user isolation, so use this prototype only on a device you control.

Place search sends the entered location text to the public OpenStreetMap Nominatim service when you press Search. Its results include `© OpenStreetMap contributors` attribution. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/); this MVP does not implement autocomplete or bulk search.

Indian RERA project records are published through state and UT authorities with different portals and formats. This MVP does not scrape or automatically query project records. It links to official authority sources so the buyer can compare the registration number, phase, promoter, status, and dates directly. The [MoHUA unified portal](https://rera.mohua.gov.in/) and [official authority directory](https://www.mohua.gov.in/documents/acts-and-policies/rera-YDM4EzMtQWa) are available from the app. A RERA registration or document scan alone cannot establish title or guarantee a transaction is fraud free.

OCR and glossary notes can be incomplete or wrong. They do not authenticate signatures, establish ownership, or provide legal advice. Scanned PDF OCR is not included; upload an image of a page or a text-based PDF.

## Database and API

PGlite embeds a PostgreSQL-compatible database in Node.js. The API creates the schema and fictional sample record at startup. To seed or refresh that record explicitly:

```powershell
npm run db:seed
```

- `GET /api/health`
- `GET /api/properties`
- `POST /api/properties`
- `GET /api/properties/:id`
- `POST /api/properties/:id/checks/:checkId`
- `GET /api/places/search?q=Pune`
- `GET /api/sources?state=Uttar%20Pradesh`
- `POST /api/documents`
- `GET /api/documents`
- `GET /api/documents/:id`

## Verify

```powershell
npm test
npm run build
```

The tests cover the database, property creation and review notes, official source links, document extraction and glossary findings, and invalid place-search input. A separate live smoke test confirmed Nominatim returned Pune results and English OCR extracted text from a generated sample image.
