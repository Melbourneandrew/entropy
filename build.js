import fs from "node:fs";
import { createHash } from "node:crypto";
const rows = ["library.json", "oddities.json", "readings.json"].flatMap(
  (file) => JSON.parse(fs.readFileSync(file)),
);
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
const font = "node_modules/@fontsource-variable/libre-franklin";
fs.copyFileSync(
  font + "/files/libre-franklin-latin-wght-normal.woff2",
  "dist/franklin.woff2",
);
fs.copyFileSync(font + "/LICENSE", "dist/franklin.txt");
const dm = "node_modules/@fontsource-variable/dm-sans";
fs.copyFileSync(
  dm + "/files/dm-sans-latin-wght-normal.woff2",
  "dist/dm-sans.woff2",
);
fs.copyFileSync(dm + "/LICENSE", "dist/dm-sans.txt");
const catalog = {};

for (const [title, topic, text, credit] of rows) {
  const id = createHash("sha256").update(title).digest("hex").slice(0, 10);
  if (catalog[id]) throw Error("Duplicate " + title);
  catalog[id] = { title, text, topic, id, ...credit };
}
fs.writeFileSync("index.generated.json", JSON.stringify(catalog));
