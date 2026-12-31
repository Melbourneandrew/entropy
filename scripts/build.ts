import fs from "node:fs";
import { catalog, seedStatements } from "./catalog.ts";

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
const font = "node_modules/@fontsource-variable/geist";
fs.copyFileSync(`${font}/files/geist-latin-wght-normal.woff2`, "dist/geist.woff2");
fs.copyFileSync(`${font}/LICENSE`, "dist/geist.txt");
fs.mkdirSync(".cache", { recursive: true });
fs.writeFileSync(".cache/catalog.sql", seedStatements(catalog()).join("\n"));
