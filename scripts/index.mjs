import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { parseMaha, parseKA, parseUP, parseRows } from "../registry/parse.mjs";
import { lists } from "./lists.mjs";
const states = {
  hr1: "Haryana",
  hr2: "Haryana",
  cglist: "Chhattisgarh",
  aslist: "Assam",
  biharlist: "Bihar",
  kalist: "Karnataka",
  mhlist: "Maharashtra",
};
const groups = [];
const seen = new Set();
const totals = {};
function add(file, state, url, parse) {
  if (!existsSync(file)) return;
  const date = statSync(file).mtime.toISOString().slice(0, 10);
  const rows = [];
  for (const row of parse(readFileSync(file, "utf8"))) {
    const [id, name] = row;
    if (
      /de[ -]?registered|cancelled|revoked|suspended|withdrawn|lapsed project|expired project/i.test(
        row.join(" "),
      )
    )
      continue;
    if (
      !id ||
      !name ||
      id.length > 100 ||
      name.length > 400 ||
      !/[\p{L}]/u.test(name) ||
      /^(null|na|not applicable|test)$/i.test(name)
    )
      continue;
    if (row.some((v) => v && (/@|https?:|<|>|\b\d{10}\b/i.test(v) || v.length > 450))) continue;
    const k = state + "|" + id.toUpperCase();
    if (seen.has(k)) continue;
    seen.add(k);
    rows.push(row);
  }
  if (!rows.length) return;
  totals[state] = (totals[state] || 0) + rows.length;
  groups.push({ state, url, date, rows });
}
for (const [k, url] of Object.entries(lists)) {
  add(
    "work/" + k + ".html",
    states[k] ?? "Tamil Nadu",
    url,
    k === "kalist" ? parseKA : k === "mhlist" ? parseMaha : (s) => parseRows(s, k),
  );
}
for (const file of readdirSync("work/up")
  .filter((f) => f.endsWith(".html"))
  .sort()) {
  const name = file.slice(0, -5);
  add(
    "work/up/" + file,
    "Uttar Pradesh",
    "https://www.up-rera.in/frm_allprojectdistrictwise.aspx?districtname=" +
      encodeURIComponent(name.toUpperCase()),
    parseUP,
  );
}
console.log(totals, seen.size, "indexed");
if (
  !process.argv.includes("--partial") &&
  (totals.Karnataka < 8000 ||
    !totals.Karnataka ||
    !totals.Maharashtra ||
    !(totals["Uttar Pradesh"] > 3000) ||
    seen.size < 16000)
)
  throw Error("Source coverage dropped. Check formats before replacing the index.");
writeFileSync("registry/projects.json", "[\n" + groups.map((g) => JSON.stringify(g)).join(",\n") + "\n]\n");
