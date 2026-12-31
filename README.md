# Entropy

[Reader](https://entropy.melbourneandrew.com/) · [API](https://entropy.melbourneandrew.com/random) · [Agent instructions](public/skill.md)

The Cloudflare Worker serves a static reader and a randomized reading API. Run `npm ci`, then `npm run dev`. Run `npm test` to rebuild and verify the catalog, then `npm run deploy` from an authenticated Cloudflare account with access to the custom domain. The catalog is bundled inside the Worker and excluded from public assets. The rate limiter is per IP and per Cloudflare location.

The first visit features an original parable. Subsequent shuffles and the default API sample the entire library. Bookmarks stay in local storage. The topics and stable title-based IDs support focused draws and replay.

## Collection

The checked-in snapshot contains 20 original parables, 152 public-domain fables from [Aesop translated by George Fyler Townsend](https://www.gutenberg.org/ebooks/21) and 9,828 shortened excerpts from [Wikipedia Vital Articles](https://en.wikipedia.org/wiki/Wikipedia:Vital_articles/Level_4). Wikipedia text is by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each title corresponds to the article with that title on English Wikipedia. The API returns its attribution link. Paragraphs were shortened, parenthetical details removed and whitespace normalized. These are creative prompts. Verify claims at the source.

A normal build needs no external data. For a new snapshot, start with a fresh .cache directory, run `uv run --with requests --with beautifulsoup4 --with lxml collect.py` then `python3 prepare.py`. Check updated licenses, count, content and any ID changes before deploying. The snapshot is sampled from changing web pages and may differ between runs.
