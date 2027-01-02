import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "../netlify/functions/registry.mjs";
import { parseKA, parseMaha, parseUP } from "./parse.mjs";
import { search } from "./search.mjs";
import groups from "./projects.json" with { type: "json" };

test("each indexed project is traceable and unique within a state", () => {
  const seen = new Set();
  for (const { state, rows, url, date } of groups) {
    assert.match(new URL(url).hostname, /(\.gov\.in|\.up-rera\.in)$/);
    assert.match(date, /^\d{4}-\d\d-\d\d$/);
    for (const [id, name, ...rest] of rows) {
      const key = state + id.toUpperCase();
      assert.ok(name && id && !seen.has(key));
      assert.doesNotMatch(
        [id, name, ...rest].join(" "),
        /@|https?:|de[ -]?registered|lapsed project|revoked|cancelled|withdrawn|suspended/i,
      );
      seen.add(key);
    }
  }
  assert.ok(seen.size > 16000);
});
test("authority parsers exclude application-only entries and return plain text", () => {
  assert.deepEqual(parseKA("applicationNameList2.push('ACK/KA/1234');"), []);
  assert.deepEqual(
    parseUP('_lblRegistrationNo">UPRERAPRJ123</span>_lblProjectName"><b>A &amp; B</b></span>')[0].slice(
      0,
      2,
    ),
    ["UPRERAPRJ123", "A & B"],
  );
  assert.equal(
    parseMaha(
      '<div class="row shadow a"><p class="p-0"># P1234567</p><h4 class="title4">A</h4><p>MAHARASHTRA</p>',
    )[0][1],
    "A",
  );
});
test("exact registration ranks ahead of prefix matches and stays in its state", async () => {
  const s = await search(new URLSearchParams({ q: "upreraprj918" }));
  assert.equal(s.results[0].reraNumber, "UPRERAPRJ918");
  assert.equal((await search(new URLSearchParams({ q: "upreraprj918", state: "Goa" }))).matches, 0);
});
test("the Netlify handler validates input and limits each page", async () => {
  const call = (q) => handler(new Request("https://local.invalid/?" + q));
  assert.equal((await call("page=0")).status, 400);
  assert.equal((await (await call("q=Noida")).json()).results.length, 10);
  assert.equal((await handler(new Request("https://local.invalid/", { method: "POST" }))).status, 405);
});
test("a portal failure never becomes a positive live result", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("maintenance", { status: 503 }));
  const result = await search(
    new URLSearchParams({ state: "Maharashtra", q: "test-not-listed", live: "1" }),
  );
  assert.equal(result.unavailable, true);
  assert.equal(result.matches, 0);
});
import { profile } from "./profile.mjs";
test("every result receives a bounded coverage score, including unknown history", () => {
  for (const { rows, state } of groups)
    for (const [reraNumber, , builderName] of rows) {
      const p = profile({ state, reraNumber, builderName });
      assert.equal(p.score, 20 * p.covered.length);
      assert.ok(p.score >= 20 && p.score <= 100);
      assert.ok(p.events.every((e) => e.url.startsWith("https://") && e.date && e.label));
    }
  const unknown = profile({ state: "Unknown", reraNumber: "no record" });
  assert.equal(unknown.siblings, null);
  assert.deepEqual(unknown.events, []);
});
test("completion, adverse flags and complaints remain distinct", () => {
  const p = profile({ state: "Chhattisgarh", reraNumber: "PCGRERA190922001519" });
  assert.match(p.flags[0], /Conflicting/);
  const order = profile({ state: "Chhattisgarh", reraNumber: "PCGRERA240218000002" });
  assert.ok(order.events.some((e) => e.code === "orders" && e.count > 0 && e.day));
  const possible = profile({ state: "Karnataka", reraNumber: "PRM/KA/RERA/1251/310/PR/180518/001726" });
  assert.ok(possible.events.some((e) => e.code === "possible"));
  assert.ok(!possible.covered.includes("Complaint record"));
});
