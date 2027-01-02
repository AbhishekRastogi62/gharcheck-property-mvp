import { writeFileSync, mkdirSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { request } from "@playwright/test";
const home = "https://www.up-rera.in/";
const dir = "work/completed/";
mkdirSync(dir, { recursive: true });
const client = await request.newContext();
let html = "";
async function page(url, target = "", arg = "") {
  const form = {};
  for (const input of html.match(/<input[^>]*type="hidden"[^>]*>/gi) ?? []) {
    const name = input.match(/name="([^"]+)"/)?.[1];
    if (name) form[name] = input.match(/value="([^"]*)"/)?.[1] ?? "";
  }
  form.__EVENTTARGET = target;
  form.__EVENTARGUMENT = arg;
  const res = target ? await client.post(url, { form }) : await client.get(url);
  if (!res.ok()) throw Error("UP RERA HTTP " + res.status());
  html = await res.text();
  if (res.url().includes("maintenance")) throw Error("UP completion list unavailable");
  await res.dispose();
}
try {
  await page(home);
  const event = html.match(
    /id="ctl00_ContentPlaceHolder1_lnkCompletedProjects" href="javascript:__doPostBack\(&#39;([^&]+)/,
  )?.[1];
  if (!event) throw Error("No public completed-projects link");
  await page(home, event);
  const seen = new Set();
  for (let n = 1; n <= 400; n++) {
    const id = html.match(/UPRERAPRJ[\d/]+/)?.[0];
    if (!id || seen.has(id)) throw Error("Unexpected results at page " + n);
    seen.add(id);
    writeFileSync(dir + n + ".html", html);
    if (n === 1 || n % 20 === 0) console.log("UP completion page", n);
    const link = Array.from(
      html.matchAll(/__doPostBack\(&#39;([^&]*GridComplete)&#39;,&#39;Page\$(\d+)&#39;/g),
    ).find((m) => Number(m[2]) === n + 1);
    if (!link) break;
    await wait(2100);
    await page(home + "CompletedProjects", link[1], "Page$" + link[2]);
  }
  console.log(seen.size + " UP completion pages");
} finally {
  await client.dispose();
}
