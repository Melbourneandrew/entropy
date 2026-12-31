---
name: entropy-curation
description: Add, replace, or verify source excerpts for the Entropy reader and random API.
---

Choose a short passage with a surprising observation that stands alone. Prefer an original account, a concrete experiment, or a counterintuitive detail. Skip generic definitions.

1. Read the source. Verify reuse permissions for that specific text, including third-party material. Keep the author’s words and check OCR against the page. Do not generate a summary.
2. In readings.json use the existing tuple format with an editorial title, topic, passage and credit. Set kind to Excerpt. Include the actual author, work, and a direct HTTPS source with a page anchor for a PDF when available. Preserve the existing title when replacing a passage so the ID stays stable.
3. Check topic membership and default weights in src/modules/draw.ts. Update collection counts and tests if needed. Preserve source and license fields in both API formats.
4. Run npm run verify. Check the rendered byline, JSON, plain text and replay by ID. For an authorized release with content changes, use npm run deploy:catalog and verify the deployed passage against the source.
