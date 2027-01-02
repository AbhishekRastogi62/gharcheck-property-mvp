import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { buildServer } from "../src/app.js";
import { createDatabase, initializeDatabase, seedDemoData } from "../src/db.js";
import { analyzeDocumentText } from "../src/document-analysis.js";
import type { Database } from "../src/db.js";
import type { FastifyInstance } from "fastify";

describe("Phase 1 API and database", () => {
  let db: Database;
  let server: FastifyInstance;
  let documentsDir: string;

  before(async () => {
    db = createDatabase();
    await initializeDatabase(db);
    await seedDemoData(db);
    documentsDir = await mkdtemp(join(tmpdir(), "gharcheck-docs-"));
    server = buildServer(db, documentsDir);
    await server.ready();
  });

  after(async () => {
    await server.close();
    await db.close();
    await rm(documentsDir, { recursive: true, force: true });
  });

  it("reports the database connection", async () => {
    const response = await server.inject({ method: "GET", url: "/api/health" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true, database: "connected", mode: "local-mvp" });
  });

  it("returns the seeded demo property and checks", async () => {
    const response = await server.inject({ method: "GET", url: "/api/properties/demo-pune-001" });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.property.projectName, "Maple Grove (sample project)");
    assert.equal(body.property.isDemo, true);
    assert.equal(body.checks.length, 3);
  });

  it("returns 404 for an unknown property", async () => {
    const response = await server.inject({ method: "GET", url: "/api/properties/does-not-exist" });
    assert.equal(response.statusCode, 404);
    assert.equal(response.json().error, "property_not_found");
  });

  it("creates a buyer property case with checks that remain unverified", async () => {
    const response = await server.inject({ method: "POST", url: "/api/properties", payload: {
      projectName: "Real buyer input test", propertyType: "Plot", builderName: "Seller-provided name",
      city: "Noida", state: "Uttar Pradesh", address: "Sector 62", reraNumber: "UPRERAPRJTEST",
    } });
    assert.equal(response.statusCode, 201);
    const body = response.json();
    assert.equal(body.property.isDemo, false);
    assert.equal(body.checks.length, 3);
    assert.ok(body.checks.every((check: { status: string }) => check.status === "needs_review"));
    assert.equal(body.source.state.url, "https://up-rera.in/View_projects.aspx");
    const check = body.checks[0] as { id: string };
    const review = await server.inject({ method: "POST", url: `/api/properties/${body.property.id}/checks/${check.id}`, payload: {
      status: "mismatch", summary: "The promoter name differs from the official page.", sourceUrl: "https://up-rera.in/View_projects.aspx",
    } });
    assert.equal(review.statusCode, 200);
    assert.equal(review.json().check.status, "mismatch");
    assert.match(review.json().note, /buyer-entered/);
  });

  it("returns official source links without claiming a record is verified", async () => {
    const response = await server.inject({ method: "GET", url: "/api/sources?state=Maharashtra" });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.sources.state.url, "https://maharera.maharashtra.gov.in/");
    assert.equal(body.sources.national.url, "https://rera.mohua.gov.in/");
  });

  it("extracts a TXT upload and returns plain-language notes", async () => {
    const boundary = "gharcheck-test-boundary";
    const payload = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="sale-agreement.txt"',
      "Content-Type: text/plain",
      "",
      "The property is subject to a mortgage and litigation. Verify the undivided share and the power of attorney before signing.",
      `--${boundary}--`,
      "",
    ].join("\r\n");
    const response = await server.inject({ method: "POST", url: "/api/documents", headers: { "content-type": `multipart/form-data; boundary=${boundary}` }, payload });
    assert.equal(response.statusCode, 201, response.body);
    const document = response.json().document;
    assert.equal(document.originalName, "sale-agreement.txt");
    assert.ok(document.findings.some((finding: { label: string }) => finding.label === "Undivided share"));
    assert.ok(document.findings.some((finding: { kind: string }) => finding.kind === "attention"));
    assert.match(document.extractedText, /mortgage/);
  });

  it("rejects an empty place query without calling a public service", async () => {
    const response = await server.inject({ method: "GET", url: "/api/places/search?q=ab" });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error, "query_too_short");
  });

  it("explains legal terms and produces review prompts from document text", () => {
    const findings = analyzeDocumentText("The deed is subject to a mortgage and a court stay order.");
    assert.ok(findings.some((finding) => finding.label === "Charge or mortgage"));
    assert.ok(findings.some((finding) => finding.kind === "attention"));
  });
});
