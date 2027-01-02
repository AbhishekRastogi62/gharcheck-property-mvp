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
