import { test } from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/app.js";
import { createDatabase } from "../src/db.js";
test("malformed requests return 400 and unknown states use the ministry directory", async () => {
  const db = createDatabase();
  const app = buildServer(db);
  try {
    assert.equal((await app.inject({ method: "POST", url: "/api/properties" })).statusCode, 400);
    assert.equal(
      (await app.inject({ method: "POST", url: "/api/properties/a/checks/b", payload: { sourceUrl: 42 } }))
        .statusCode,
      400,
    );
    const res = await app.inject({ url: "/api/sources?state=Unknown" });
    assert.equal(res.json().sources.state.url, res.json().sources.directory.url);
  } finally {
    await app.close();
    await db.close();
  }
});
