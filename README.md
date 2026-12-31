# Entropy

[Reader](https://entropy.melbourneandrew.com/) · [API](https://entropy.melbourneandrew.com/?format=text) · [JSON](https://entropy.melbourneandrew.com/?format=json) · [Agent instructions](public/skill.md)

A TypeScript Cloudflare Worker renders each passage on the server and serves the reader and a rate-limited API. Effect validates requests and handles typed failures. Drizzle queries Cloudflare D1 (SQLite) by stable ID or an indexed random slot. Cloudflare serves static files directly. The build embeds the reader template and Markdown in the Worker. The catalog stays out of the Worker bundle and public assets.

## Development

Run `npm ci` and `npm run dev` to build the assets, apply migrations, load the local catalog and start Wrangler. Use `npm run format` to format code and `npm run verify` for Biome, generated bindings, strict TypeScript, Node tests against isolated local D1 and a Worker dry run. Use `npm run db:generate` after schema changes.

Use `npm run deploy` for code alone. For a new database or catalog change, `npm run deploy:catalog` verifies the build, applies migrations, **replaces all readings** from the checked-in files, then deploys the Worker. Never edit production rows as the source of truth.

The reader and default API draw from the same pool of readings. The build counts active slots for the About page. Each passage has an equal chance of being drawn. The 9,828 general Wikipedia entries and titles in archived.json remain available by ID only. The active set contains 10,000 distinct passages.

## Collection

- oddities.json contains 124 selections from [Wikipedia’s Unusual articles](https://en.wikipedia.org/wiki/Wikipedia:Unusual_articles).
- readings.json contains excerpts from [Gwern Branwen’s own CC0 writing](https://gwern.net/about#license), public-domain plays, stories, travel journals and essays, a short quotation from Scott Alexander’s [Universal Love, Said the Cactus Person](https://slatestarcodex.com/2015/04/21/universal-love-said-the-cactus-person/), and excerpts from NASA, CIA and OSS material. Each entry links to its source. New selections from Project Gutenberg were screened for wonder, invention and playfulness, with automated similarity checks and spot reviews. Reading titles are editorial. Older science can reflect outdated ideas.
- library.json contains 20 original parables, 152 public-domain fables from [Aesop translated by George Fyler Townsend](https://www.gutenberg.org/ebooks/21) and the archive of [Wikipedia Vital Articles](https://en.wikipedia.org/wiki/Wikipedia:Vital_articles/Level_4).

Wikipedia text is by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each title corresponds to the article with that title on English Wikipedia. The API returns its attribution link. Paragraphs were shortened, parenthetical details removed and whitespace normalized. These are creative prompts. Verify claims at the source.

A normal build needs no external data. To regenerate library.json only, start with a fresh .cache directory, run `uv run --with requests --with beautifulsoup4 --with lxml collect.py` then `python3 prepare.py`. Check updated licenses, count, content and any ID changes before deploying. The snapshot is sampled from changing web pages and may differ between runs.
