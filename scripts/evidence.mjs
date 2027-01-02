import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { clean } from "../registry/parse.mjs";
import { reports } from "./reports.mjs";
import { lists } from "./lists.mjs";
const groups = JSON.parse(readFileSync("registry/projects.json", "utf8"));
const lookup = new Map();
const evidence = {};
const sources = {};
const norm = (s) => s?.toLowerCase().trim().replace(/\s+/g, " ");
const pair = (n, b) => norm(n) + "|" + norm(b);
const byName = new Map();
for (const { state, rows } of groups)
  for (const [id, name, promoter] of rows) {
    lookup.set(id, { name, state });
    if (state === "Karnataka" && promoter) {
      const k = pair(name, promoter);
      byName.set(k, byName.has(k) ? null : id);
    }
  }
function date(value) {
  const parts = value?.match(/^(\d{1,2})[ .\/-]([a-zA-Z]{3}|\d{1,2})[ .\/-](\d{4})$/);
  if (!parts) return null;
  const month =
    Number(parts[2]) || "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(parts[2]) + 1;
  if (!month || month > 12 || +parts[1] > 31 || +parts[1] < 1) return null;
  return [parts[3], String(month).padStart(2, "0"), parts[1].padStart(2, "0")].join("-");
}
const cases = new Map();
function addCase(id, no, day, source) {
  if (!id || !no || !day) return;
  const item = cases.get(id) ?? { ids: new Set(), day, source };
  item.ids.add(no);
  if (day > item.day) item.day = day;
  cases.set(id, item);
}
function add(id, type, source, when = null, count = null) {
  if (!id || (!lookup.has(id) && !/^P\d{11}$/.test(id))) return;
  const items = (evidence[id] ??= []);
  if (!items.some((i) => i[0] === type && i[2] === when)) items.push([type, source, when, count]);
}
function* rows(file, source, url) {
  const html = readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "");
  sources[source] = { url, date: statSync(file).mtime.toISOString().slice(0, 10) };
  for (const m of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const cols = Array.from(m[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), (v) => clean(v[1]));
    if (cols.length >= 3) yield [cols, m[0]];
  }
}
for (const [s, url] of Object.entries({ ...reports, ...lists })) {
  if (["kalist", "mhlist", "biharlist"].includes(s)) continue;
  const file = "work/" + s + ".html";
  if (!existsSync(file)) continue;
  for (const [c, raw] of rows(file, s, url)) {
    const id = c[1];
    if (s === "kadefault" && /^PRM\/KA\//.test(id)) add(id, "kaList", s, date(c.at(-1)));
    if (s === "kacomplete" && /^PRM\/KA\//.test(id)) {
      add(id, "applied", s, date(c[9]));
      if (date(c[8])) add(id, "proposed", s, date(c[8]));
    }
    if (s === "karenew" && /^EX\/PRM\//.test(c[2]) && date(c[10])) add(id, "extended", s, date(c[10]));
    if (s === "kacompfull" && c[5] && c[6]) addCase(byName.get(pair(c[5], c[6])), id, date(c[3]), s);
    if (s === "cgorders") addCase(c[5], id, date(c[7]), s);
    if (s.startsWith("cg") && s !== "cgorders") {
      const reg = c[2]?.match(/PCGRERA\d+/)?.[0];
      if (s === "cgcomplete") add(reg, "complete", s);
      if (s === "cgdelay" || s === "cgdelay2") add(reg, "delay", s);
      if (s === "cglist" && date(c[9])) add(reg, "proposed", s, date(c[9]));
      if (s === "cglist" && date(c[10])) add(reg, "extended", s, date(c[10]));
    }
    if (s === "aslist" && date(c[13])) add(id, "valid", s, date(c[13]));
    if (s === "hr1" || s === "hr2") {
      const reg = id.split(/\s+dated\s+/i)[0];
      if (norm(lookup.get(reg)?.name) !== norm(c[3])) continue;
      if (date(c[9])) add(reg, "valid", s, date(c[9]));
      if (/View Monitoring Cases/i.test(c[12])) add(reg, "monitor", s);
      if (/View OC\/CC\/PCC/i.test(c[13])) add(reg, "certificateLink", s);
    }
    if (s.startsWith("layout") || s.startsWith("building")) {
      const reg = id.match(/TN\/\d+\/(?:Layout|Building)\/\d+\/\d{4}/i)?.[0];
      if (/^Completed$/i.test(c[7]) || /^Completed$/i.test(c[5])) add(reg, "complete", s);
      if (date(c[5])) add(reg, "proposed", s, date(c[5]));
      if (/revised registration/i.test(c[7])) add(reg, "revised", s);
    }
    if (s === "mhdates") add(id, "abeyance", s);
    if (s === "mhnclt") add(c[3], "tribunal", s, date(c[4]));
    if (s === "mhcancel") add(c[3], "cancel", s);
    if (s === "mhsuspend") add(c[3], "suspendedList", s);
    if (s === "mhcases" && /^\d+$/.test(c[2]))
      add(raw.match(/certi_no=(P\d{11})/)?.[1], "complaints", s, null, +c[2]);
  }
}
if (existsSync("work/completed"))
  for (const file of readdirSync("work/completed")) {
    for (const [c] of rows(
      "work/completed/" + file,
      "upcomplete",
      "https://www.up-rera.in/CompletedProjects",
    ))
      if (/^UPRERAPRJ/.test(c[1])) add(c[1], "complete", "upcomplete");
  }
for (const [id, v] of cases)
  add(id, v.source === "cgorders" ? "orders" : "possible", v.source, v.day, v.ids.size);
const stats = {};
for (const [id, items] of Object.entries(evidence)) {
  if (!lookup.has(id)) continue;
  for (const [type] of items) stats[type] = (stats[type] || 0) + 1;
}
console.log(stats);
if (!stats.kaList || !stats.complete || !stats.orders || !stats.valid)
  throw Error("Evidence feeds missing");
writeFileSync("registry/evidence.json", JSON.stringify({ sources, evidence }) + "\n");
