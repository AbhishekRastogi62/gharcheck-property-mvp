import { profile } from "./profile.mjs";
import groups from "./projects.json" with { type: "json" };
import { parseMaha } from "./parse.mjs";

const counts = {};
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function record(
  [reraNumber, projectName, builderName = "", city = "", propertyType = "RERA project"],
  { url, date, state },
) {
  return {
    profile: profile({ state, reraNumber, builderName }),
    state,
    reraNumber,
    projectName,
    builderName,
    city,
    propertyType,
    source: url,
    asOf: date,
  };
}
const index = [];
const highlights = [];
for (const group of groups) {
  const { state, rows } = group;
  if (!counts[state]) highlights.push(record(rows[0], group));
  counts[state] = (counts[state] || 0) + rows.length;
  for (const row of rows) {
    const text = normalize([...row, state, row[3] === "Gautam Buddha Nagar" ? "Noida" : ""].join(" "));
    index.push({ row, group, text, id: normalize(row[0]).replaceAll(" ", "") });
  }
}
const summary = { counts, total: index.length, dates: [...new Set(groups.map((g) => g.date))].sort() };
const size = 10;
function fromIndex(q, state, page) {
  const query = normalize(q);
  const terms = query.split(" ");
  const id = terms.join("");
  const hits = [];
  let exact;
  for (const item of index) {
    if (state && state !== item.group.state) continue;
    if (id && item.id === id && !exact) exact = item;
    else if (terms.every((term) => item.text.includes(term)) || (id.length >= 5 && item.id.includes(id)))
      hits.push(item);
  }
  if (exact) hits.unshift(exact);
  const offset = (page - 1) * size;
  return {
    results: hits.slice(offset, offset + size).map((i) => record(i.row, i.group)),
    matches: hits.length,
    more: hits.length > offset + size,
  };
}
const cache = new Map();
async function maharashtra(q, page) {
  const url = new URL("https://www.maharera.maharashtra.gov.in/projects-search-result");
  url.search = new URLSearchParams({ project_name: q, project_state: "27", page: String(page) }).toString();
  const cached = cache.get(url.href);
  if (cached && cached.until > Date.now()) return cached.value;
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("Unavailable");
  const html = await response.text();
  const rows = parseMaha(html);
  const matches = Number(html.match(/Showing Final\s*<span class="colorBlue">(\d+)/)?.[1]);
  if (!Number.isFinite(matches) || (!rows.length && matches > 0)) throw Error("No usable response");
  const group = { state: "Maharashtra", date: new Date().toISOString().slice(0, 10), url: url.href };
  const value = { results: rows.map((r) => record(r, group)), matches, more: matches > page * size };
  if (cache.size > 128) cache.clear();
  cache.set(url.href, { until: Date.now() + 900000, value });
  return value;
}
export async function search(params) {
  const q = (params.get("q") || "").trim();
  const state = (params.get("state") || "").trim();
  const page = Number(params.get("page") || 1);
  if (
    q.length > 100 ||
    state.length > 65 ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000 ||
    (q && !normalize(q))
  )
    return { error: "Invalid query" };
  if (params.has("overview"))
    return { ...summary, matches: highlights.length, more: false, results: highlights };
  const local = fromIndex(q, state, page);
  if (state === "Maharashtra" && params.get("live") === "1") {
    try {
      return { ...summary, ...(await maharashtra(q, page)), live: true };
    } catch {
      return { ...summary, ...local, unavailable: true };
    }
  }
  return { ...summary, ...local };
}
