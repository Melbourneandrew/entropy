import fs from "node:fs";
import { catalog, seedStatements } from "./catalog.ts";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist", { recursive: true });
fs.cpSync("public", "dist", { recursive: true, filter: (src) => !src.endsWith("index.html") });
const reader = fs.readFileSync("public/index.html", "utf8");
const skill = fs.readFileSync("public/skill.md", "utf8");
for (const name of ["llms.txt", "llm.txt"]) fs.writeFileSync(`dist/${name}`, skill);
fs.writeFileSync("index.generated.json", JSON.stringify({ reader, skill }));
const font = "node_modules/@fontsource-variable/geist";
fs.copyFileSync(`${font}/files/geist-latin-wght-normal.woff2`, "dist/geist.woff2");
fs.copyFileSync(`${font}/LICENSE`, "dist/geist.txt");
fs.mkdirSync(".cache", { recursive: true });
const rows = catalog();
const count = rows.filter((row) => row.slot !== null).length;
const about = "dist/about.html";
fs.writeFileSync(
  about,
  fs.readFileSync(about, "utf8").replace("{{passageCount}}", count.toLocaleString("en-US")),
);
fs.writeFileSync(".cache/catalog.sql", seedStatements(rows).join("\n"));
