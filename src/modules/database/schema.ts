import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const readings = sqliteTable(
  "readings",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    topic: text().notNull(),
    slot: integer().notNull(),
    text: text().notNull(),
    author: text().notNull(),
    source: text().notNull(),
    work: text(),
    license: text(),
    changes: text(),
  },
  (table) => [uniqueIndex("topic_slot").on(table.topic, table.slot)],
);
