#!/usr/bin/env node
// Builds the static site: node tools/build.mjs
// Checks the sources, then writes dist/ from scratch. Node 18 or newer, no install. The site has no bundler: dist/ holds
// the same files the page loads from the repository, so index.html also runs straight from here.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { checkFile } from "./validate-level.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), at = (...p) => join(root, ...p);
const read = (f) => readFileSync(at(f), "utf8"), errors = [];
const html = read("index.html");
const refs = [...html.matchAll(/(?:src|href|content)="(\.?\.?\/[^"]+|[a-z][\w-]*:[^"]*)"/g)].map((m) => m[1]).filter((r) => !r.startsWith("data:"));
const files = [];
for (const r of refs) {
  if (!r.startsWith("./")) errors.push(`index.html: ${r} is not a relative path`);
  else if (!existsSync(at(r))) errors.push(`index.html: ${r} is missing`);
  else files.push(r.slice(2));
}
for (const f of files.filter((f) => f.endsWith(".js"))) {
  try { new vm.Script(read(f), { filename: f }); } catch (e) { errors.push(`${f}: ${e.message}`); }
  // The game may not talk to anything: no requests, no workers, no addresses.
  const m = read(f).match(/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|new Worker|https?:\/\/|0x[0-9a-fA-F]{40}/);
  if (m) errors.push(`${f}: ${m[0]} is not allowed`);
}
const levels = files.filter((f) => f.startsWith("levels/"));
for (const f of readdirSync(at("levels")).filter((f) => f.endsWith(".js"))) if (!levels.includes("levels/" + f)) errors.push(`levels/${f} has no script tag in index.html`);
for (const f of levels) for (const e of checkFile(at(f)).errors ?? []) errors.push(`${f}: ${e}`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

rmSync(at("dist"), { recursive: true, force: true });
let bytes = 0; const out = [...new Set(["index.html", ...files, "LICENSE", "NOTICES.md"])];
for (const f of out) { mkdirSync(dirname(at("dist", f)), { recursive: true }); cpSync(at(f), at("dist", f)); bytes += statSync(at(f)).size; }
console.log(`dist/: ${out.length} files, ${(bytes / 1024).toFixed(0)} KiB, ${levels.length} level files checked`);
