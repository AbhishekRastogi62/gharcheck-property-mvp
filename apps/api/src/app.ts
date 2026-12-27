import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify, { type FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import type { Database } from "./db.js";
import { createProperty, getDocument, getDocuments, getEvidenceChecks, getProperties, getPropertyById, saveDocument, updateEvidenceCheck } from "./db.js";
import { analyzeDocumentText, extractDocumentText } from "./document-analysis.js";

const nationalReraUrl = "https://rera.mohua.gov.in/";
const reraDirectoryUrl = "https://www.mohua.gov.in/documents/acts-and-policies/rera-YDM4EzMtQWa";
const statePortals: Record<string, string> = {
  "Andhra Pradesh": "https://www.rera.ap.gov.in/", Assam: "https://rera.assam.gov.in/",
  Bihar: "https://rera.bihar.gov.in/", Chhattisgarh: "https://rera.cgstate.gov.in/",
  Delhi: "https://www.rera.delhi.gov.in/", Goa: "https://rera.goa.gov.in/reraApp/",
  Gujarat: "https://gujrera.gujarat.gov.in/", Haryana: "https://haryanarera.gov.in/",
  "Himachal Pradesh": "https://hprera.nic.in/", Karnataka: "https://rera.karnataka.gov.in/",
  Kerala: "https://rera.kerala.gov.in/", Maharashtra: "https://maharera.mahaonline.gov.in/",
  Rajasthan: "https://rera.rajasthan.gov.in/", "Tamil Nadu": "https://rera.tn.gov.in/",
  "Uttar Pradesh": "https://up-rera.in/View_projects.aspx", "West Bengal": "https://rera.wb.gov.in/",
};

const placeCache = new Map<string, { expires: number; value: unknown[] }>();
let lastPlaceRequestAt = 0;

function officialSources(state: string) {
  return {
    national: { name: "National RERA portal · Ministry of Housing and Urban Affairs", url: nationalReraUrl },
    state: { name: `${state} RERA authority`, url: statePortals[state] ?? nationalReraUrl },
    directory: { name: "Official state/UT RERA directory · MoHUA", url: reraDirectoryUrl },
    note: "These are official entry points. Project details open on the authority website; GharCheck does not claim an online match until the buyer compares the record there.",
  };
}

export function buildServer(db: Database, documentsDir = resolve(process.cwd(), "../../data/documents")): FastifyInstance {
  const server = Fastify({ logger: false, bodyLimit: 13 * 1024 * 1024 });
  void server.register(cors, { origin: ["http://127.0.0.1:5173", "http://localhost:5173"] });
  void server.register(multipart, { limits: { files: 1, fileSize: 12 * 1024 * 1024 } });

  server.get("/api/health", async () => {
    await db.query("SELECT 1");
    return { ok: true, database: "connected", mode: "local-mvp" };
  });

  server.get("/api/properties", async () => ({ properties: await getProperties(db) }));
  server.post<{ Body: Record<string, unknown> }>("/api/properties", async (request, reply) => {
    const fields = request.body;
    const required = ["projectName", "propertyType", "builderName", "city", "state", "address"];
    if (required.some((key) => typeof fields[key] !== "string" || !(fields[key] as string).trim())) {
      return reply.code(400).send({ error: "required_fields_missing", fields: required });
    }
    const trimmed = (key: string) => String(fields[key] ?? "").trim().slice(0, 240);
    const property = await createProperty(db, {
      projectName: trimmed("projectName"), propertyType: trimmed("propertyType"), builderName: trimmed("builderName"),
      city: trimmed("city"), state: trimmed("state"), address: trimmed("address"),
      reraNumber: trimmed("reraNumber"), surveyNumber: trimmed("surveyNumber"),
    });
    return reply.code(201).send({ property, checks: await getEvidenceChecks(db, property!.id as string), source: officialSources(property!.state as string) });
  });

  server.get<{ Params: { id: string } }>("/api/properties/:id", async (request, reply) => {
    const property = await getPropertyById(db, request.params.id);
    if (!property) return reply.code(404).send({ error: "property_not_found" });
    return { property, checks: await getEvidenceChecks(db, request.params.id), source: officialSources(String(property.state)) };
  });

  server.post<{ Params: { id: string; checkId: string }; Body: { status?: string; summary?: string; sourceUrl?: string } }>("/api/properties/:id/checks/:checkId", async (request, reply) => {
    const { status, summary, sourceUrl } = request.body;
    if (!["matched", "mismatch", "needs_review", "unavailable"].includes(status ?? "")) return reply.code(400).send({ error: "invalid_check_status" });
    if (typeof summary !== "string" || summary.trim().length < 5) return reply.code(400).send({ error: "review_note_required" });
    let safeSource: string | null = null;
    if (sourceUrl?.trim()) {
      try { const parsed = new URL(sourceUrl); if (!["https:", "http:"].includes(parsed.protocol)) throw new Error(); safeSource = parsed.toString(); }
      catch { return reply.code(400).send({ error: "invalid_source_url" }); }
    }
    const updated = await updateEvidenceCheck(db, request.params.id, request.params.checkId, {
      status: status as "matched" | "mismatch" | "needs_review" | "unavailable", summary: summary.trim().slice(0, 1000), sourceUrl: safeSource,
    });
    if (!updated) return reply.code(404).send({ error: "check_not_found" });
    return { check: updated, note: "This is a buyer-entered review note. GharCheck did not independently verify the source." };
  });

  server.get<{ Querystring: { state?: string } }>("/api/sources", async (request) => ({
    sources: officialSources(request.query.state ?? "India"), statePortals,
  }));

  // User-triggered place lookup, cached for 24 hours and never used as autocomplete.
  server.get<{ Querystring: { q?: string } }>("/api/places/search", async (request, reply) => {
    const query = (request.query.q ?? "").trim().slice(0, 100);
    if (query.length < 3) return reply.code(400).send({ error: "query_too_short" });
    const key = query.toLocaleLowerCase();
    const cached = placeCache.get(key);
    if (cached && cached.expires > Date.now()) return { places: cached.value, source: "OpenStreetMap / Nominatim", cached: true };
    const waitMs = 1000 - (Date.now() - lastPlaceRequestAt);
    if (waitMs > 0) await new Promise((resolveDelay) => setTimeout(resolveDelay, waitMs));
    lastPlaceRequestAt = Date.now();
    try {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", `${query}, India`);
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("addressdetails", "1");
      url.searchParams.set("limit", "5");
      const response = await fetch(url, {
        headers: { "User-Agent": "GharCheck-MVP/0.1 (local Indian property research application)", Accept: "application/json" },
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) return reply.code(502).send({ error: "place_source_unavailable", message: `OpenStreetMap responded ${response.status}. Try again or enter the address manually.` });
      const raw = await response.json() as Array<Record<string, unknown>>;
      const places = raw.map((item) => ({ displayName: item.display_name, latitude: item.lat, longitude: item.lon, type: item.type, osmType: item.osm_type, osmId: item.osm_id }));
      placeCache.set(key, { expires: Date.now() + 24 * 60 * 60 * 1000, value: places });
      return { places, source: "OpenStreetMap / Nominatim", cached: false, attribution: "© OpenStreetMap contributors" };
    } catch {
      return reply.code(502).send({ error: "place_source_unavailable", message: "Could not reach the public place search. Enter the address manually and open the official authority source." });
    }
  });

  server.get("/api/documents", async () => ({ documents: await getDocuments(db) }));
  server.get<{ Params: { id: string } }>("/api/documents/:id", async (request, reply) => {
    const document = await getDocument(db, request.params.id);
    if (!document) return reply.code(404).send({ error: "document_not_found" });
    return { document };
  });

  server.post("/api/documents", async (request, reply) => {
    const file = await request.file();
    if (!file) return reply.code(400).send({ error: "document_required" });
    const ext = extname(file.filename).toLowerCase();
    const accepted = new Set([".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg", ".webp"]);
    if (!accepted.has(ext)) return reply.code(415).send({ error: "unsupported_document_type", supported: [...accepted] });
    const buffer = await file.toBuffer();
    let extractedText: string;
    try {
      extractedText = await extractDocumentText(buffer, ext);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not read document";
      return reply.code(422).send({ error: "document_extraction_failed", message });
    }
    if (!extractedText) return reply.code(422).send({ error: "no_text_found", message: ext === ".pdf" ? "This PDF has no selectable text. Try a clear PNG/JPG scan or a text-based PDF." : "No readable text was found in this file." });
    const id = randomUUID();
    const storedName = `${id}${ext}`;
    await mkdir(documentsDir, { recursive: true });
    await writeFile(resolve(documentsDir, storedName), buffer, { flag: "wx" });
    const findings = analyzeDocumentText(extractedText);
    const document = await saveDocument(db, {
      id, originalName: basename(file.filename).replace(/[\x00-\x1f]/g, "").slice(0, 180), storedName,
      mimeType: file.mimetype, extractedText, findings,
    });
    return reply.code(201).send({ document });
  });

  return server;
}
