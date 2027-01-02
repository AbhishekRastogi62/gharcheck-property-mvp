import { analyzeDocumentText } from "../../../shared/glossary";
import { officialSources } from "../../../shared/sources";
import { checklistItems, emptyForm } from "./fields";

export const sections = [
  "Registration and phase",
  "Promoter identity",
  "Land and survey numbers",
  "Plans and approvals",
  "Agreement and payments",
];
export const statuses = {
  needs_review: "Needs review",
  matched: "Matches",
  mismatch: "Difference found",
  unavailable: "Record unavailable",
};
export type Note = { summary: string; status: keyof typeof statuses; sourceUrl: string; checkedAt: string };
type EventRow = {
  code: string;
  label: string;
  day: string | null;
  count: number | null;
  url: string;
  date: string;
  concern: boolean;
};
export type Profile = {
  score: number;
  covered: string[];
  events: EventRow[];
  flags: string[];
  hasStatus: boolean;
  hasDate: boolean;
  siblings: null | {
    total: number;
    complete: number;
    flagged: number;
    examples: { name: string; id: string; complete: boolean; flag: boolean }[];
  };
};
export type Listing = {
  profile?: Profile;
  reraNumber: string;
  state: string;
  city: string;
  projectName: string;
  builderName: string;
  propertyType: string;
  source: string;
  asOf: string;
};
export type Claims = Pick<Listing, "reraNumber" | "projectName" | "builderName">;
export function match(record: Listing, claims: Claims) {
  const norm = (value: string) => value.trim().replace(/\s+/g, " ").normalize("NFC").toLowerCase();
  const fields = (["reraNumber", "projectName", "builderName"] as const).filter((k) => !!record[k]);
  const matches = fields.filter((k) => norm(record[k]) === norm(claims[k]));
  const complete = fields.every((k) => claims[k].trim());
  return { fields, matches, score: complete ? Math.round((100 * matches.length) / fields.length) : null };
}
export type Property = typeof emptyForm & {
  id: string;
  isDemo: boolean;
  listing?: Listing;
  claims?: Claims;
  notes: Record<number, Note>;
  progress: boolean[];
};
export type Doc = {
  id: string;
  propertyId: string;
  originalName: string;
  extractedText: string;
  createdAt: string;
};
export type Workspace = { properties: Property[]; docs: Doc[]; general: boolean[]; active: string };
export const blank = () => checklistItems.map(() => false);
export const newCase = (fields: typeof emptyForm): Property => ({
  ...fields,
  id: crypto.randomUUID(),
  isDemo: false,
  notes: {},
  progress: blank(),
});
export const count = (progress: boolean[]) => progress.filter(Boolean).length;
export const key = "gharcheck-v2";
export const sampleText =
  "Fictional sale agreement excerpt. The carpet area is 78 square metres. A mortgage is mentioned in the schedule of property. The seller will supply an occupancy certificate and a copy of the power of attorney.";

export function load(storage: Storage): Workspace {
  const saved = storage.getItem(key);
  if (saved) {
    const data = JSON.parse(saved) as Workspace;
    if (
      !Array.isArray(data.properties) ||
      !Array.isArray(data.docs) ||
      !Array.isArray(data.general) ||
      !data.properties.every((p) => p.id && Array.isArray(p.progress) && p.notes)
    )
      throw Error("Invalid workspace");
    return data;
  }
  const read = (name: string) => JSON.parse(storage.getItem("gharcheck-" + name) ?? "[]");
  if (!["properties", "documents", "checklist"].some((k) => storage.getItem("gharcheck-" + k) !== null))
    return { properties: [], docs: [], general: blank(), active: "" };
  const properties = read("properties").map((p: Property) => {
    const notes: Property["notes"] = {};
    read("checks-" + p.id).forEach((n: Note, i: number) => {
      if (n.checkedAt) notes[i] = n;
    });
    return {
      ...p,
      notes,
      progress: blank(),
      reraNumber: p.reraNumber ?? "",
      surveyNumber: p.surveyNumber ?? "",
    };
  });
  const old = read("checklist");
  const general = blank().map((_, i) => old[i] === true);
  const docs = read("documents").map((d: Doc) => ({ ...d, propertyId: "" }));
  return { properties, docs, general, active: general.some(Boolean) ? "" : (properties[0]?.id ?? "") };
}
export function persist(storage: Storage, data: Workspace) {
  storage.setItem(key, JSON.stringify(data));
  for (const k of Object.keys(storage))
    if (/^gharcheck-(properties$|documents$|checklist$|checks-)/.test(k)) storage.removeItem(k);
}
export function removeCases(data: Workspace, ids: string[]): Workspace {
  const properties = data.properties.filter((p) => !ids.includes(p.id));
  return {
    ...data,
    properties,
    active: ids.includes(data.active) ? (properties[0]?.id ?? "") : data.active,
    docs: data.docs.filter((d) => !ids.includes(d.propertyId)),
  };
}
export function report(p: Property, docs: Doc[]) {
  return [
    "GHARCHECK  /  BUYER REVIEW",
    p.isDemo ? "FICTIONAL SAMPLE" : "Personal notes",
    new Date().toLocaleDateString("en-IN"),
    "",
    p.projectName + " · " + p.propertyType,
    p.builderName,
    [p.address, p.city, p.state].filter(Boolean).join(", "),
    "RERA number — " + (p.reraNumber || "Missing"),
    "Survey number — " + (p.surveyNumber || "Missing"),
    officialSources(p.state).state.url,
    p.listing ? "RERA source (" + p.listing.asOf + ") " + p.listing.source : "Personal entry",
    p.listing && p.claims
      ? "Seller details matched " +
        match(p.listing, p.claims).score +
        "% of compared fields. This is not a legitimacy rating."
      : "No seller comparison saved",
    ...sellerLines(p),
    "",
    ...profileLines(p.listing?.profile),
    "RECORD COMPARISONS",
    ...sections.map((s, i) => {
      const n = p.notes[i];
      return (
        s +
        " — " +
        (n
          ? [statuses[n.status], n.checkedAt, n.summary, n.sourceUrl].filter(Boolean).join("\n")
          : "No note")
      );
    }),
    "",
    "BUYER CHECKLIST",
    ...checklistItems.map((s, i) => (p.progress[i] ? "[x] " : "[ ] ") + s),
    "",
    "DOCUMENT PROMPTS",
    ...docs
      .filter((d) => d.propertyId === p.id)
      .map((d) =>
        [
          d.originalName,
          ...analyzeDocumentText(d.extractedText).map((f) => f.label + " — " + f.explanation),
        ].join("\n"),
      ),
    "",
    "Buyer observations only. GharCheck does not verify government records, title or authenticity. Check the originals with a qualified local lawyer.",
  ].join("\n");
}
export function download(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function sellerLines(p: Property) {
  if (!p.claims || !p.listing) return [];
  const result = match(p.listing, p.claims);
  return result.fields.map((k) =>
    [result.matches.includes(k) ? "Matched" : "Different", p.claims![k], p.listing![k]].join(" · "),
  );
}

function profileLines(profile?: Profile) {
  if (!profile) return [];
  const h = profile.siblings;
  return [
    "AUTHORITY EVIDENCE",
    profile.score + "/100 record coverage. This measures available data only.",
    profile.covered.join(" · "),
    h
      ? h.total +
        " other exact promoter-name matches in this state. " +
        h.complete +
        " listed completed. " +
        h.flagged +
        " with review flags."
      : "Promoter history unknown",
    ...profile.flags.map((f) => "Review · " + f),
    ...profile.events.map((e) =>
      [e.label, e.count, e.day, e.url, "Read " + e.date].filter((v) => v != null).join(" · "),
    ),
    "Missing entries are unknown. Complaint records do not prove misconduct. Check the latest status directly.",
    "",
  ];
}
