import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigError, parseConfig, requireConfig } from "../src/config/env.js";

describe("parseConfig", () => {
  it("defaults the privileged intent and scheduler to opt-in (off)", () => {
    const config = parseConfig({});
    assert.equal(config.enableGuildMembersIntent, false);
    assert.equal(config.opsSchedulerEnabled, false);
    assert.equal(config.dataDir, "./data");
    assert.equal(config.dbBackupRetention, 10);
    assert.equal(config.communityInviteUrl, "");
    assert.equal(config.welcomeGuideText, "");
  });

  it("parses explicit opt-ins and community settings", () => {
    const config = parseConfig({
      ENABLE_GUILD_MEMBERS_INTENT: "true",
      OPS_SCHEDULER_ENABLED: "1",
      COMMUNITY_NAME: "テスト鯖",
      COMMUNITY_INVITE_URL: "https://example.com/invite",
      WELCOME_GUIDE_TEXT: "一行目\\n二行目",
    });
    assert.equal(config.enableGuildMembersIntent, true);
    assert.equal(config.opsSchedulerEnabled, true);
    assert.equal(config.communityName, "テスト鯖");
    assert.equal(config.welcomeGuideText, "一行目\n二行目");
  });

  it("rejects non-boolean opt-in values", () => {
    assert.throws(
      () => parseConfig({ OPS_SCHEDULER_ENABLED: "maybe" }),
      ConfigError,
    );
  });

  it("detects typo'd variable names", () => {
    assert.throws(
      () => parseConfig({ OPS_SCHEDULER_ENABLE: "true" }),
      /Unknown environment variable/,
    );
    assert.throws(
      () => parseConfig({ DISCORD_TOKN: "x" }),
      /Unknown environment variable/,
    );
  });

  it("ignores unrelated environment variables", () => {
    assert.doesNotThrow(() => parseConfig({ PATH: "/usr/bin", HOME: "/x" }));
  });

  it("keeps the old DISCORD_GUILD_ID fallback and prefers the plural form", () => {
    assert.deepEqual(
      parseConfig({ DISCORD_GUILD_ID: "1".repeat(18) }).discordGuildIds,
      ["1".repeat(18)],
    );
    assert.deepEqual(
      parseConfig({
        DISCORD_GUILD_ID: "1".repeat(18),
        DISCORD_GUILD_IDS: `${"2".repeat(18)}, ${"3".repeat(18)}`,
      }).discordGuildIds,
      ["2".repeat(18), "3".repeat(18)],
    );
  });

  it("validates snowflakes, LOG_LEVEL, retention and invite URL", () => {
    assert.throws(
      () => parseConfig({ DISCORD_APPLICATION_ID: "not-an-id" }),
      ConfigError,
    );
    assert.throws(() => parseConfig({ LOG_LEVEL: "verbose" }), ConfigError);
    assert.throws(() => parseConfig({ DB_BACKUP_RETENTION: "0" }), ConfigError);
    assert.throws(
      () => parseConfig({ DB_BACKUP_RETENTION: "abc" }),
      ConfigError,
    );
    assert.equal(
      parseConfig({ DB_BACKUP_RETENTION: "3" }).dbBackupRetention,
      3,
    );
    assert.throws(
      () => parseConfig({ COMMUNITY_INVITE_URL: "http://example.com" }),
      ConfigError,
    );
  });

  it("requireConfig reports missing required values", () => {
    assert.throws(
      () => requireConfig(parseConfig({}), ["discordToken"]),
      /DISCORD_TOKEN is required/,
    );
    assert.doesNotThrow(() =>
      requireConfig(parseConfig({ DISCORD_TOKEN: "x" }), ["discordToken"]),
    );
  });
});
