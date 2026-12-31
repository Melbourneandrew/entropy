# Entropy

- Keep the Cloudflare entry point thin. Put validation and the draw operation in src/modules, and Drizzle D1 access in src/modules/database.
- Use the effect-ts skill where available. Check the installed Effect version and consult the matching official source, especially LLMS.md and ai-docs. For a local mirror, clone the matching effect@VERSION tag under .agent-sources/effect and keep it out of Git. Prefer the matching source over stale examples.
- Use Effect.fn, Context.Service, Layer, Schema.TaggedError and Schema decoding at boundaries. Handle expected failures at the HTTP boundary. Never return database errors to clients.
- Keep public/skill.md and the llms.txt alias focused on one reading per request. The reader uses native selectable text and an inline source link followed by the author. Preserve browser annotation support.
- For new readings use the entropy-curation skill. Keep source titles stable for replay. Do not publish generated SQL, local state or the source mirror as static assets.
- Use npm run format and npm run verify. Test through the Worker with the isolated D1 binding. Generate migrations with npm run db:generate. Regenerate binding types after Wrangler changes.
- Use npm run deploy for code and npm run deploy:catalog for catalog changes. The latter replaces the readings table with the checked-in collection.
