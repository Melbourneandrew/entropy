import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { readings } from "./schema.ts";

export class StorageError extends Schema.TaggedError<StorageError>()("StorageError", {
  cause: Schema.Defect(),
}) {}
type Selection = { id: string } | { topic: string };
type Row = typeof readings.$inferSelect;
export class ReadingStore extends Context.Service<
  ReadingStore,
  {
    readonly find: (selection: Selection) => Effect.Effect<Option.Option<Row>, StorageError>;
  }
>()("entropy/ReadingStore") {
  static layer(binding: D1Database) {
    const db = drizzle(binding);
    return Layer.succeed(
      ReadingStore,
      ReadingStore.of({
        find: Effect.fn("ReadingStore.find")(function* (selection) {
          // Dense slots let SQLite use the topic_slot index twice instead of sorting the catalog.
          const where =
            "id" in selection
              ? eq(readings.id, selection.id)
              : and(
                  eq(readings.topic, selection.topic),
                  eq(
                    readings.slot,
                    sql<number>`(SELECT abs(random() % (max(slot) + 1)) FROM readings WHERE topic = ${selection.topic})`,
                  ),
                );
          const row = yield* Effect.tryPromise({
            try: () => db.select().from(readings).where(where).get(),
            catch: (cause) => new StorageError({ cause }),
          });
          return Option.fromNullishOr(row);
        }),
      }),
    );
  }
}
