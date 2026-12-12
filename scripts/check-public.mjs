#!/usr/bin/env node
// Public-ready scan: secrets and personal infrastructure must not be
// committed. Snowflake-looking literals are allowed only under
// tests/fixtures/ (and must be clearly fake there); everything else is
// scanned everywhere, fixtures included.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "data"]);
const SKIP_FILES = new Set(["package-lock.json"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name) || SKIP_FILES.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const RULES = [
  {
    name: "discord bot token shape",
    pattern: /[A-Za-z0-9_-]{24,}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/,
  },
  {
    name: "discord webhook URL",
    pattern: /discord(?:app)?\.com\/api\/webhooks\//,
  },
  { name: "discord invite URL", pattern: /discord\.gg\/[A-Za-z0-9]+/ },
  {
    name: "private IP address",
    pattern:
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/,
  },
  { name: "tailnet hostname", pattern: /\.ts\.net\b/ },
  {
    name: "snowflake-looking literal outside fixtures",
    pattern: /\b\d{17,20}\b/,
    skipFixtures: true,
  },
];

const problems = [];
for (const file of walk(root)) {
  const rel = relative(root, file);
  const inFixtures = rel.split(sep).join("/").startsWith("tests/fixtures/");
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if (text.includes("\0")) continue;
  for (const rule of RULES) {
    if (rule.skipFixtures && inFixtures) continue;
    const match = text.match(rule.pattern);
    if (match) problems.push(`${rel}: ${rule.name}: ${match[0].slice(0, 40)}`);
  }
}

if (problems.length) {
  console.error("Public scan violations:");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log("check-public: ok");
