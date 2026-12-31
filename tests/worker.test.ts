import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before } from "node:test";
import { getPlatformProxy } from "wrangler";
import { renderReader } from "../src/modules/reader.ts";

type Passage = {
  id: string;
  text: string;
  title: string;
  source: string;
  author: string;
  license?: string;
  kind?: string;
};

import { catalog as loadCatalog, seedStatements } from "../scripts/catalog.ts";
import worker, { type Bindings } from "../src/worker.ts";

const catalog = Object.fromEntries(loadCatalog().map((r) => [r.id, r]));
const activeCount = Object.values(catalog).filter((s) => s.slot !== null).length;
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
        fs.readFileSync(
          `dist${new URL(typeof input === "string" ? input : input.url).pathname.replace(/^\/$/, "/index.html")}`,
        ),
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
test("draw and replay without categories", async () => {
  assert.equal((await get("/topics")).status, 404);
  const rejected = await get("/random?topic=NASA");
  assert.equal(rejected.status, 400);
  assert.doesNotMatch(await rejected.text(), /topic/i);
  const s = await (await get("/random")).json<Passage>();
  assert.ok(s.source.startsWith("https://"));
  assert.ok(!("topic" in s));
  assert.deepEqual(await (await get(`/random?id=${s.id}`)).json<Passage>(), s);
  assert.equal((await get("/random?count=2")).status, 400);
  assert.match(await (await get("/random?format=text")).text(), /https:/);
});
test("root formats share the same reading and validation as /random", async () => {
  const res = await get("/?format=json");
  assert.match(res.headers.get("content-type") ?? "", /^application\/json/);
  const reading = await res.json<Passage>();
  const id = reading.id;
  assert.deepEqual(await (await get(`/random?id=${id}`)).json(), reading);
  const text = await get(`/?id=${id}&format=text`);
  assert.equal(await text.text(), await (await get(`/random?format=text&id=${id}`)).text());
  for (const query of ["format=", "format=xml", "format=json&format=text", "format=text&count=2"])
    assert.equal((await get(`/?${query}`)).status, 400);
});
test("limits, privacy, aliases", async () => {
  for (const path of ["?count=0", "?count=11", "?id=constructor", "?topic=unknown", "?count=1.1"])
    assert.equal((await get(`/random${path}`)).status, 400);
  assert.equal((await get("/_private/00.json")).status, 404);
  assert.equal(
    (await get("/random", { ...env, LIMIT: { limit: async () => ({ success: false }) } })).status,
    429,
  );
  for (const path of ["/llm.txt", "/llms.txt", "/skill.md", "/SKILL.md"])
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
  for (const label of ["Random context for agents", "/llms.txt", "/skill.md", "/?format=text"])
    assert.ok(html.includes(label));
});
test("default draws skip general entries while old links retain credit", async () => {
  const legacy = await (await get("/random?id=f4ccae29e1")).json<Passage>();
  assert.equal(legacy.title, "Running");
  assert.equal(legacy.author, "Wikipedia contributors");
  assert.ok(legacy.license);
  assert.equal(activeCount, 10_000);
  const archived: string[] = JSON.parse(fs.readFileSync("archived.json", "utf8"));
  const retired = new Set(
    Object.values(catalog)
      .filter((r) => r.slot === null)
      .map((r) => r.title),
  );
  for (const title of archived) assert.ok(retired.has(title), title);
  assert.ok(retired.has("Exploding whale"));
  for (let i = 0; i < 30; i++) {
    const { id } = await (await get("/random")).json<Passage>();
    assert.ok(catalog[id]?.slot != null);
  }
  const excerpts = Object.values(catalog).filter((s) => s.work);
  const works = new Set<string>();
  for (const s of excerpts) {
    assert.ok(s.author && s.work && s.source.startsWith("https://"));
    if (works.has(s.source)) continue;
    works.add(s.source);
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
  const row = await db
    .prepare(
      "SELECT min(slot) AS start,max(slot) AS end,count(slot) AS active,count(*) AS total FROM passages",
    )
    .first();
  assert.deepEqual(row, {
    start: 0,
    end: activeCount - 1,
    active: activeCount,
    total: Object.keys(catalog).length,
  });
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
  const about = await page.text();
  assert.ok(about.includes(`${activeCount.toLocaleString("en-US")} distinct passages`));
  for (const [, id] of about.matchAll(/href="\/\?id=([a-f0-9]+)"/g)) {
    assert.ok(id && catalog[id]?.slot != null);
  }
  assert.match(about, /<h1>About Entropy<\/h1>/);
  const guide = await (await get("/skill.md")).text();
  assert.ok(guide.includes("https://entropy.melbourneandrew.com/?format=text"));
  assert.doesNotMatch(guide, /\/random/);
  assert.doesNotMatch(guide, /\b(you|your|topics?)\b/i);
  const passage = await get("/?format=text&id=b17ca534b4");
  assert.match(passage.headers.get("content-type") ?? "", /^text\/plain/);
  assert.match(await passage.text(), /The disappearing socks/);
});
test("the first response includes the complete reading with no client fetch", async () => {
  for (const path of ["/", "/?id=18f2265b13", "/?id=b018c9fe0c"]) {
    const res = await get(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    const html = await res.text();
    const id = html.match(/data-id="([a-f0-9]{10})"/)?.[1];
    assert.ok(id);
    if (path !== "/") assert.equal(path, `/?id=${id}`);
    assert.match(html, /<h1 id="title">[^<]+<\/h1>/);
    assert.match(html, /<p id="text">[^<]+<\/p>/);
    assert.match(html, /id="source" href="https:/);
  }
  assert.doesNotMatch(fs.readFileSync("dist/app.js", "utf8"), /fetch\(|Drawing a seed/);
  assert.equal(
    (await get("/", { ...env, LIMIT: { limit: async () => ({ success: false }) } })).status,
    429,
  );
});
test("passages remain text in the server-rendered page", () => {
  const reading = {
    id: "1234567890",
    title: "<script>",
    text: "A & B </p> $&",
    source: "https://example.org/",
    author: "<author>",
  };
  const html = renderReader("<!-- passage -->", reading);
  assert.ok(html.includes("A &amp; B &lt;/p&gt; $&"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&lt;author&gt;"));
  assert.throws(() =>
    renderReader("<!-- passage -->", { ...reading, source: "javascript:void(0)" }),
  );
});
