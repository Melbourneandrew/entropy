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
test("Unique valid passages and matching IDs", () => {
  const rows = JSON.parse(fs.readFileSync("library.json"));
  assert.equal(rows.length, 10000);
  assert.equal(
    new Set(Object.values(catalog).map((s) => s.text)).size,
    Object.keys(catalog).length,
  );
  assert.equal(new Set(rows.map((r) => r[2])).size, 10000);
  for (const [id, seed] of Object.entries(catalog)) {
    assert.equal(seed.id, id);
    assert.ok(seed.title && seed.text.length >= 90);
  }
});
test("draw, filter and replay", async () => {
  const topics = new Set(Object.values(catalog).map((s) => s.topic));
  assert.equal(topics.size, 19);
  assert.equal((await get("/topics")).status, 404);
  for (const t of topics) {
    const s = await (
      await get("/random?topic=" + encodeURIComponent(t))
    ).json();
    assert.equal(s.topic, t);
    assert.ok(s.source.startsWith("https://"));
    assert.deepEqual(await (await get("/random?id=" + s.id)).json(), s);
  }
  assert.ok((await (await get("/random")).json()).text);
  assert.equal((await get("/random?count=2")).status, 400);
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
test("HTML permits browser annotation styles while attributes and scripts remain restricted", async () => {
  const assets = {
    ASSETS: {
      fetch: async (req) =>
        new Response("", {
          headers: {
            "Content-Type":
              new URL(req.url).pathname === "/"
                ? "text/html; charset=utf-8"
                : "text/css",
          },
        }),
    },
  };
  for (const method of ["GET", "HEAD"]) {
    const response = await worker.fetch(
      new Request("https://entropy.melbourneandrew.com/", { method }),
      assets,
    );
    const csp = response.headers.get("Content-Security-Policy");
    assert.match(csp, /style-src-elem 'self' 'unsafe-inline'/);
    assert.match(csp, /style-src 'self';/);
    assert.match(csp, /default-src 'self';/);
    assert.equal(csp.match(/unsafe-inline/g).length, 1);
  }
  assert.doesNotMatch(
    (await get("/style.css", assets)).headers.get("Content-Security-Policy"),
    /unsafe-inline/,
  );
});
test("agents can discover the task and endpoint without executing scripts", async () => {
  const md = await worker.fetch(
    new Request("https://entropy.melbourneandrew.com/", {
      headers: { Accept: "text/markdown" },
    }),
    env,
  );
  assert.match(md.headers.get("content-type"), /text\/markdown/);
  assert.equal(await md.text(), fs.readFileSync("public/skill.md", "utf8"));
  const html = fs.readFileSync("dist/index.html", "utf8");
  for (const label of [
    "Random context for agents",
    "/llms.txt",
    "/skill.md",
    "/random",
  ])
    assert.ok(html.includes(label));
});
test("default draws skip general entries while old links retain credit", async () => {
  const legacy = await (await get("/random?id=f4ccae29e1")).json();
  assert.equal(legacy.title, "Running");
  assert.equal(legacy.author, "Wikipedia contributors");
  assert.ok(legacy.license);
  const active = new Set([
    "Unusual",
    "Fables",
    "Parables",
    "Gwern",
    "NASA",
    "CIA",
    "Shakespeare",
    "Stories",
  ]);
  assert.equal(
    Object.values(catalog).filter((s) => active.has(s.topic)).length,
    335,
  );
  for (let i = 0; i < 50; i++)
    assert.ok(active.has((await (await get("/random")).json()).topic));
  for (const s of Object.values(catalog).filter((s) =>
    ["Gwern", "NASA", "CIA", "Shakespeare", "Stories"].includes(s.topic),
  )) {
    assert.ok(s.author && s.work && s.source.startsWith("https://"));
    assert.equal(
      s.kind,
      ["NASA", "CIA"].includes(s.topic) ? "Summary" : "Excerpt",
    );
  }
});
