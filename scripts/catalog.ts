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
const base = [Schema.String, Schema.String, Schema.String] as const;
const decode = Schema.decodeUnknownSync(
  Schema.Array(Schema.Union([Schema.Tuple(base), Schema.Tuple([...base, credit])])),
);
export type Row = typeof readings.$inferSelect;

export function catalog(): Row[] {
  const slots = new Map<string, number>();
  const ids = new Set<string>();
  return ["library.json", "oddities.json", "readings.json"].flatMap((file) =>
    decode(JSON.parse(fs.readFileSync(file, "utf8"))).map(([title, topic, text, meta]) => {
      const id = createHash("sha256").update(title).digest("hex").slice(0, 10);
      if (ids.has(id)) throw Error(`Duplicate title ${title}`);
      ids.add(id);
      const slot = slots.get(topic) ?? 0;
      slots.set(topic, slot + 1);
      const wiki = !meta && topic !== "Parables" && topic !== "Fables";
      const attribution =
        meta ??
        (topic === "Parables"
          ? { author: "Entropy", source: `https://entropy.melbourneandrew.com/?id=${id}` }
          : topic === "Fables"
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
        topic,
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
  const statements = ["DELETE FROM readings;"];
  const columns = [
    "id",
    "title",
    "topic",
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
    statements.push(`INSERT INTO readings (${columns.join(",")}) VALUES ${values.join(",")};`);
  }
  return statements;
}
