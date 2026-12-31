import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before } from "node:test";
import { getPlatformProxy } from "wrangler";

type Passage = {
  id: string;
  topic: string;
  text: string;
  title: string;
  source: string;
  author: string;
  license?: string;
  kind?: string;
};

import { catalog as loadCatalog, seedStatements } from "../scripts/catalog.ts";
import { topics as knownTopics } from "../src/modules/draw.ts";
import worker, { type Bindings } from "../src/worker.ts";

const catalog = Object.fromEntries(loadCatalog().map((r) => [r.id, r]));
const proxy = await getPlatformProxy<Env>({ persist: false });
after(() => proxy.dispose());
const db = proxy.env.DB;
before(async () => {
  for (const file of fs
    .readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    for (const sql of fs.readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint"))
      await db.prepare(sql.trim()).run();
  }
  const statements = seedStatements(Object.values(catalog));
  for (let i = 0; i < statements.length; i += 20)
    await db.batch(statements.slice(i, i + 20).map((s) => db.prepare(s)));
});
const env: Bindings = {
  DB: db,
  LIMIT: { limit: async () => ({ success: true }) },
  ASSETS: {
    fetch: async (input) =>
      new Response(
        fs.readFileSync(`dist${new URL(typeof input === "string" ? input : input.url).pathname}`),
      ),
  },
};
const get = (path: string, e: Bindings = env) =>
  worker.fetch(new Request(`https://entropy.melbourneandrew.com${path}`), e);
test("Unique valid passages and matching IDs", () => {
  const rows = JSON.parse(fs.readFileSync("library.json", "utf8"));
  assert.equal(rows.length, 10000);
  assert.equal(
    new Set(Object.values(catalog).map((s) => s.text)).size,
    Object.keys(catalog).length,
  );
  assert.equal(new Set(rows.map((r: string[]) => r[2])).size, 10000);
  for (const [id, seed] of Object.entries(catalog)) {
    assert.equal(seed.id, id);
    assert.ok(seed.title && seed.text.length >= 90);
  }
});
test("draw, filter and replay", async () => {
  const topics = new Set(Object.values(catalog).map((s) => s.topic));
  assert.deepEqual(topics, new Set(knownTopics));
  assert.equal((await get("/topics")).status, 404);
  for (const t of topics) {
    const s = await (await get(`/random?topic=${encodeURIComponent(t)}`)).json<Passage>();
    assert.equal(s.topic, t);
    assert.ok(s.source.startsWith("https://"));
    assert.deepEqual(await (await get(`/random?id=${s.id}`)).json<Passage>(), s);
  }
  assert.ok((await (await get("/random")).json<Passage>()).text);
  assert.equal((await get("/random?count=2")).status, 400);
  assert.match(await (await get("/random?format=text")).text(), /https:/);
});
test("limits, privacy, aliases", async () => {
  for (const path of ["?count=0", "?count=11", "?id=constructor", "?topic=unknown", "?count=1.1"])
    assert.equal((await get(`/random${path}`)).status, 400);
  assert.equal((await get("/_private/00.json")).status, 404);
  assert.equal(
    (await get("/random", { ...env, LIMIT: { limit: async () => ({ success: false }) } })).status,
    429,
  );
  for (const path of ["/llms.txt", "/skill.md", "/SKILL.md"])
    assert.equal(await (await get(path)).text(), fs.readFileSync("public/skill.md", "utf8"));
});
test("HTML permits browser annotation styles while attributes and scripts remain restricted", async () => {
  const assets: Bindings = {
    ...env,
    ASSETS: {
      fetch: async (req) =>
        new Response("", {
          headers: {
            "Content-Type":
              new URL(typeof req === "string" ? req : req.url).pathname === "/"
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
    const csp = response.headers.get("Content-Security-Policy") ?? "";
    assert.match(csp, /style-src-elem 'self' 'unsafe-inline'/);
    assert.match(csp, /style-src 'self';/);
    assert.match(csp, /default-src 'self';/);
    assert.equal(csp.match(/unsafe-inline/g)?.length, 1);
  }
  assert.doesNotMatch(
    (await get("/style.css", assets)).headers.get("Content-Security-Policy") ?? "",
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
  assert.match(md.headers.get("content-type") ?? "", /text\/markdown/);
  assert.equal(await md.text(), fs.readFileSync("public/skill.md", "utf8"));
  const html = fs.readFileSync("dist/index.html", "utf8");
  for (const label of ["Random context for agents", "/llms.txt", "/skill.md", "/random"])
    assert.ok(html.includes(label));
});
test("default draws skip general entries while old links retain credit", async () => {
  const legacy = await (await get("/random?id=f4ccae29e1")).json<Passage>();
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
  assert.equal(Object.values(catalog).filter((s) => active.has(s.topic)).length, 335);
  for (let i = 0; i < 50; i++)
    assert.ok(active.has((await (await get("/random")).json<Passage>()).topic));
  for (const s of Object.values(catalog).filter((s) =>
    ["Gwern", "NASA", "CIA", "Shakespeare", "Stories"].includes(s.topic),
  )) {
    assert.ok(s.author && s.work && s.source.startsWith("https://"));
    const replay = await (await get(`/random?id=${s.id}`)).json<Passage>();
    assert.equal(replay.kind, "Excerpt");
    assert.equal(replay.text, s.text);
  }
});
test("Heuer replay returns the source passage and page", async () => {
  const s = await (await get("/random?id=416d8c7a83")).json<Passage>();
  assert.match(s.text, /the greater the initial blur/);
  assert.match(s.source, /#page=42$/);
  assert.doesNotMatch(fs.readFileSync("dist/index.html", "utf8"), /summary/i);
});
test("D1 has every reading and contiguous slots for indexed draws", async () => {
  const { results } = await db
    .prepare(
      "SELECT topic, min(slot) AS start, max(slot) AS end, count(*) AS total FROM readings GROUP BY topic",
    )
    .all<{ topic: string; start: number; end: number; total: number }>();
  assert.equal(results.length, knownTopics.length);
  for (const row of results) {
    assert.equal(row.start, 0);
    assert.equal(row.end, row.total - 1);
    assert.equal(row.total, Object.values(catalog).filter((r) => r.topic === row.topic).length);
  }
});
test("reject ambiguous requests even if the ID is valid", async () => {
  for (const q of [
    "id=416d8c7a83&topic=CIA",
    "topic=CIA&topic=NASA",
    "format=json&format=text",
    "id=0000000000",
    "format=html",
    "topic=CIA&extra=true",
  ]) {
    assert.equal((await get(`/random?${q}`)).status, 400, q);
  }
});
test("About has a standalone route and the agent example returns text", async () => {
  const home = fs.readFileSync("dist/index.html", "utf8");
  assert.match(home, /href="\/about"/);
  assert.doesNotMatch(home, /<dialog/);
  const page = await get("/about", {
    ...env,
    ASSETS: { fetch: async () => new Response(fs.readFileSync("dist/about.html", "utf8")) },
  });
  assert.match(await page.text(), /<h1>About Entropy<\/h1>/);
  const guide = await (await get("/skill.md")).text();
  assert.match(guide, /random\?format=text/);
  const passage = await get("/random?format=text&id=b17ca534b4");
  assert.match(passage.headers.get("content-type") ?? "", /^text\/plain/);
  assert.match(await passage.text(), /The disappearing socks/);
});
