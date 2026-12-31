import lookup from "./index.generated.json" with { type: "json" };
const ids = Object.keys(lookup);
const topics = [...new Set(Object.values(lookup))].sort();
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "X-Robots-Tag": "noindex, noarchive",
  "X-Content-Type-Options": "nosniff",
};
const json = (result, status = 200, extra = {}) =>
  Response.json(result, { status, headers: { ...headers, ...extra } });
function draw(pool, n) {
  const result = new Set();
  while (result.size < n)
    result.add(pool[Math.floor(Math.random() * pool.length)]);
  return [...result];
}
async function load(id, env) {
  const res = await env.ASSETS.fetch(
    "https://entropy.melbourneandrew.com/_private/" + id.slice(0, 2) + ".json",
  );
  const seed = (await res.json())[id];
  const attribution =
    seed.topic === "Parables"
      ? {
          author: "Entropy",
          source: "https://entropy.melbourneandrew.com/?id=" + id,
        }
      : seed.topic === "Fables"
        ? {
            author: "Aesop · George Fyler Townsend",
            source: "https://www.gutenberg.org/ebooks/21",
          }
        : {
            author: "Wikipedia contributors",
            source:
              "https://en.wikipedia.org/wiki/" +
              encodeURIComponent(seed.title.replaceAll(" ", "_")),
            license: "https://creativecommons.org/licenses/by-sa/4.0/",
            changes: "Excerpt, shortened and parentheticals removed",
          };
  return { ...seed, ...attribution };
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url),
      path = u.pathname,
      q = u.searchParams;
    if (!["GET", "HEAD"].includes(req.method))
      return json({ error: "GET only" }, 405, { Allow: "GET, HEAD" });
    if (path === "/topics") return json({ count: ids.length, topics });
    if (path === "/random") {
      const { success } = await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "local",
      });
      if (!success)
        return json({ error: "Try again in a minute" }, 429, {
          "Retry-After": "60",
        });
      const topic = q.get("topic"),
        id = q.get("id"),
        n = Number(q.get("count") ?? 1);
      if (
        !Number.isInteger(n) ||
        n < 1 ||
        n > 10 ||
        (topic !== null && !topics.includes(topic)) ||
        (id !== null &&
          (!Object.hasOwn(lookup, id) || n !== 1 || topic !== null)) ||
        [...q.keys()].some(
          (k) => !["id", "topic", "count", "format"].includes(k),
        ) ||
        !["text", "json"].includes(q.get("format") ?? "json")
      )
        return json(
          {
            error:
              "Use count 1–10 and optional topic from /topics, or a valid id. Format is json or text.",
          },
          400,
        );
      const picks = id
        ? [id]
        : draw(topic ? ids.filter((k) => lookup[k] === topic) : ids, n);
      const seeds = await Promise.all(picks.map((k) => load(k, env)));
      if (q.get("format") === "text")
        return new Response(
          seeds
            .map((s) =>
              [s.title, s.text, s.author, s.source, s.license, s.changes]
                .filter(Boolean)
                .join("\n"),
            )
            .join("\n\n"),
          {
            headers: {
              ...headers,
              "Content-Type": "text/plain; charset=utf-8",
            },
          },
        );
      return json(n === 1 ? seeds[0] : seeds);
    }
    if (["/skill.md", "/SKILL.md", "/llms.txt"].includes(path)) {
      const md = await env.ASSETS.fetch(new URL("/skill.md", u));
      return new Response(md.body, {
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
      });
    }
    if (
      !/^\/(?:|app\.js|style\.css|art\.js|icon\.svg|robots\.txt|[a-z0-9-]+\.(?:woff2|txt))$/.test(
        path,
      )
    )
      return json({ error: "Not found" }, 404);
    const res = await env.ASSETS.fetch(req);
    const h = new Headers(res.headers);
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
    );
    h.set("X-Content-Type-Options", "nosniff");
    return new Response(res.body, { status: res.status, headers: h });
  },
};
