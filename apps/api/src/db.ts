import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";

export type Database = PGlite;
export type PropertyRow = {
  id: string; propertyType: string; projectName: string; builderName: string; city: string; state: string;
  address: string; reraNumber: string | null; surveyNumber: string | null; isDemo: boolean;
};

export function createDatabase(dataDir?: string): Database {
  return dataDir ? new PGlite(dataDir) : new PGlite();
}

export async function initializeDatabase(db: Database): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS property_cases (
      id TEXT PRIMARY KEY,
      property_type TEXT NOT NULL,
      project_name TEXT NOT NULL,
      builder_name TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      address TEXT NOT NULL,
      rera_number TEXT,
      survey_number TEXT,
      is_demo BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS evidence_checks (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL REFERENCES property_cases(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('matched', 'mismatch', 'needs_review', 'unavailable', 'demo_only')),
      summary TEXT NOT NULL,
      source_name TEXT,
      source_url TEXT,
      checked_at TIMESTAMPTZ
    );

    CREATE INDEX IF NOT EXISTS evidence_checks_property_id_idx ON evidence_checks(property_id);

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      property_id TEXT REFERENCES property_cases(id) ON DELETE SET NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      extracted_text TEXT NOT NULL,
      findings JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function seedDemoData(db: Database): Promise<void> {
  const sample = await db.query<{ id: string }>(
    "SELECT id FROM property_cases WHERE id = $1",
    ["demo-pune-001"],
  );
  if (sample.rows.length > 0) {
    await db.query(
      "UPDATE evidence_checks SET summary=$1 WHERE id='demo-check-docs'",
      ["No document is attached to this fictional sample case. Upload a buyer-provided document to review its wording."],
    );
    return;
  }

  await db.query(
    `INSERT INTO property_cases
      (id, property_type, project_name, builder_name, city, state, address, rera_number, survey_number, is_demo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)`,
    [
      "demo-pune-001",
      "Apartment",
      "Maple Grove (sample project)",
      "Example Homes Pvt Ltd (sample builder)",
      "Pune",
      "Maharashtra",
      "Wakad, Pune (sample location)",
      "DEMO-MH-0001",
      "DEMO-SURVEY-42",
    ],
  );

  await db.query(
    `INSERT INTO evidence_checks (id, property_id, category, status, summary, source_name)
     VALUES
       ($1, $2, 'Project registration', 'demo_only', 'Sample row only. No live RERA lookup has been performed.', 'Demo fixture'),
       ($3, $2, 'Land record', 'unavailable', 'No official parcel record is connected in Phase 1.', 'Not connected'),
       ($4, $2, 'Document review', 'needs_review', 'No document is attached to this fictional sample case. Upload a buyer-provided document to review its wording.', 'Not connected')`,
    ["demo-check-rera", "demo-pune-001", "demo-check-land", "demo-check-docs"],
  );
}

export async function getProperties(db: Database): Promise<PropertyRow[]> {
  const result = await db.query<PropertyRow>(
    `SELECT id, property_type AS "propertyType", project_name AS "projectName",
            builder_name AS "builderName", city, state, address,
            rera_number AS "reraNumber", survey_number AS "surveyNumber", is_demo AS "isDemo"
     FROM property_cases ORDER BY created_at DESC`,
  );
  return result.rows;
}

export async function getPropertyById(db: Database, id: string): Promise<PropertyRow | null> {
  const result = await db.query<PropertyRow>(
    `SELECT id, property_type AS "propertyType", project_name AS "projectName",
            builder_name AS "builderName", city, state, address,
            rera_number AS "reraNumber", survey_number AS "surveyNumber", is_demo AS "isDemo"
     FROM property_cases WHERE id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function getEvidenceChecks(db: Database, propertyId: string) {
  const result = await db.query(
    `SELECT id, category, status, summary, source_name AS "sourceName", source_url AS "sourceUrl", checked_at AS "checkedAt"
     FROM evidence_checks WHERE property_id = $1 ORDER BY category`,
    [propertyId],
  );
  return result.rows;
}

export async function updateEvidenceCheck(db: Database, propertyId: string, checkId: string, input: {
  status: "matched" | "mismatch" | "needs_review" | "unavailable"; summary: string; sourceUrl: string | null;
}) {
  const result = await db.query(
    `UPDATE evidence_checks SET status=$3, summary=$4, source_url=$5,
       checked_at=CASE WHEN $3 = 'needs_review' THEN NULL ELSE NOW() END
     WHERE id=$1 AND property_id=$2
     RETURNING id, category, status, summary, source_name AS "sourceName", source_url AS "sourceUrl", checked_at AS "checkedAt"`,
    [checkId, propertyId, input.status, input.summary, input.sourceUrl],
  );
  return result.rows[0] ?? null;
}

export async function createProperty(db: Database, input: {
  propertyType: string; projectName: string; builderName: string; city: string;
  state: string; address: string; reraNumber?: string; surveyNumber?: string;
}) {
  const id = randomUUID();
  await db.query(
    `INSERT INTO property_cases
      (id, property_type, project_name, builder_name, city, state, address, rera_number, survey_number, is_demo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE)`,
    [id, input.propertyType, input.projectName, input.builderName, input.city, input.state,
      input.address, input.reraNumber || null, input.surveyNumber || null],
  );
  await db.query(
    `INSERT INTO evidence_checks (id, property_id, category, status, summary, source_name)
     VALUES ($1,$2,'Project registration','needs_review','Open the state authority source and compare the registration number, project name, promoter, status and dates. GharCheck has not confirmed this record.','Official authority lookup'),
            ($3,$2,'Promoter details','needs_review','Compare the exact legal promoter name and registration details with the official filing.','Official authority lookup'),
            ($4,$2,'Land parcel','needs_review','Compare survey or plot numbers and the project location with official land and approval records.','Official land / planning authority')`,
    [randomUUID(), id, randomUUID(), randomUUID()],
  );
  return getPropertyById(db, id);
}

export async function saveDocument(db: Database, input: {
  id: string; propertyId?: string; originalName: string; storedName: string;
  mimeType: string; extractedText: string; findings: unknown[];
}) {
  await db.query(
    `INSERT INTO documents (id, property_id, original_name, stored_name, mime_type, extracted_text, findings)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [input.id, input.propertyId || null, input.originalName, input.storedName, input.mimeType,
      input.extractedText, JSON.stringify(input.findings)],
  );
  return getDocument(db, input.id);
}

export async function getDocuments(db: Database) {
  const result = await db.query(
    `SELECT id, property_id AS "propertyId", original_name AS "originalName", mime_type AS "mimeType",
            findings, created_at AS "createdAt", length(extracted_text) AS "characters"
     FROM documents ORDER BY created_at DESC`,
  );
  return result.rows;
}

export async function getDocument(db: Database, id: string) {
  const result = await db.query(
    `SELECT id, property_id AS "propertyId", original_name AS "originalName", mime_type AS "mimeType",
            extracted_text AS "extractedText", findings, created_at AS "createdAt"
     FROM documents WHERE id = $1`, [id],
  );
  return result.rows[0] ?? null;
}
