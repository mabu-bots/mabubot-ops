// pm2 template. Usage (from the repository root):
//   npm ci && npm run build
//   pm2 start deploy/ecosystem.config.cjs
// Loads ../.env (repository root) because neither pm2 nor the bot reads
// .env by itself. Secrets belong in .env only, never in this file.
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

function loadEnvFile(file) {
  const env = {};
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return env;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(
      /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/,
    );
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[match[1]] = value;
  }
  return env;
}

module.exports = {
  apps: [
    {
      name: "mabubot-ops",
      script: "dist/src/index.js",
      cwd: root,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "200M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
        ...loadEnvFile(path.join(root, ".env")),
      },
    },
  ],
};
