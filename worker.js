import lookup from "./index.generated.json" with { type: "json" };
const ids = Object.keys(lookup);
const topics = [
  ...new Set(Object.values(lookup).map((seed) => seed.topic)),
].sort();
const pools = new Map(
  topics.map((topic) => [
    topic,
    ids.filter((id) => lookup[id].topic === topic),
  ]),
);
// Weight categories so a large source cannot drown out the shorter collections.
const rotation = [
  "Unusual",
  "Unusual",
  "Unusual",
  "Unusual",
  "Unusual",
  "Unusual",
  "Fables",
  "Fables",
  "Parables",
  "Shakespeare",
  "Stories",
  "Gwern",
  "NASA",
  "CIA",
];
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "X-Robots-Tag": "noindex, noarchive",
  "X-Content-Type-Options": "nosniff",
};
const json = (result, status = 200, extra = {}) =>
  Response.json(result, { status, headers: { ...headers, ...extra } });
function load(id) {
  const seed = lookup[id];
  if (seed.author) return seed;
  const attribution =
    seed.topic === "Parables"
      ? {
          author: "Entropy",
          source: "https://entropy.melbourneandrew.com/?id=" + id,
        }
      : seed.topic === "Fables"
        ? {
            author: "Aesop, translated by George Fyler Townsend",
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
    if (path === "/random") {
      const { success } = await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "local",
      });
      if (!success)
        return json({ error: "Try again in a minute" }, 429, {
          "Retry-After": "60",
        });
      const topic = q.get("topic"),
        id = q.get("id");
      if (
        (topic !== null && !topics.includes(topic)) ||
        (id !== null && (!Object.hasOwn(lookup, id) || topic !== null)) ||
        [...q.keys()].some(
          (k) =>
            !["id", "topic", "format"].includes(k) || q.getAll(k).length !== 1,
        ) ||
        !["text", "json"].includes(q.get("format") ?? "json")
      )
        return json(
          {
            error:
              "Use an optional topic or a seed id. Format is json or text.",
            topics,
          },
          400,
        );
      const s = load(id ?? pick(pools.get(topic ?? pick(rotation))));
      if (q.get("format") === "text")
        return new Response(
          [
            s.title,
            s.text,
            s.author,
            s.work,
            s.kind,
            s.source,
            s.license,
            s.changes,
          ]
            .filter(Boolean)
            .join("\n"),
          {
            headers: {
              ...headers,
              "Content-Type": "text/plain; charset=utf-8",
            },
          },
        );
      return json(s);
    }
    const markdown =
      path === "/" &&
      !u.search &&
      (req.headers.get("accept") || "").split(",")[0].trim().toLowerCase() ===
        "text/markdown";
    if (markdown || ["/skill.md", "/SKILL.md", "/llms.txt"].includes(path)) {
      const md = await env.ASSETS.fetch(new URL("/skill.md", u));
      return new Response(md.body, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          Vary: "Accept",
        },
      });
    }
    if (
      !/^\/(?:|app\.js|style\.css|robots\.txt|[a-z0-9-]+\.(?:woff2|txt))$/.test(
        path,
      )
    )
      return json({ error: "Not found" }, 404);
    const res = await env.ASSETS.fetch(req);
    const h = new Headers(res.headers);
    if (path === "/") {
      h.append("Vary", "Accept");
      h.set(
        "Link",
        '</llms.txt>; rel="alternate"; type="text/markdown", </skill.md>; rel="help"',
      );
    }
    // The in-app browser injects a shadow stylesheet for selection tools.
    const styleElements = /^text\/html\b/i.test(h.get("content-type") ?? "")
      ? "; style-src-elem 'self' 'unsafe-inline'"
      : "";
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; style-src 'self'" +
        styleElements,
    );
    h.set("X-Content-Type-Options", "nosniff");
    return new Response(res.body, { status: res.status, headers: h });
  },
};
