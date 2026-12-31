import fs from "node:fs";
import { createHash } from "node:crypto";
const rows = JSON.parse(fs.readFileSync("library.json"));
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
const font = "node_modules/@fontsource-variable/libre-franklin";
fs.copyFileSync(
  font + "/files/libre-franklin-latin-wght-normal.woff2",
  "dist/franklin.woff2",
);
fs.copyFileSync(font + "/LICENSE", "dist/franklin.txt");
const options = [...new Set(rows.map((r) => r[1]))]
  .sort()
  .map(
    (t) =>
      "<option>" +
      t.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</option>",
  )
  .join("");
fs.writeFileSync(
  "dist/index.html",
  fs
    .readFileSync("public/index.html", "utf8")
    .replace("<!--topics-->", options),
);
const catalog = {};

for (const [title, topic, text] of rows) {
  const id = createHash("sha256").update(title).digest("hex").slice(0, 10);
  if (catalog[id]) throw Error("Duplicate " + title);
  catalog[id] = { title, text, topic, id };
}
fs.writeFileSync("index.generated.json", JSON.stringify(catalog));
