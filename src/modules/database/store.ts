import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { readings } from "./schema.ts";

export class StorageError extends Schema.TaggedError<StorageError>()("StorageError", {
  cause: Schema.Defect(),
}) {}
type Row = typeof readings.$inferSelect;
export class ReadingStore extends Context.Service<
  ReadingStore,
  {
    readonly find: (id?: string) => Effect.Effect<Option.Option<Row>, StorageError>;
  }
>()("entropy/ReadingStore") {
  static layer(binding: D1Database) {
    const db = drizzle(binding);
    return Layer.succeed(
      ReadingStore,
      ReadingStore.of({
        find: Effect.fn("ReadingStore.find")(function* (id) {
          // The unique index skips archived rows, whose slot is null.
          const where =
            id === undefined
              ? eq(
                  readings.slot,
                  sql<number>`(SELECT abs(random() % (max(slot) + 1)) FROM passages)`,
                )
              : eq(readings.id, id);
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
