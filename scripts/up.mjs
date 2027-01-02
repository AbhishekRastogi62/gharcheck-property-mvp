import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
const dir = "work/up/";
mkdirSync(dir, { recursive: true });
const url = "https://up-rera.in/View_projects.aspx";
const source = await fetch(url, { signal: AbortSignal.timeout(30000) });
if (!source.ok) throw Error("UP directory unavailable");
const list =
  (await source.text()).match(/<select[^>]*DdlprojectDistrict[^>]*>[\s\S]*?<\/select>/i)?.[0] ?? "";
const districts = Array.from(list.matchAll(/<option value="([A-Za-z .-]+)">/g), (m) => m[1].trim());
if (!districts.includes("Lucknow") || districts.length < 50) throw Error("Check district directory");
writeFileSync(dir + "districts.json", JSON.stringify(districts));
for (const name of [
  "Gautam Buddha Nagar",
  "Ghaziabad",
  "Lucknow",
  ...districts.filter((n) => !["Gautam Buddha Nagar", "Ghaziabad", "Lucknow"].includes(n)),
]) {
  const file = dir + name + ".html";
  if (
    existsSync(file) &&
    !process.argv.includes("--refresh") &&
    readFileSync(file, "utf8").includes("UPRERAPRJ")
  )
    continue;
  await pause(2200);
  try {
    const res = await fetch(
      "https://www.up-rera.in/frm_allprojectdistrictwise.aspx?districtname=" +
        encodeURIComponent(name.toUpperCase()),
      { signal: AbortSignal.timeout(20000) },
    );
    if ([403, 429].includes(res.status)) {
      console.warn("Paused at authority request");
      break;
    }
    if (!res.ok) throw Error(String(res.status));
    const html = await res.text();
    console.log(name, (html.match(/UPRERAPRJ/g) ?? []).length);
    writeFileSync(file, html);
  } catch (error) {
    console.warn(name, error.message);
  }
}
