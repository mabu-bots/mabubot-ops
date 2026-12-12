#!/usr/bin/env node
// Layer boundary check.
//   config   -> node builtins only
//   domain   -> node builtins only (pure logic, no discord.js)
//   platform -> config, domain (no discord.js)
//   discord  -> config, domain, platform, discord
//   tools    -> config, domain, platform, discord
//   index.ts -> composition root, may import any layer
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = join(root, "src");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function layerOf(path) {
  const rel = relative(srcRoot, path).split(sep);
  return rel.length === 1 ? "root" : rel[0];
}

const ALLOWED = {
  config: new Set(["config"]),
  domain: new Set(["domain"]),
  platform: new Set(["config", "domain", "platform"]),
  discord: new Set(["config", "domain", "platform", "discord"]),
  tools: new Set(["config", "domain", "platform", "discord", "tools"]),
  root: new Set(["config", "domain", "platform", "discord", "tools", "root"]),
};

const problems = [];
for (const file of walk(srcRoot).filter((f) => f.endsWith(".ts"))) {
  const layer = layerOf(file);
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(
    /(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g,
  )) {
    const spec = match[1];
    if (spec === "discord.js" || spec.startsWith("discord.js/")) {
      if (layer !== "discord" && layer !== "tools" && layer !== "root") {
        problems.push(
          `${relative(root, file)}: ${layer} layer must not import discord.js`,
        );
      }
      continue;
    }
    if (!spec.startsWith(".")) continue;
    const target = resolve(dirname(file), spec.replace(/\.js$/, ".ts"));
    const targetLayer = layerOf(target);
    if (!ALLOWED[layer]?.has(targetLayer)) {
      problems.push(
        `${relative(root, file)}: ${layer} layer must not import ${targetLayer} (${spec})`,
      );
    }
  }
}

if (problems.length) {
  console.error("Boundary violations:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log("check-boundaries: ok");
