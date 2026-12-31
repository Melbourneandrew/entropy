import fs from "node:fs";
import { createHash } from "node:crypto";
const rows = JSON.parse(fs.readFileSync("library.json"));
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist/_private", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
for (const [dir, font] of [
  ["-variable/dm-sans", "dm-sans-latin-wght"],
  ["-variable/source-serif-4", "source-serif-4-latin-wght"],
  ["/ibm-plex-mono", "ibm-plex-mono-latin-500"],
]) {
  const src = "node_modules/@fontsource" + dir;
  fs.copyFileSync(
    src + "/files/" + font + "-normal.woff2",
    "dist/" + font + ".woff2",
  );
  fs.copyFileSync(src + "/LICENSE", "dist/" + font + ".txt");
}
const catalog = {};
const shards = {};
for (const [title, topic, text] of rows) {
  const id = createHash("sha256").update(title).digest("hex").slice(0, 10);
  if (catalog[id]) throw Error("Duplicate " + title);
  catalog[id] = topic;
  const bucket = id.slice(0, 2);
  (shards[bucket] ??= {})[id] = { title, text, topic, id };
}
for (const [key, content] of Object.entries(shards))
  fs.writeFileSync("dist/_private/" + key + ".json", JSON.stringify(content));
fs.writeFileSync("index.generated.json", JSON.stringify(catalog));
