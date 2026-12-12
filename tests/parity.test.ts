// Machine-checked parity against fixtures extracted from the previous
// version (tests/fixtures/, see docs/parity.md for how they were made).
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { allCommands } from "../src/discord/commands.js";
import { OPS_TEMPLATES } from "../src/domain/templates.js";
import { MabusabaStore } from "../src/platform/store.js";

function fixture(name: string): unknown {
  const path = fileURLToPath(
    new URL(`../../tests/fixtures/${name}`, import.meta.url),
  );
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("parity with the previous version", () => {
  it("slash command definitions are identical (8 commands)", () => {
    assert.deepEqual(
      JSON.parse(
        JSON.stringify(allCommands.map((command) => command.toJSON())),
      ),
      fixture("commands.json"),
    );
  });

  it("posting templates are identical apart from community name / invite URL variables", () => {
    // The fixture is the previous template list with the hardcoded
    // community name and invite URL replaced by {community_name} /
    // {invite_url}, which are now supplied from config.
    assert.deepEqual(OPS_TEMPLATES, fixture("templates.json"));
  });

  it("SQLite schema is identical, so existing data opens unconverted", () => {
    const dir = mkdtempSync(join(tmpdir(), "mabubot-ops-parity-"));
    try {
      const store = new MabusabaStore(dir);
      store.close();
      const db = new DatabaseSync(join(dir, "mabubot-ops.db"), {
        readOnly: true,
      });
      const rows = db
        .prepare(
          "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type, name",
        )
        .all() as Array<{ type: string; name: string; sql: string }>;
      db.close();
      assert.deepEqual(
        rows.map((row) => ({
          type: row.type,
          name: row.name,
          sql: row.sql.replace(/\s+/g, " ").trim(),
        })),
        fixture("schema.json"),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
