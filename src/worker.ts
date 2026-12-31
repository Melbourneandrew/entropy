import { Effect } from "effect";
import { reader, skill } from "../index.generated.json";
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
    if (markdown || path === "/SKILL.md") {
      return new Response(req.method === "HEAD" ? null : skill, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          Vary: "Accept",
        },
      });
    }
    if (path !== "/") return json({ error: "Not found" }, 404);
    const { success } = await env.LIMIT.limit({
      key: req.headers.get("CF-Connecting-IP") || "local",
    });
    if (!success)
      return json({ error: "Try again in a minute" }, 429, {
        "Retry-After": "60",
      });
    const page = !q.has("format");
    const query = page && q.size ? new URLSearchParams(q.getAll("id").map((id) => ["id", id])) : q;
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
    return new Response(req.method === "HEAD" ? null : renderReader(reader, result), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        // The in-app browser injects a shadow stylesheet for selection tools.
        "Content-Security-Policy":
          "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'",
        Vary: "Accept",
        Link: '</llms.txt>; rel="alternate"; type="text/markdown", </skill.md>; rel="help"',
      },
    });
  },
} satisfies ExportedHandler<Env>;
