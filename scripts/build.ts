import fs from "node:fs";
import { catalog, seedStatements } from "./catalog.ts";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
const font = "node_modules/@fontsource-variable/libre-franklin";
fs.copyFileSync(`${font}/files/libre-franklin-latin-wght-normal.woff2`, "dist/franklin.woff2");
fs.copyFileSync(`${font}/LICENSE`, "dist/franklin.txt");
const dm = "node_modules/@fontsource-variable/dm-sans";
fs.copyFileSync(`${dm}/files/dm-sans-latin-wght-normal.woff2`, "dist/dm-sans.woff2");
fs.copyFileSync(`${dm}/LICENSE`, "dist/dm-sans.txt");
fs.mkdirSync(".cache", { recursive: true });
fs.writeFileSync(".cache/catalog.sql", seedStatements(catalog()).join("\n"));
