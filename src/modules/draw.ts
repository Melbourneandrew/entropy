import { Effect, Option, Schema } from "effect";
import { ReadingStore, StorageError } from "./database/store.ts";

const query = Schema.Struct({
  id: Schema.optional(Schema.String.check(Schema.isPattern(/^[0-9a-f]{10}$/))),
  format: Schema.optional(Schema.Literals(["json", "text"])),
});
export class InvalidQuery extends Schema.TaggedError<InvalidQuery>()("InvalidQuery", {}) {}
const decode = Schema.decodeUnknownEffect(query, { onExcessProperty: "error" });
export const draw = Effect.fn("Entropy.draw")(function* (params: URLSearchParams) {
  const input = Object.fromEntries(params);
  if (Object.keys(input).length !== params.size) return yield* new InvalidQuery();
  const { id, format } = yield* decode(input).pipe(Effect.mapError(() => new InvalidQuery()));
  const store = yield* ReadingStore;
  const row = yield* store.find(id);
  if (Option.isNone(row)) {
    if (id) return yield* new InvalidQuery();
    return yield* new StorageError({ cause: "Empty catalog" });
  }
  const { title, text, author, source, work, license, changes } = row.value;
  const reading = {
    id: row.value.id,
    title,
    text,
    author,
    source,
    ...(work ? { work, kind: "Excerpt" } : {}),
    ...(license ? { license, changes } : {}),
  };
  return { reading, format };
});
