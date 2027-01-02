import signals from "./evidence.json" with { type: "json" };
import groups from "./projects.json" with { type: "json" };

const captions = {
  kaList: "Karnataka default or lapse list · proposed completion",
  complete: "Listed as completed",
  applied: "Completion application filed",
  delay: "Appears on the authority’s delay list",
  proposed: "Proposed completion",
  extended: "Extended completion",
  valid: "Registered through",
  monitor: "Monitoring case link available",
  certificateLink: "OC, CC or partial certificate link available",
  revised: "Revised registration listed",
  abeyance: "MahaRERA abeyance list · completion date lapse",
  tribunal: "NCLT list · proposed completion",
  cancel: "De-registration list",
  suspendedList: "Suspension or abeyance list",
  orders: "Complaints with final orders",
  possible: "Possible complaint matches by name",
  complaints: "Complaints listed",
};
const issues = new Set([
  "kaList",
  "delay",
  "monitor",
  "revised",
  "abeyance",
  "tribunal",
  "cancel",
  "suspendedList",
]);
const timing = new Set(["kaList", "proposed", "extended", "valid", "tribunal"]);
const status = new Set([
  "complete",
  "applied",
  "delay",
  "kaList",
  "abeyance",
  "cancel",
  "suspendedList",
  "revised",
]);
const dispute = new Set(["orders", "complaints", "possible"]);
const key = (state, name) => [state, name.trim().toLowerCase().replace(/\s+/g, " ")].join("|");
const developers = new Map();
for (const { state, rows } of groups)
  for (const [id, name, builder] of rows) {
    if (!builder) continue;
    const k = key(state, builder);
    if (!developers.has(k)) developers.set(k, []);
    const events = signals.evidence[id] ?? [];
    developers
      .get(k)
      .push({
        id,
        name,
        complete: events.some(([t]) => t === "complete"),
        flag: events.some(([t]) => issues.has(t)),
      });
  }

export function profile({ state, reraNumber: id, builderName = "" }) {
  const rows = signals.evidence[id] ?? [];
  const history = builderName
    ? (developers.get(key(state, builderName)) ?? []).filter((p) => p.id !== id)
    : [];
  const siblings = history.length
    ? {
        total: history.length,
        complete: history.filter((p) => p.complete).length,
        flagged: history.filter((p) => p.flag).length,
        examples: history.slice(0, 3),
      }
    : null;
  const events = rows.map(([code, source, day, count]) => ({
    code,
    label: captions[code],
    day,
    count,
    concern: issues.has(code),
    ...signals.sources[source],
  }));
  const hasStatus = events.some((e) => status.has(e.code));
  const hasDate = events.some((e) => timing.has(e.code) && e.day);
  const hasComplaint = events.some((e) => dispute.has(e.code) && e.code !== "possible");
  const flags = events.filter((e) => e.concern).map((e) => e.label);
  if (events.some((e) => e.code === "complete") && flags.length)
    flags.unshift("Conflicting entries · check current orders");
  const deadline = events
    .filter((e) => timing.has(e.code) && e.day)
    .map((e) => e.day)
    .sort()
    .at(-1);
  if (
    deadline &&
    deadline < new Date().toISOString().slice(0, 10) &&
    !events.some((e) => e.code === "complete")
  ) {
    flags.push("Listed date passed · check extensions and completion");
  }
  const covered = [
    "Registration",
    ...(siblings ? ["Promoter history"] : []),
    ...(hasDate ? ["Date"] : []),
    ...(hasStatus ? ["Status"] : []),
    ...(hasComplaint ? ["Complaint record"] : []),
  ];
  return { score: covered.length * 20, covered, events, flags, siblings, hasStatus, hasDate };
}
