import { reports } from "./reports.mjs";
import { writeFileSync, existsSync, mkdirSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

export const lists = {
  kalist: "https://rera.karnataka.gov.in/viewAllProjects",
  mhlist: "https://www.maharera.maharashtra.gov.in/projects-search-result",
  hr1: "https://haryanarera.gov.in/admincontrol/registered_projects/1",
  hr2: "https://haryanarera.gov.in/admincontrol/registered_projects/2",
  aslist: "https://rera.assam.gov.in/admincontrol/registered_projects/1",
  cglist: "https://rera.cgstate.gov.in/Approved_project_List.aspx",
  biharlist: "https://rera.bihar.gov.in/RegisteredPP.aspx",
};
for (let year = 2025; year >= 2017; year--) {
  for (const type of ["building", "layout"])
    lists[type + year] = "https://rera.tn.gov.in/" + type + "/offline/" + year;
}
export async function collect() {
  mkdirSync("work", { recursive: true });
  for (const [key, url] of Object.entries({ ...lists, ...reports })) {
    const file = "work/" + key + ".html";
    if (existsSync(file) && !process.argv.includes("--refresh")) continue;
    await pause(2200);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if ([403, 429].includes(r.status)) break;
      if (!r.ok) throw Error("HTTP " + r.status);
      const html = await r.text();
      console.log(key, html.length);
      writeFileSync(file, html);
    } catch (e) {
      console.warn(key, e.message);
    }
  }
}
