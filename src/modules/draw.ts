import { Effect, Option, Schema } from "effect";
import { ReadingStore, StorageError } from "./database/store.ts";
export const topics = [
  "Arts",
  "CIA",
  "Everyday life",
  "Fables",
  "Geography",
  "Gwern",
  "History",
  "Ideas",
  "Life sciences",
  "Mathematics",
  "NASA",
  "Parables",
  "People",
  "Physics & Earth",
  "Shakespeare",
  "Society",
  "Stories",
  "Technology",
  "Unusual",
] as const;
const query = Schema.Struct({
  topic: Schema.optional(Schema.Literals(topics)),
  id: Schema.optional(Schema.String.check(Schema.isPattern(/^[0-9a-f]{10}$/))),
  format: Schema.optional(Schema.Literals(["json", "text"])),
});
export class InvalidQuery extends Schema.TaggedError<InvalidQuery>()("InvalidQuery", {}) {}
const decode = Schema.decodeUnknownEffect(query, { onExcessProperty: "error" });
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
] as const;
export const draw = Effect.fn("Entropy.draw")(function* (params: URLSearchParams) {
  const input = Object.fromEntries(params);
  if (Object.keys(input).length !== params.size) return yield* new InvalidQuery();
  const { id, topic, format } = yield* decode(input).pipe(
    Effect.mapError(() => new InvalidQuery()),
  );
  if (id && topic) return yield* new InvalidQuery();
  const store = yield* ReadingStore;
  const row = yield* store.find(
    id
      ? { id }
      : { topic: topic ?? rotation[Math.floor(Math.random() * rotation.length)] ?? "Unusual" },
  );
  if (Option.isNone(row)) {
    if (id) return yield* new InvalidQuery();
    return yield* new StorageError({ cause: "Empty topic" });
  }
  const { title, text, author, source, work, license, changes } = row.value;
  const reading = {
    id: row.value.id,
    topic: row.value.topic,
    title,
    text,
    author,
    source,
    ...(work ? { work, kind: "Excerpt" } : {}),
    ...(license ? { license, changes } : {}),
  };
  return { reading, format };
});
