import { createHash } from "node:crypto";
import fs from "node:fs";
import { Schema } from "effect";
import type { readings } from "../src/modules/database/schema.ts";

const credit = Schema.Struct({
  author: Schema.String,
  source: Schema.String,
  work: Schema.String,
  kind: Schema.Literal("Excerpt"),
});
const pair = [Schema.String, Schema.String] as const;
const decode = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Union([
      Schema.Tuple([
        Schema.String,
        Schema.Literals(["Wikipedia", "Parables", "Fables"]),
        Schema.String,
      ]),
      Schema.Tuple([...pair, credit]),
      Schema.Tuple(pair),
    ]),
  ),
);
export type Row = typeof readings.$inferSelect;

export function catalog(): Row[] {
  const archived = new Set(
    Schema.decodeUnknownSync(Schema.Array(Schema.String))(
      JSON.parse(fs.readFileSync("archived.json", "utf8")),
    ),
  );
  let nextSlot = 0;
  const ids = new Set<string>();
  return ["library.json", "oddities.json", "readings.json"].flatMap((file) =>
    decode(JSON.parse(fs.readFileSync(file, "utf8"))).map(([title, second, third]) => {
      const origin = typeof third === "string" ? second : undefined;
      const text = typeof third === "string" ? third : second;
      const meta = typeof third === "object" ? third : undefined;
      const id = createHash("sha256").update(title).digest("hex").slice(0, 10);
      if (ids.has(id)) throw Error(`Duplicate title ${title}`);
      ids.add(id);
      const slot = origin === "Wikipedia" || archived.has(title) ? null : nextSlot++;
      const wiki = origin === "Wikipedia" || third === undefined;
      const attribution =
        meta ??
        (origin === "Parables"
          ? { author: "Entropy", source: `https://entropy.melbourneandrew.com/?id=${id}` }
          : origin === "Fables"
            ? {
                author: "Aesop, translated by George Fyler Townsend",
                source: "https://www.gutenberg.org/ebooks/21",
              }
            : {
                author: "Wikipedia contributors",
                source: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
              });
      return {
        id,
        title,
        text,
        slot,
        author: attribution.author,
        source: attribution.source,
        work: meta?.work ?? null,
        license: wiki ? "https://creativecommons.org/licenses/by-sa/4.0/" : null,
        changes: wiki ? "Excerpt, shortened and parentheticals removed" : null,
      };
    }),
  );
}

// D1 imports run as one transaction. Keep statements below the SQLite size limit.
export function seedStatements(rows: Row[]) {
  const statements = ["DELETE FROM passages;"];
  const columns = [
    "id",
    "title",
    "text",
    "slot",
    "author",
    "source",
    "work",
    "license",
    "changes",
  ] as const;
  for (let i = 0; i < rows.length; i += 40) {
    const values = rows
      .slice(i, i + 40)
      .map(
        (row) =>
          "(" +
          columns
            .map((k) =>
              row[k] === null
                ? "NULL"
                : typeof row[k] === "number"
                  ? row[k]
                  : `'${row[k].replaceAll("'", "''")}'`,
            )
            .join(",") +
          ")",
      );
    statements.push(`INSERT INTO passages (${columns.join(",")}) VALUES ${values.join(",")};`);
  }
  return statements;
}
