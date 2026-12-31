import { Effect } from "effect";
import { ReadingStore } from "./modules/database/store.ts";
import { draw } from "./modules/draw.ts";
import { renderReader } from "./modules/reader.ts";

const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "X-Robots-Tag": "noindex, noarchive",
  "X-Content-Type-Options": "nosniff",
};
const json = (result: unknown, status = 200, extra = {}) =>
  Response.json(result, { status, headers: { ...headers, ...extra } });
export interface Bindings {
  DB: D1Database;
  LIMIT: Pick<RateLimit, "limit">;
  ASSETS: { fetch(input: Request | string): Promise<Response> };
}
export default {
  async fetch(req: Request, env: Bindings) {
    const u = new URL(req.url),
      path = u.pathname,
      q = u.searchParams;
    if (!["GET", "HEAD"].includes(req.method))
      return json({ error: "GET only" }, 405, { Allow: "GET, HEAD" });
    const markdown =
      path === "/" &&
      !u.search &&
      (req.headers.get("accept") || "").split(",")[0]?.trim().toLowerCase() === "text/markdown";
    if (markdown || ["/skill.md", "/SKILL.md", "/llms.txt", "/llm.txt"].includes(path)) {
      const md = await env.ASSETS.fetch(new URL("/skill.md", u).href);
      return new Response(md.body, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          Vary: "Accept",
        },
      });
    }
    if (path === "/random" || path === "/") {
      const { success } = await env.LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "local",
      });
      if (!success)
        return json({ error: "Try again in a minute" }, 429, {
          "Retry-After": "60",
        });
      const page = path === "/" && !q.has("format");
      const query = page ? new URLSearchParams(q.getAll("id").map((id) => ["id", id])) : q;
      const result = await Effect.runPromise(
        draw(query).pipe(
          Effect.provide(ReadingStore.layer(env.DB)),
          Effect.map(({ reading: s, format }) => {
            if (page) return s;
            if (format === "text")
              return new Response(
                [s.title, s.text, s.author, s.work, s.kind, s.source, s.license, s.changes]
                  .filter(Boolean)
                  .join("\n"),
                { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } },
              );
            return json(s);
          }),
          Effect.catchTags({
            InvalidQuery: () =>
              Effect.succeed(
                json({ error: "Expected an optional passage ID and format (text or json)." }, 400),
              ),
            StorageError: (error) =>
              Effect.logError("D1 reading failed", error).pipe(
                Effect.as(json({ error: "Reading unavailable" }, 503)),
              ),
          }),
        ),
      );
      if (result instanceof Response) return result;
      const template = await env.ASSETS.fetch(new URL("/", u).href);
      if (!template.ok) return new Response("Reader unavailable", { status: 503 });
      const html = req.method === "HEAD" ? null : renderReader(await template.text(), result);
      return secure(
        new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            Vary: "Accept",
            Link: '</llms.txt>; rel="alternate"; type="text/markdown", </skill.md>; rel="help"',
          },
        }),
      );
    }
    if (!/^\/(?:|about|app\.js|style\.css|robots\.txt|[a-z0-9-]+\.(?:woff2|txt))$/.test(path))
      return json({ error: "Not found" }, 404);
    return secure(await env.ASSETS.fetch(req));
  },
} satisfies ExportedHandler<Env>;

function secure(res: Response) {
  const h = new Headers(res.headers);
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
}
