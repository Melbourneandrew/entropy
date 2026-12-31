import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "./worker.js";
import catalog from "./index.generated.json" with { type: "json" };
const env = {
  LIMIT: { limit: async () => ({ success: true }) },
  ASSETS: {
    fetch: async (u) =>
      new Response(fs.readFileSync("dist" + new URL(u).pathname)),
  },
};
const get = (path, e = env) =>
  worker.fetch(new Request("https://entropy.melbourneandrew.com" + path), e);
test("10,000 unique valid passages and matching shards", () => {
  const rows = JSON.parse(fs.readFileSync("library.json"));
  assert.equal(Object.keys(catalog).length, 10000);
  assert.equal(new Set(rows.map((r) => r[2])).size, 10000);
  for (const name of fs.readdirSync("dist/_private")) {
    for (const [id, seed] of Object.entries(
      JSON.parse(fs.readFileSync("dist/_private/" + name)),
    )) {
      assert.equal(catalog[id], seed.topic);
      assert.equal(name, id.slice(0, 2) + ".json");
      assert.ok(seed.title && seed.text.length >= 90);
    }
  }
});
test("draw, filter and replay", async () => {
  const topics = (await (await get("/topics")).json()).topics;
  assert.equal(topics.length, 13);
  for (const t of topics) {
    const list = await (
      await get("/random?count=10&topic=" + encodeURIComponent(t))
    ).json();
    assert.equal(new Set(list.map((s) => s.id)).size, 10);
    assert.ok(
      list.every((s) => s.topic === t && s.source.startsWith("https://")),
    );
    assert.deepEqual(
      await (await get("/random?id=" + list[0].id)).json(),
      list[0],
    );
  }
  assert.match(await (await get("/random?format=text")).text(), /https:/);
});
test("limits, privacy, aliases", async () => {
  for (const path of [
    "?count=0",
    "?count=11",
    "?id=constructor",
    "?topic=unknown",
    "?count=1.1",
  ])
    assert.equal((await get("/random" + path)).status, 400);
  assert.equal((await get("/_private/00.json")).status, 404);
  assert.equal(
    (
      await get("/random", {
        LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
  for (const path of ["/llms.txt", "/skill.md", "/SKILL.md"])
    assert.equal(
      await (await get(path)).text(),
      fs.readFileSync("public/skill.md", "utf8"),
    );
});
