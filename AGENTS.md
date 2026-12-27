# Repository guidance

## Project shape

- This is a local-first Indian property due-diligence MVP.
- `apps/web` is the React/Vite frontend; `apps/api` is the Fastify API and PGlite data layer.
- Keep property records, uploaded documents, and extracted text on the user's machine. Do not add cloud upload, analytics, or secret-bearing integrations without an explicit product decision.
- State RERA sites are separate and inconsistent. Never describe a manual comparison or portal link as an automated government verification.
- Document extraction and glossary prompts are informational only. Do not label documents, owners, or properties fraudulent or legally clear.

## Change and verification

- Keep the responsive interface usable at mobile widths and preserve visible keyboard focus.
- API changes should include or update tests in `apps/api/test`.
- Before completing implementation work, run `npm test` and `npm run build` from the repository root when dependencies are installed.
- Do not commit `.env`, `data/`, uploaded files, `node_modules/`, or build output.
- Use `npm run dev` for local development at `http://127.0.0.1:5173` (API at port 4000).
